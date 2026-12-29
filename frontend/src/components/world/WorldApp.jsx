import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useStats } from "../../hooks/useStats";
import { RESUME_URL } from "../../lib/format";
import { StaticMotion } from "../../lib/motion";
import { arrangeProjects, STATIONS } from "../../world/content";
import { createWorld } from "../../world/engine";
import { loadFonts } from "../../world/textures";
import ChatWidget from "../chat/ChatWidget";
import Joystick from "./Joystick";
import { ContactPanel, JourneyPanel, ProjectsPanel, SkillsPanel, StatsPanel } from "./panels";
import WorldLoading from "./WorldLoading";

const KEY_NAMES = {
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  ShiftLeft: "run", ShiftRight: "run",
};
const PANELS = {
  projects: ProjectsPanel, skills: SkillsPanel, stats: StatsPanel, journey: JourneyPanel, contact: ContactPanel,
};
const openChat = () => window.dispatchEvent(new Event("open-chat"));
const closeChat = () => window.dispatchEvent(new Event("close-chat"));
const isTyping = (target) => target instanceof Element && target.closest("input, textarea, select, [contenteditable]");
const buttonLike = (target) => target instanceof Element && target.closest("button, a");

/** Turn a link such as /#projects into the section to open first. */
function firstSection(path) {
  if (path === "featured") return "projects";
  return STATIONS.some((item) => item.id === path) ? path : "intro";
}

