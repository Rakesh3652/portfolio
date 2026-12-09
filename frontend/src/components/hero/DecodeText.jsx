import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const GLYPHS = "!<>-_\\/[]{}=+*^?#01";
const DURATION_MS = 1400;

function scramble(text, revealed) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    out += i < revealed || text[i] === " " ? text[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  }
  return out;
}

/** Text that "decodes" from random symbols into the real value, left to right. */
export default function DecodeText({ text }) {
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(() => (reducedMotion ? text : scramble(text, 0)));

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(text);
      return;
    }
    const start = performance.now();
    let frameId = 0;

    const tick = (now) => {
      const progress = Math.min((now - start) / DURATION_MS, 1);
      setDisplay(scramble(text, Math.floor(progress * text.length)));
      if (progress < 1) frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameId);
  }, [text, reducedMotion]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{display}</span>
    </>
  );
}