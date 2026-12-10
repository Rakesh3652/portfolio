import { useEffect, useState } from "react";
import { getMe, logout } from "../../lib/adminApi";
import { timeAgo } from "../../lib/format";

const ERRORS = {
  denied: "That GitHub account isn't allowed to manage this site.",
  state: "Sign-in expired or was interrupted. Please try again.",
  github: "GitHub sign-in failed. Please try again.",
};

export default function AdminApp({ error }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | signed-out | signed-in

  useEffect(() => {
    document.title = "Admin | Rakesh Prajapati";
    getMe()
      .then((data) => {
        setSession(data);
        setStatus("signed-in");
      })
      .catch(() => setStatus("signed-out"));
  }, []);

  async function handleLogout() {
    try {
      await logout(session.csrf_token);
    } finally {
      setSession(null);
      setStatus("signed-out");
    }
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col justify-center px-5 py-16">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan">/#/admin</p>
      <h1 className="mt-3 font-display text-4xl font-bold">Admin</h1>

      {status === "loading" && <p className="mt-6 font-mono text-sm text-muted">Checking your session…</p>}

      {status === "signed-out" && (
        <div className="mt-6 max-w-md">
          <p className="text-muted">Sign in to manage what the website and the AI assistant know.</p>
          {error && ERRORS[error] && (
            <p role="alert" className="mt-5 rounded-xl border border-violet/40 px-4 py-3 text-sm text-violet">
              {ERRORS[error]}
            </p>
          )}
          <a
            href="/api/auth/login"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-medium text-bg transition-colors hover:bg-ink/85"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" />
            </svg>
            Sign in with GitHub
          </a>
        </div>
      )}

      {status === "signed-in" && session && (
        <div className="mt-6">
          <p className="flex items-center gap-2 text-lg">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-cyan shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
            Signed in as <strong>@{session.login}</strong>
          </p>
          <p className="mt-1 font-mono text-xs text-muted">Session ends {timeAgo(session.expires_at)}</p>
          <div className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center font-mono text-sm text-muted">
            Knowledge manager arrives in Lesson 23
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-8 rounded-full border border-line px-6 py-3 transition-colors hover:border-cyan hover:text-cyan"
          >
            Sign out
          </button>
        </div>
      )}

      <a href="#/" className="mt-12 font-mono text-xs text-muted hover:text-cyan">← Back to portfolio</a>
    </main>
  );
}