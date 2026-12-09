import { useEffect, useRef } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const CYAN = "34, 211, 238";
const VIOLET = "167, 139, 250";
const LINK_DISTANCE = 130;
const MOUSE_RADIUS = 180;
const MAX_PARTICLES = 90;

/** Interactive particle "neural network" drawn on a canvas behind the hero. */
export default function HeroCanvas() {
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const mouse = { x: null, y: null };
    let particles = [];
    let width = 0;
    let height = 0;
    let frameId = 0;
    let visible = true;

    function createParticles() {
      const count = Math.min(MAX_PARTICLES, Math.floor((width * height) / 14000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: Math.random() * 1.6 + 0.6,
        color: Math.random() < 0.75 ? CYAN : VIOLET,
      }));
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); // sharp on HiDPI, capped for speed
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
      draw();
    }

    function step() {
      for (const p of particles) {
        let pullX = 0;
        let pullY = 0;
        if (mouse.x !== null) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < MOUSE_RADIUS) {
            const strength = (1 - dist / MOUSE_RADIUS) * 0.6;
            pullX = (dx / dist) * strength;
            pullY = (dy / dist) * strength;
          }
        }
        p.x += p.vx + pullX;
        p.y += p.vy + pullY;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      }
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < LINK_DISTANCE) {
            ctx.strokeStyle = `rgba(${CYAN}, ${(1 - dist / LINK_DISTANCE) * 0.3})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      if (mouse.x !== null) {
        for (const p of particles) {
          const dist = Math.hypot(mouse.x - p.x, mouse.y - p.y);
          if (dist < MOUSE_RADIUS) {
            ctx.strokeStyle = `rgba(${VIOLET}, ${(1 - dist / MOUSE_RADIUS) * 0.5})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      for (const p of particles) {
        ctx.fillStyle = `rgba(${p.color}, 0.85)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop() {
      step();
      draw();
      frameId = requestAnimationFrame(loop);
    }

    function start() {
      if (reducedMotion || frameId || !visible || document.hidden) return;
      frameId = requestAnimationFrame(loop);
    }

    function stop() {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }

    function onPointerMove(event) {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      mouse.x = inside ? x : null;
      mouse.y = inside ? y : null;
    }

    function onVisibilityChange() {
      if (document.hidden) stop();
      else start();
    }

    // Pause when the hero is scrolled off-screen or the tab is hidden (saves CPU/battery).
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    const resizeObserver = new ResizeObserver(resize);

    resizeObserver.observe(canvas);
    observer.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    start();

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}