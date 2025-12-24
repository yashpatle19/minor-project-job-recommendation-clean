# scripts/compute_embeddings_build_faiss.py
import json
from pathlib import Path
from sentence_transformers import SentenceTransformer
import numpy as np
import faiss
import time

DATA_DIR = Path("data")
JOBS_IN = DATA_DIR / "jobs.json"
JOBS_OUT = DATA_DIR / "jobs_emb.json"
EMB_OUT = DATA_DIR / "job_embeddings.npy"
FAISS_OUT = DATA_DIR / "jobs.faiss"

MODEL_NAME = "all-MiniLM-L6-v2"  # small, fast, good for demos

def load_jobs():
    if not JOBS_IN.exists():
        raise FileNotFoundError(f"{JOBS_IN} not found. Run preprocessing first.")
    return json.loads(JOBS_IN.read_text(encoding="utf-8"))

def embed_jobs(jobs, model):
    texts = []
    for j in jobs:
        txt = (j.get("title","") + " " + (j.get("description","") or ""))[:2000]
        texts.append(txt)
    print(f"Computing embeddings for {len(texts)} jobs with model {MODEL_NAME} ...")
    t0 = time.time()
    embs = model.encode(texts, show_progress_bar=True, convert_to_numpy=True, normalize_embeddings=False)
    t1 = time.time()
    print(f"Embeddings computed in {t1-t0:.1f}s — shape {embs.shape}")
    return embs

def build_faiss_index(embs):
    # use inner product on normalized vectors => equivalent to cosine similarity
    dim = embs.shape[1]
    # Normalize vectors to unit length for cosine via inner product
    print("Normalizing embeddings for FAISS...")
    faiss.normalize_L2(embs)
    print("Building IndexFlatIP (inner product)...")
    index = faiss.IndexFlatIP(dim)
    index.add(embs)
    print("FAISS index built. Total vectors:", index.ntotal)
    return index

def main():
    jobs = load_jobs()
    if len(jobs) == 0:
        print("No jobs found in jobs.json")
        return

    model = SentenceTransformer(MODEL_NAME)
    embs = embed_jobs(jobs, model).astype('float32')

    # save embeddings as numpy
    np.save(EMB_OUT, embs)
    print("Saved embeddings ->", EMB_OUT)

    # update jobs metadata with embedding index (do NOT store large embedding arrays here)
    for i, j in enumerate(jobs):
        j['embedding_index'] = i

    JOBS_OUT.parent.mkdir(parents=True, exist_ok=True)
    JOBS_OUT.write_text(json.dumps(jobs, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Saved job metadata ->", JOBS_OUT)

    # build and save FAISS index
    index = build_faiss_index(embs)
    faiss.write_index(index, str(FAISS_OUT))
    print("Saved FAISS index ->", FAISS_OUT)

if __name__ == "__main__":
    main()
