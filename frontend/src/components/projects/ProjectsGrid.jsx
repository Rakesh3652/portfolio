import { useState } from "react";
import Reveal from "../Reveal";
import ProjectCard from "./ProjectCard";

const INITIAL_COUNT = 6;

export default function ProjectsGrid({ projects }) {
  const [showAll, setShowAll] = useState(false);

  if (!projects) {
    return (
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl border border-line bg-card/60" />
        ))}
      </div>
    );
  }

  const others = projects.filter((project) => !project.is_featured);
  const visible = showAll ? others : others.slice(0, INITIAL_COUNT);

  return (
    <div>
      <ul id="project-list" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((project, index) => (
          <li key={project.slug}>
            <Reveal delay={(index % INITIAL_COUNT) * 0.08} className="h-full">
              <ProjectCard project={project} index={index} />
            </Reveal>
          </li>
        ))}
      </ul>

      {others.length > INITIAL_COUNT && (
        <div className="mt-10 text-center">
          <button
            type="button"
            aria-expanded={showAll}
            aria-controls="project-list"
            onClick={() => setShowAll((value) => !value)}
            className="rounded-full border border-line px-6 py-3 font-mono text-sm transition-colors hover:border-cyan hover:text-cyan"
          >
            {showAll ? "Show fewer" : `Show all ${others.length} projects`}
          </button>
        </div>
      )}
    </div>
  );
}