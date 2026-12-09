import Reveal from "../Reveal";
import ProjectCard from "./ProjectCard";

export default function ProjectsGrid({ projects }) {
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

  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {others.map((project, index) => (
        <li key={project.slug}>
          <Reveal delay={index * 0.08} className="h-full">
            <ProjectCard project={project} index={index} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}