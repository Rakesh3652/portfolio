import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import Placeholder from "./components/Placeholder";
import Section from "./components/Section";
import { useSiteData } from "./hooks/useSiteData";

export default function App() {
  const { data, error, loading } = useSiteData();
  const profile = data?.profile;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <Navbar />

      <main id="main" aria-busy={loading}>
        {/* Hero: replaced by the animated version in Lesson 5. */}
        <section id="top" className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-5 pt-16">
          <p className="font-mono text-sm text-cyan">// hello, world</p>
          <h1 className="mt-4 font-display text-5xl font-bold tracking-tight md:text-7xl">
            {profile?.full_name ?? "Rakesh Prajapati"}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            {profile?.headline ?? "AI Engineer and Full-Stack Developer"}
          </p>
          {error && (
            <p role="alert" className="mt-6 font-mono text-sm text-violet">
              Live data is unavailable right now. Please try again later.
            </p>
          )}
        </section>

        <Section id="featured" eyebrow="01 / featured" title="Featured project"><Placeholder lesson={6} /></Section>
        <Section id="projects" eyebrow="02 / projects" title="Things I've built"><Placeholder lesson={7} /></Section>
        <Section id="skills" eyebrow="03 / skills" title="Tools I work with"><Placeholder lesson={8} /></Section>
        <Section id="stats" eyebrow="04 / live stats" title="LeetCode and GitHub"><Placeholder lesson={10} /></Section>
        <Section id="journey" eyebrow="05 / journey" title="Experience and certifications"><Placeholder lesson={8} /></Section>
        <Section id="contact" eyebrow="06 / contact" title="Let's build something"><Placeholder lesson={8} /></Section>
      </main>

      <Footer profile={profile} />
    </>
  );
}