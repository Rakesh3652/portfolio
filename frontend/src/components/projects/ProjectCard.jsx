import { useRef, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const MAX_CHIPS = 5;
const TILT_X = 10; // degrees, top/bottom
const TILT_Y = 12; // degrees, left/right

export default function ProjectCard({ project, index }) {
  const cardRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  const detailsId = `${project.slug}-details`;
  const chips = project.tech.slice(0, MAX_CHIPS);
  const hiddenCount = project.tech.length - chips.length;

  // Tilt and glow follow the mouse via CSS variables (no React re-render per move).
  function handlePointerMove(event) {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const el = cardRef.current;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--rx", `${(0.5 - py) * TILT_X}deg`);
    el.style.setProperty("--ry", `${(px - 0.5) * TILT_Y}deg`);
    el.style.setProperty("--gx", `${px * 100}%`);
    el.style.setProperty("--gy", `${py * 100}%`);
  }

  function handlePointerLeave() {
    const el = cardRef.current;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }

  return (
    <article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-card p-6 transition-[transform,border-color] duration-150 ease-out hover:border-cyan/40"
      style={{ transform: "perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(360px circle at var(--gx, 50%) var(--gy, 50%), rgba(34, 211, 238, 0.14), transparent 45%)",
        }}
      />

      <div className="relative flex h-full flex-col">
        <p className="font-mono text-xs text-cyan">{String(index + 2).padStart(2, "0")}</p>
        <h3 className="mt-3 font-display text-xl font-semibold">{project.name}</h3>
        <p className="mt-3 text-sm leading-relaxed text-muted">{project.summary}</p>

        <ul aria-label="Tech stack" className="mt-5 flex flex-wrap gap-2">
          {chips.map((tech) => (
            <li key={tech} className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[11px] text-muted">
              {tech}
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[11px] text-muted">
              +{hiddenCount} more
            </li>
          )}
        </ul>

        {open && (
          <ul id={detailsId} className="mt-5 space-y-2 border-t border-line pt-4">
            {project.highlights.map((item) => (
              <li key={item} className="flex gap-2 text-xs leading-relaxed text-ink/85">
                <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet" />
                {item}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center gap-5 pt-6 font-mono text-xs">
          {project.highlights.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen((value) => !value)}
              className="text-muted transition-colors hover:text-cyan"
            >
              {open ? "Hide details ▴" : "Details ▾"}
            </button>
          )}
          {project.repo_url && (
            <a
              href={project.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.name} source code on GitHub`}
              className="text-cyan hover:underline"
            >
              Code ↗
            </a>
          )}
          {project.live_url && (
            <a
              href={project.live_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${project.name} live demo`}
              className="text-violet hover:underline"
            >
              Live ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}