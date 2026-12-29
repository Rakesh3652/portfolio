import { useRef } from "react";

const REACH = 46; // how far the knob travels, in px

/** On-screen thumb stick for touch devices. Calls onChange(x, y) with values from -1 to 1. */
export default function Joystick({ onChange }) {
  const baseRef = useRef(null);
  const knobRef = useRef(null);
  const pointer = useRef(null);

  function move(event) {
    if (pointer.current !== event.pointerId) return;
    const rect = baseRef.current.getBoundingClientRect();
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    if (length > REACH) {
      dx = (dx / length) * REACH;
      dy = (dy / length) * REACH;
    }
    knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    onChange(dx / REACH, -dy / REACH);
  }

  function start(event) {
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    move(event);
  }

  function end(event) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    knobRef.current.style.transform = "";
    onChange(0, 0);
  }

  return (
    <div
      ref={baseRef}
      aria-hidden="true"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      className="flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 border-white/25 bg-bg/45"
    >
      <div ref={knobRef} className="h-14 w-14 rounded-full bg-cyan shadow-lg" />
    </div>
  );
}
