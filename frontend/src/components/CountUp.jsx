import { useContext, useRef } from "react";
import { gsap, useGSAP } from "../lib/gsap";
import { StaticMotion } from "../lib/motion";

/** Counts from 0 to `value` when scrolled into view. Screen readers get the final value. */
export default function CountUp({ value, prefix = "", suffix = "", duration = 1.6 }) {
  const ref = useRef(null);
  const isStatic = useContext(StaticMotion);
  const finalText = `${prefix}${value}${suffix}`;

  useGSAP(
    () => {
      if (isStatic) return;
      const el = ref.current;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const counter = { n: 0 };
        el.textContent = `${prefix}0${suffix}`;
        gsap.to(counter, {
          n: value,
          duration,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
          onUpdate: () => {
            el.textContent = `${prefix}${Math.round(counter.n)}${suffix}`;
          },
        });
        return () => {
          el.textContent = finalText;
        };
      });
      return () => mm.revert();
    },
    { dependencies: [value], scope: ref },
  );

  return (
    <>
      <span className="sr-only">{finalText}</span>
      <span ref={ref} aria-hidden="true">
        {finalText}
      </span>
    </>
  );
}