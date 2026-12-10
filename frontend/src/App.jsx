import { useEffect } from "react";
import ContactSection from "./components/contact/ContactSection";
import FeaturedProject from "./components/featured/FeaturedProject";
import Footer from "./components/Footer";
import Hero from "./components/hero/Hero";
import JourneySection from "./components/journey/JourneySection";
import Navbar from "./components/Navbar";
import StatsSection from "./components/stats/StatsSection";
import ProjectsGrid from "./components/projects/ProjectsGrid";
import Section from "./components/Section";
import SkillsSection from "./components/skills/SkillsSection";
import { useSiteData } from "./hooks/useSiteData";
import { ScrollTrigger } from "./lib/gsap";
import ChatWidget from "./components/chat/ChatWidget";
import AdminApp from "./components/admin/AdminApp";
import { useHashRoute } from "./hooks/useHashRoute";

export default function App() {
    const route = useHashRoute();
  const { data, error, loading } = useSiteData();
  const profile = data?.profile;
  const featured = data?.projects?.find((project) => project.is_featured);

  // Content height changes once data arrives, so recalculate scroll-trigger positions.
  useEffect(() => {
    if (data) ScrollTrigger.refresh();
  }, [data]);
    if (route.path.startsWith("/admin")) {
    return <AdminApp error={route.params.get("error")} />;
  }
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
        <Hero profile={profile} error={error} />

        <Section id="featured" eyebrow="01 / featured" title="Featured project">
          <FeaturedProject project={featured} profile={profile} />
        </Section>

        <Section id="projects" eyebrow="02 / projects" title="Things I've built">
          <ProjectsGrid projects={data?.projects} />
        </Section>

        <Section id="skills" eyebrow="03 / skills" title="Tools I work with">
          <SkillsSection skills={data?.skills} />
        </Section>

              <Section id="stats" eyebrow="04 / live stats" title="LeetCode and GitHub">
          <StatsSection profile={profile} />
        </Section>

        
        <Section id="journey" eyebrow="05 / journey" title="Experience and certifications">
          <JourneySection experience={data?.experience} certifications={data?.certifications} />
        </Section>

        <Section id="contact" eyebrow="06 / contact" title="Get in touch">
          <ContactSection profile={profile} />
        </Section>
      </main>

      <Footer profile={profile} />
            <ChatWidget />
    </>
    
  );
}