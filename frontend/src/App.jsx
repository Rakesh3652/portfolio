import { lazy, Suspense, useEffect } from "react";
import ChatWidget from "./components/chat/ChatWidget";
import ContactSection from "./components/contact/ContactSection";
import FeaturedProject from "./components/featured/FeaturedProject";
import Footer from "./components/Footer";
import Hero from "./components/hero/Hero";
import JourneySection from "./components/journey/JourneySection";
import Navbar from "./components/Navbar";
import ProjectsGrid from "./components/projects/ProjectsGrid";
import Section from "./components/Section";
import SkillsSection from "./components/skills/SkillsSection";
import StatsSection from "./components/stats/StatsSection";
import WorldLoading from "./components/world/WorldLoading";
import { useHashRoute } from "./hooks/useHashRoute";
import { useSiteData } from "./hooks/useSiteData";
import { ScrollTrigger } from "./lib/gsap";
import { canRunWorld } from "./lib/webgl";

// Admin code is downloaded only when someone opens /#/admin.
const AdminApp = lazy(() => import("./components/admin/AdminApp"));
// Three.js is downloaded only when the 3D room is shown.
const WorldApp = lazy(() => import("./components/world/WorldApp"));

function skipToContent(event) {
  // Move focus without touching the URL hash (the hash holds our route).
  event.preventDefault();
  const main = document.getElementById("main");
  main?.focus();
  main?.scrollIntoView();
}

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
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#05070d]" />}>
        <AdminApp />
      </Suspense>
    );
  }

  // The 3D room is the site. The scrolling page below is only a fallback for devices without WebGL.
  if (canRunWorld()) {
    return (
      <Suspense fallback={<WorldLoading />}>
        <WorldApp site={data} siteError={error} startAt={route.path} />
      </Suspense>
    );
  }

  return (
    <>
      <a href="#main" className="skip-link" onClick={skipToContent}>
        Skip to content
      </a>

      <Navbar />

      <main id="main" tabIndex={-1} aria-busy={loading} className="outline-none">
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