import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import Placeholder from "./components/Placeholder";
import Section from "./components/Section";
import { useSiteData } from "./hooks/useSiteData";
import Hero from "./components/hero/Hero";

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
                <Hero profile={profile} error={error} />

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