import ResumeForm from "../components/ResumeForm";

export default function Home() {
  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8000";

  return (
    <main className="min-h-screen">
      <div className="site-container py-16">
        <section className="grid gap-8 md:grid-cols-2 items-start">
          <div className="pt-6">
            <h2 className="hero-title text-4xl font-extrabold leading-tight mb-4">Find jobs that match your resume — instantly</h2>
            <p className="muted mb-6 text-lg">Paste your resume or upload a PDF and our model will surface the most relevant job postings from curated datasets.</p>
            <div className="flex gap-3">
              <a href="#resume-form" className="btn-primary inline-flex items-center gap-2">Get started</a>
              <a href="#" className="px-4 py-2 rounded-lg border border-white/10 muted">How it works</a>
            </div>
            <div className="mt-8 text-sm muted">
              <strong>Pro tip:</strong> include skills and tools (e.g., Python, React, Kubernetes) for better matches.
            </div>
          </div>

          <div id="resume-form" className="">
            <ResumeForm backendUrl={backendUrl} />
          </div>
        </section>
      </div>
    </main>
  );
}