export default function WorldApp({ site, siteError, startAt }) {
  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  const panelRef = useRef(null);
  const introRef = useRef(null);
  const actions = useRef({});
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState("intro");
  const [open, setOpen] = useState(() => firstSection(startAt)); // open panel: "intro", a station id, "projects/<slug>" or null
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [looked, setLooked] = useState(false); // has turned the view by hand at least once
  const [touch] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const stats = useStats();
  const calm = useReducedMotion();

  const station = open?.split("/")[0] ?? null;
  const drawerOpen = Boolean(open) && station !== "intro";

  /** Go to a station and show its content straight away (menu, tap on an exhibit, E key). */
  const visit = useCallback((id) => {
    setMenuOpen(false);
    worldRef.current?.goTo(id);
    if (id === "ai") {
      setOpen(null);
      openChat();
    } else {
      closeChat();
      setOpen(id);
    }
  }, []);

  // The engine and key listeners live for the whole session, so they read the latest values from here.
  useEffect(() => {
    actions.current = { near, open, drawerOpen, menuOpen, visit };
  });

  useEffect(() => {
    let cancelled = false;
    let world;
    loadFonts().then(() => {
      if (cancelled) return;
      world = createWorld(canvasRef.current, {
        touch,
        calm,
        startAt: firstSection(startAt),
        onNear: setNear,
        onPick: (id) => actions.current.visit(id),
        onMove: () => actions.current.open && setOpen(null),
        onLook: () => setLooked(true),
      });
      worldRef.current = world;
      if (import.meta.env.DEV) window.__world = world;
      setReady(true);
    });
    return () => {
      cancelled = true;
      worldRef.current = null;
      world?.dispose();
    };
  }, [touch, calm, startAt]);

  // Fill the room once the data arrives (or show just the room if the API is down).
  useEffect(() => {
    if (ready && (site || siteError)) worldRef.current?.setSite(site);
  }, [ready, site, siteError]);
  useEffect(() => {
    if (ready && !stats.loading) worldRef.current?.setStats(stats.data);
  }, [ready, stats.loading, stats.data]);

  // Keyboard: WASD or arrows to walk, Shift to run, E or Enter to open, Escape to close.
  useEffect(() => {
    function onKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      const state = actions.current;
      if (event.code === "Escape") {
        setMenuOpen(false);
        setOpen(null);
        return;
      }
      if (state.menuOpen) return;
      const wantsOpen = event.code === "KeyE" || (event.code === "Enter" && !buttonLike(event.target));
      if (wantsOpen && state.near && !state.drawerOpen) {
        state.visit(state.near);
        return;
      }
      const name = KEY_NAMES[event.code];
      if (!name || (state.drawerOpen && event.code.startsWith("Arrow"))) return; // arrows scroll an open panel
      event.preventDefault();
      worldRef.current?.setKey(name, true);
    }
    const onKeyUp = (event) => KEY_NAMES[event.code] && worldRef.current?.setKey(KEY_NAMES[event.code], false);
    const onBlur = () => worldRef.current?.releaseKeys();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Keep the character visible beside (desktop) or above (phone) the open panel.
  useEffect(() => {
    function update() {
      const world = worldRef.current;
      const drawer = drawerOpen ? panelRef.current?.getBoundingClientRect() : null;
      const card = station === "intro" ? introRef.current?.getBoundingClientRect() : null;
      if (drawer) world?.setInset(window.innerWidth >= 768 ? drawer.width : 0, window.innerWidth >= 768 ? 0 : drawer.height);
      else if (card) world?.setInset(window.innerWidth >= 1024 ? -card.right : 0, window.innerWidth >= 1024 ? 0 : card.height);
      else world?.setInset(chatOpen && window.innerWidth >= 900 ? 420 : 0, 0);
    }
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [drawerOpen, station, ready, chatOpen]);

  useEffect(() => {
    if (drawerOpen) panelRef.current?.focus({ preventScroll: true });
  }, [drawerOpen, station]);

  const Panel = PANELS[station];
  const stationLabel = STATIONS.find((item) => item.id === station)?.label;
  const nearLabel = !near || near === "intro" ? null
    : near === "ai" ? "Chat with my AI assistant"
    : near.startsWith("projects/")
      ? `Open ${arrangeProjects(site?.projects).wall.find((p) => near === `projects/${p.slug}`)?.name ?? "project"}`
      : `Open ${STATIONS.find((item) => item.id === near)?.label.toLowerCase()}`;

  return (
    <StaticMotion value={true}>
      <div className="fixed inset-0 overflow-hidden bg-bg">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="3D room with Rakesh's projects, skills, stats, journey and contact details. Use the menu to open any section."
          className="absolute inset-0 h-full w-full touch-none outline-none"
        />
        {!ready && <div className="absolute inset-0 z-30"><WorldLoading /></div>}

        {/* Main menu */}
        <header className="absolute inset-x-0 top-0 z-40 flex items-center justify-between gap-4 bg-linear-to-b from-bg/90 to-transparent px-4 pb-6 pt-3 sm:px-6">
          <button type="button" onClick={() => visit("intro")} aria-label="Back to the start" className="font-display text-xl font-bold">
            <span className="text-cyan">R</span>P
          </button>
          <nav aria-label="Main" className="hidden items-center gap-1 rounded-full border border-line bg-card/90 p-1 lg:flex">
            {STATIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={station === item.id ? "true" : undefined}
                onClick={() => visit(item.id)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  station === item.id ? "bg-cyan text-bg" : "text-ink hover:bg-white/10"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button type="button" onClick={() => visit("ai")} className="rounded-full px-4 py-2 text-sm font-medium text-violet transition-colors hover:bg-white/10">
              Ask my AI
            </button>
          </nav>
          <div className="flex items-center gap-2">
            <a
              href={RESUME_URL}
              download
              className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-bg transition-colors hover:bg-white/85"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
              </svg>
              <span className="sm:hidden">Resume</span>
              <span className="hidden sm:inline">Download resume</span>
            </a>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="world-menu"
              onClick={() => setMenuOpen((value) => !value)}
              className="rounded-full bg-cyan px-5 py-2.5 text-sm font-semibold text-bg lg:hidden"
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </header>

        {menuOpen && (
          <nav id="world-menu" aria-label="Sections" className="absolute inset-0 z-30 overflow-y-auto bg-bg/95 px-5 pb-10 pt-20 lg:hidden">
            <ul className="mx-auto max-w-md divide-y divide-line">
              {[...STATIONS, { id: "ai", label: "Ask my AI", hint: "Chat with an assistant that knows my work" }].map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => visit(item.id)} className="w-full py-4 text-left">
                    <span className="block font-display text-2xl font-semibold">{item.label}</span>
                    <span className="mt-0.5 block text-sm text-muted">{item.hint}</span>
                  </button>
                </li>
              ))}
              <li>
                <a href={RESUME_URL} download className="block py-4">
                  <span className="block font-display text-2xl font-semibold">Download resume</span>
                  <span className="mt-0.5 block text-sm text-muted">One-page PDF</span>
                </a>
              </li>
            </ul>
          </nav>
        )}

        {/* Introduction at the starting position */}
        {ready && open === "intro" && !menuOpen && (
          <section ref={introRef} aria-label="Introduction" className="absolute inset-x-3 bottom-3 z-20 rounded-3xl border border-line bg-card p-5 sm:p-6 lg:inset-x-auto lg:bottom-8 lg:left-8 lg:w-[430px] lg:p-7">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Hi, I'm Rakesh Prajapati</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink/85 sm:text-base">
              I build AI and full-stack apps, and I study Computer Science (Cyber Security) in Mumbai, graduating in May 2027.
              This room is my portfolio.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => visit("projects")} className="rounded-full bg-cyan px-5 py-2.5 text-sm font-semibold text-bg hover:bg-cyan/85">
                See my projects
              </button>
              <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:border-cyan">
                Walk around
              </button>
            </div>
            <p className="mt-4 text-sm text-muted">
              {touch ? "Walk with the joystick. Swipe anywhere to look around." : "Walk with W A S D or the arrow keys. Drag with the mouse to look around."}
            </p>
          </section>
        )}

        {ready && !open && !menuOpen && !chatOpen && !looked && (
          <p className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-bg/80 px-5 py-2.5 text-sm">
            {touch ? "Swipe to look around, pinch to zoom" : "Drag with the mouse to look around, scroll to zoom"}
          </p>
        )}

        {/* Open the exhibit you are standing at */}
        {ready && !open && !menuOpen && !chatOpen && nearLabel && (
          <button
            type="button"
            onClick={() => visit(near)}
            className="absolute bottom-44 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-cyan px-6 py-3 font-semibold text-bg shadow-xl sm:bottom-10"
          >
            {nearLabel}
            {!touch && <kbd className="ml-3 rounded bg-bg/20 px-2 py-0.5 font-sans text-sm">E</kbd>}
          </button>
        )}

        {ready && touch && !open && !menuOpen && !chatOpen && (
          <div className="absolute bottom-6 left-5 z-20">
            <Joystick onChange={(x, y) => worldRef.current?.setStick(x, y)} />
          </div>
        )}

        {/* Section content */}
        {drawerOpen && Panel && (
          <section
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-label={stationLabel}
            className="absolute inset-x-0 bottom-0 z-30 flex h-[62dvh] flex-col rounded-t-3xl border-t border-line bg-card outline-none md:inset-y-0 md:left-auto md:h-auto md:w-[min(520px,46vw)] md:rounded-none md:border-l md:border-t-0 md:pt-20"
          >
            <header className="flex items-center justify-between gap-4 px-5 pb-3 pt-5 md:px-8 md:pt-4">
              <h2 className="font-display text-3xl font-bold">{stationLabel}</h2>
              <button type="button" onClick={() => setOpen(null)} className="rounded-full border border-line px-4 py-2 text-sm hover:border-cyan">
                Close
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-10 pt-2 md:px-8">
              {site ? (
                <Panel site={site} stats={stats} slug={open.split("/")[1]} onSelect={visit} />
              ) : (
                <p className="text-muted">{siteError ? "Live data is unavailable right now. Please try again later." : "Loading…"}</p>
              )}
            </div>
          </section>
        )}

        {/* The bubble steps aside while a panel is open; "Ask my AI" stays in the menu. */}
        <ChatWidget onOpenChange={setChatOpen} bubbleClass={drawerOpen ? "hidden" : open || menuOpen ? "hidden lg:flex" : "flex"} />
      </div>
    </StaticMotion>
  );
}
