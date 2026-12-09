import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const ROLES = ["AI engineer.", "full-stack developer.", "secure RAG systems."];

/** Types each role, pauses, deletes it, then moves to the next one. */
export default function TypingRoles() {
  const reducedMotion = useReducedMotion();
  const [roleIndex, setRoleIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const role = ROLES[roleIndex];
    const fullyTyped = !deleting && length === role.length;
    const fullyDeleted = deleting && length === 0;
    const delay = fullyTyped ? 1600 : fullyDeleted ? 300 : deleting ? 35 : 70;

    const timer = setTimeout(() => {
      if (fullyTyped) {
        setDeleting(true);
      } else if (fullyDeleted) {
        setDeleting(false);
        setRoleIndex((index) => (index + 1) % ROLES.length);
      } else {
        setLength((value) => value + (deleting ? -1 : 1));
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [length, deleting, roleIndex, reducedMotion]);

  const shown = reducedMotion ? ROLES[0] : ROLES[roleIndex].slice(0, length);

  return (
    <p className="mt-5 font-mono text-base text-cyan md:text-lg">
      <span className="sr-only">AI engineer, full-stack developer, and builder of secure RAG systems.</span>
      <span aria-hidden="true">
        <span className="text-muted">&gt; </span>
        {shown}
        <span className="ml-0.5 inline-block h-[1.1em] w-[0.55ch] translate-y-[0.2em] animate-blink bg-cyan" />
      </span>
    </p>
  );
}