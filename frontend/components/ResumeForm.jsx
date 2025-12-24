"use client";

import { useState } from "react";
import axios from "axios";
import { useMemo } from "react";

export default function ResumeForm({ backendUrl }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const matchText = async (payload) => {
    try {
      setError("");
      setLoading(true);
      setResults([]);
      const res = await axios.post(`${backendUrl}/match`, payload);
      console.debug("/match response:", res);
      const data = res.data.matches || res.data.results || [];
      setResults(data);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.detail || err.message || "Match call failed. Check console.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitText = async (e) => {
    e.preventDefault();
    if (!text.trim()) {
      alert("Please paste your resume text first.");
      return;
    }
    await matchText({ text, top_k: 10 });
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      alert("Choose a PDF resume first.");
      return;
    }
    try {
      setError("");
      setLoading(true);
      const form = new FormData();
      form.append("file", file);
      const up = await axios.post(`${backendUrl}/upload-pdf`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      console.debug("/upload-pdf response:", up);
      const extracted = up.data.text || "";
      if (!extracted) setError("No text extracted from PDF. Ensure the PDF has selectable text.");
      setText(extracted);
      await matchText({ text: extracted, top_k: 10 });
    } catch (err) {
      console.error(err);
      setError(err?.response?.data || err.message || "PDF upload failed. Check console.");
      alert("PDF upload failed. Check console.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto mt-6 p-6 card text-white">
      <h2 className="text-2xl font-bold mb-2 text-center">Paste or Upload Resume</h2>
      <p className="muted text-center mb-6">We&apos;ll match your profile against thousands of jobs from curated datasets.</p>

      <form className="space-y-4" onSubmit={handleSubmitText}>
              {error && (
                <div className="mb-4 p-3 text-sm text-red-700 bg-red-50 border border-red-100 rounded">{error}</div>
              )}

        <div>
          <label className="block text-sm font-medium mb-1">Resume / Profile Text</label>
          <textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full border border-white/10 rounded-lg p-3 text-sm bg-transparent placeholder:muted focus:outline-none focus:ring-2 focus:ring-[rgba(124,58,237,0.25)]"
            placeholder="Paste your resume text here (skills, experience, tools...)"
          />
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files[0] || null)}
            className="text-sm text-white/80"
          />
          <button
            type="button"
            onClick={handleUpload}
            disabled={loading}
            className="px-4 py-2 rounded-lg btn-primary text-sm disabled:opacity-60"
          >
            Upload PDF &amp; Auto-Match
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full px-4 py-3 rounded-lg btn-primary font-semibold disabled:opacity-60"
        >
          {loading ? "Finding best jobs..." : "Find Jobs"}
        </button>
      </form>

      {results.length > 0 && (
        <div className="mt-8">
          <h3 className="text-xl font-semibold mb-3">Top Job Recommendations</h3>
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {results.map((job, idx) => (
              <JobCard key={idx} job={job} index={idx} />
            ))}
          </div>
        </div>
      )}

      {results.length === 0 && !loading && (
        <p className="mt-4 text-sm muted">No matches yet. Paste your resume and click "Find Jobs".</p>
      )}
    </div>
  );
}


function guessPlatformsFromText(text) {
  if (!text) return ["LinkedIn"];
  const s = text.toLowerCase();
  const platforms = new Set();
  if (s.includes("contract") || s.includes("freelance") || s.includes("upwork")) platforms.add("Upwork");
  if (s.includes("remote") || s.includes("senior") || s.includes("manager")) platforms.add("LinkedIn");
  if (s.includes("data") || s.includes("kaggle") || s.includes("machine learning") || s.includes("ml")) platforms.add("Kaggle");
  if (s.includes("entry") || s.includes("junior")) platforms.add("Indeed");
  if (s.includes("startup") || s.includes("rome") || s.includes("fullstack")) platforms.add("AngelList");
  if (platforms.size === 0) platforms.add("LinkedIn");
  return Array.from(platforms);
}

function AIAgentPanel({ job, platforms, onClose }) {
  return (
    <div className="mt-3 p-3 border rounded-md bg-white/40">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-semibold">AI Recommendation</div>
          <div className="text-sm muted">Suggested platforms and why each fits this role.</div>
        </div>
        <button onClick={onClose} className="text-sm muted">Close</button>
      </div>

      <ul className="mt-3 space-y-2">
        {platforms.map((p) => (
          <li key={p} className="text-sm">
            <strong>{p}:</strong> {getPlatformReason(p, job)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function getPlatformReason(platform, job) {
  const text = `${job.title || ""} ${job.company || ""} ${job.snippet || ""}`.toLowerCase();
  if (platform === "LinkedIn") return "Good for professional, full-time roles and networking; many corporate listings appear here.";
  if (platform === "Upwork") return "Best for contract and freelance gigs; quick hiring and short-term projects.";
  if (platform === "Kaggle") return "Great for data competitions and specialist data science roles; community-focused.";
  if (platform === "Indeed") return "Broad job board; good for entry-to-mid level and volume listings.";
  if (platform === "AngelList") return "Target startups and early-stage roles; useful for technical and founding-team positions.";
  return "Good fit depending on role specifics.";
}

function JobCard({ job, index }) {
  const platforms = useMemo(() => {
    return guessPlatformsFromText(`${job.title} ${job.company} ${job.snippet}`);
  }, [job]);

  const [open, setOpen] = useState(false);

  return (
    <div className="p-4 job-card card">
      <div className="flex justify-between items-start">
        <div>
          <div className="font-semibold text-slate-900">{job.title}</div>
          <div className="text-sm muted">{job.company} • {job.location}</div>
        </div>
        <div className="text-sm font-mono text-slate-700">{(job.score || 0).toFixed(3)}</div>
      </div>

      {job.snippet && (
        <p className="text-sm muted mt-3">{job.snippet}</p>
      )}

      <div className="mt-3 flex gap-2 items-center">
        {platforms.map((p) => (
          <span key={p} className="text-xs px-2 py-1 rounded-full border text-slate-700 bg-white/60">{p}</span>
        ))}

        <button onClick={() => setOpen((v) => !v)} className="ml-auto text-sm muted underline">{open ? "Hide" : "Why these?"}</button>
      </div>

      {open && <AIAgentPanel job={job} platforms={platforms} onClose={() => setOpen(false)} />}
    </div>
  );
}
