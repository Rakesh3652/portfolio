import { useRef } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import DecodeText from "./DecodeText";
import HeroCanvas from "./HeroCanvas";
import TypingRoles from "./TypingRoles";

export default function Hero({ profile, error }) {
  const glowRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const name = profile?.full_name ?? "Rakesh Prajapati";
  const headline = profile?.headline ?? "AI Engineer and Full-Stack Developer";
  const location = profile?.location?.split(",")[0] ?? "Mumbai";

  // Move the glow with CSS variables, so no React re-render happens on every mouse move.
  function handlePointerMove(event) {
    if (reducedMotion || !glowRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    glowRef.current.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    glowRef.current.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <section
      id="top"
      onPointerMove={handlePointerMove}
      className="relative isolate flex min-h-svh items-center overflow-hidden pt-16"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 top-20 h-96 w-96 animate-float-a rounded-full bg-cyan/20 blur-3xl" />
        <div className="absolute -right-24 bottom-10 h-[28rem] w-[28rem] animate-float-b rounded-full bg-violet/20 blur-3xl" />
        <HeroCanvas />
        <div
          ref={glowRef}
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(500px circle at var(--mx, 50%) var(--my, 40%), rgba(34, 211, 238, 0.10), transparent 60%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-bg" />
      </div>

      <div className="mx-auto w-full max-w-6xl px-5">
        <p className="font-mono text-sm text-cyan">// hello, world. I'm</p>
        <h1 className="mt-4 font-display text-5xl font-bold tracking-tight sm:text-6xl md:text-7xl lg:text-8xl">
          <DecodeText text={name} />
        </h1>
        <TypingRoles />
        <p className="mt-6 max-w-xl text-lg text-muted">
          {headline}, based in {location}.
        </p>

        <div className="mt-10 flex flex-wrap gap-4">
          <a
            href="#featured"
            className="rounded-full bg-cyan px-6 py-3 font-medium text-bg transition-colors hover:bg-cyan/85"
          >
            View my work
          </a>
          <a
            href="#contact"
            className="rounded-full border border-line px-6 py-3 font-medium text-ink transition-colors hover:border-cyan hover:text-cyan"
          >
            Get in touch
          </a>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("open-chat"))}
            className="rounded-full border border-violet/60 px-6 py-3 font-medium text-violet transition-colors hover:bg-violet hover:text-bg"
          >
            Ask my AI
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-6 font-mono text-sm text-violet">
            Live data is unavailable right now. Please try again later.
          </p>
        )}
      </div>

      <a
        href="#featured"
        aria-label="Scroll to featured project"
        className="absolute bottom-8 left-1/2 -translate-x-1/2 font-mono text-xs text-muted transition-colors hover:text-cyan"
      >
        scroll ↓
      </a>
    </section>
  );
}