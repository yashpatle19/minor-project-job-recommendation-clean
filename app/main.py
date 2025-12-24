from fastapi import FastAPI, File, UploadFile, HTTPException, status
from pydantic import BaseModel
import numpy as np
import faiss
import json
from sentence_transformers import SentenceTransformer
import pdfplumber
import io
from pathlib import Path
from fastapi.middleware.cors import CORSMiddleware
import logging

logger = logging.getLogger("job-reco")
logger.setLevel(logging.INFO)

app = FastAPI(title="Job Recommendation API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


DATA_DIR = Path("data")
JOBS_META = DATA_DIR / "jobs_emb.json"
FAISS_IDX = DATA_DIR / "jobs.faiss"
EMB_NPY = DATA_DIR / "job_embeddings.npy"

# Load assets (model, embeddings, jobs list, faiss index) with logging
try:
    model = SentenceTransformer("all-MiniLM-L6-v2")
    embeddings = np.load(EMB_NPY).astype("float32")
    jobs = json.loads(JOBS_META.read_text(encoding="utf-8"))
    index = faiss.read_index(str(FAISS_IDX))
    logger.info("Model, embeddings and FAISS index loaded successfully")
except Exception:
    logger.exception("Failed to load model/index/embeddings; ensure data files exist in `data/`")
    # Fail fast at startup so misconfiguration is visible during demo/viva
    raise


def pdf_to_text(b: bytes) -> str:
    with pdfplumber.open(io.BytesIO(b)) as pdf:
        pages = [p.extract_text() or "" for p in pdf.pages]
    return "\n".join(pages)


class MatchRequest(BaseModel):
    text: str
    top_k: int = 10


@app.post("/match")
def match(req: MatchRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="`text` is required")
    try:
        emb = model.encode([text[:3000]], convert_to_numpy=True).astype("float32")
        faiss.normalize_L2(emb)

        scores, ids = index.search(emb, req.top_k)

        results = []
        for score, idx in zip(scores[0].tolist(), ids[0].tolist()):
            job = jobs[idx]
            results.append({
                "id": job.get("id"),
                "title": job.get("title"),
                "company": job.get("company"),
                "location": job.get("location"),
                "snippet": job.get("snippet"),
                "score": float(score)
            })
        return {"matches": results}
    except Exception:
        logger.exception("Error during /match")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal error while computing matches")


@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...)):
    # validate file type
    if not file.content_type or "pdf" not in file.content_type.lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file must be a PDF")
    try:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty file uploaded")
        text = pdf_to_text(content)
        return {"text": text[:3000]}
    except HTTPException:
        # re-raise known validation exceptions
        raise
    except Exception:
        logger.exception("PDF extraction failed")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to extract text from PDF")


@app.get("/ping")
async def ping():
    return {"status": "ok"}


@app.get("/ping")
def ping():
    return {"status": "ok"}
