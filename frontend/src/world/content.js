/** Menu order and labels. `id` matches the station ids used by the 3D engine. */
export const STATIONS = [
  { id: "intro", label: "About", hint: "Who I am and what I study" },
  { id: "projects", label: "Projects", hint: "Things I have built, with code and demos" },
  { id: "skills", label: "Skills", hint: "Languages, frameworks and tools" },
  { id: "stats", label: "Stats", hint: "Live LeetCode and GitHub numbers" },
  { id: "journey", label: "Journey", hint: "Experience, education and certifications" },
  { id: "contact", label: "Contact", hint: "Email, LinkedIn and GitHub" },
];

const WALL_ORDER = [
  "securedocs-ai",
  "gh-intentos",
  "gh-portfolio",
  "gh-hireflow-ai",
  "edemy-lms",
  "moderation-guard",
];

/** Repos synced from GitHub only have a raw name and tagline; these give the main ones proper text. */
const OVERRIDES = {
  "gh-intentos": {
    name: "IntentOS",
    summary: "AI web intent engine: type a goal in plain English and it plans, checks and runs the steps.",
    tech: ["Java 21", "Spring Boot", "PostgreSQL", "React", "Groq LLM", "Docker"],
    highlights: [
      "An LLM planner turns a plain-English goal into a JSON plan that the Spring Boot backend validates and executes step by step on a demo e-commerce store.",
      "Role-based permission checks for three roles (Admin, Support, Viewer), failure detection, clarification prompts for vague goals, and a full audit trail of every action.",
      "Dockerized backend on Render with Neon PostgreSQL and a React frontend on Vercel.",
    ],
  },
  "gh-portfolio": {
    name: "AI Portfolio",
    summary: "This website: a RAG chatbot that answers questions about my work, with daily GitHub and LeetCode sync.",
    tech: ["React", "FastAPI", "PostgreSQL", "pgvector", "Groq", "Gemini"],
    highlights: [
      "Hybrid search, Reciprocal Rank Fusion and LLM re-ranking; only admin-approved knowledge goes live.",
      "Raised evaluation accuracy from 90.9% to 100% on a 22-question test set and blocked 10/10 red-team prompt attacks.",
    ],
  },
  "gh-hireflow-ai": { name: "HireFlow AI", status: "In progress" }, // remove status once it is finished
};

/** Split projects into the six shown on the wall and the remaining repositories. */
export function arrangeProjects(projects = []) {
  const all = projects.map((project) => ({ ...project, ...OVERRIDES[project.slug] }));
  const bySlug = new Map(all.map((project) => [project.slug, project]));
  const wall = WALL_ORDER.map((slug) => bySlug.get(slug)).filter(Boolean);
  for (const project of all) {
    if (wall.length >= WALL_ORDER.length) break;
    if (!wall.includes(project)) wall.push(project);
  }
  return { wall, rest: all.filter((project) => !wall.includes(project)) };
}
