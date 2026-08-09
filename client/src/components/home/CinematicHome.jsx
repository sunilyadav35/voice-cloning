import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import HeroNav from "./hero/HeroNav";
import HeroContent from "./hero/HeroContent";
import TextSection from "./sections/TextSection";
import FinalCTA from "./sections/FinalCTA";
import ProgressIndicator from "./navigation/ProgressIndicator";
import CircularNav from "./navigation/CircularNav";
import ScrollHint from "./navigation/ScrollHint";
import LoadingScreen from "./LoadingScreen";
import { useScrollTimeline } from "./useScrollTimeline";
import "./home.css";

const Scene = lazy(() => import("./3d/Scene"));

const SECTIONS = [
  {
    label: "01 — The architecture",
    title: "Everything, made visible.",
    description: "Look beneath the surface and discover the systems engineered to work together.",
  },
  {
    label: "02 — The core",
    title: "Power at the center.",
    description: "Every layer has a purpose. Every component works as part of a larger system.",
  },
  {
    label: "03 — The system",
    title: "Precision in every layer.",
    description: "From the smallest component to the complete system, everything is designed to work together.",
  },
  {
    label: "04 — The experience",
    title: "Technology you can understand.",
    description: "Transform complexity into clarity through an immersive visual experience.",
  },
];

function useDeviceQuality() {
  const [quality, setQuality] = useState(null);

  useEffect(() => {
    const mobile = window.innerWidth < 760;
    const cores = navigator.hardwareConcurrency || 4;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setQuality({
      highQuality: !mobile && cores >= 4,
      postProcessing: !mobile && cores >= 4 && !reducedMotion,
      mobile,
      reducedMotion,
    });
  }, []);

  return quality;
}

export default function CinematicHome({ onNavigate }) {
  const containerRef = useRef(null);
  const { sceneState, activeSection, scrollToSection } = useScrollTimeline(containerRef);
  const [loading, setLoading] = useState(true);
  const quality = useDeviceQuality();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Arise — natural AI voice studio";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="cinematic-home">
      <AnimatePresence>{loading && <LoadingScreen onDone={() => setLoading(false)} />}</AnimatePresence>

      <div className={`cinematic-canvas-fixed ${quality?.mobile ? "cinematic-canvas-fixed--mobile" : ""}`}>
        {quality && (
          <Suspense fallback={null}>
            <Scene sceneState={sceneState} quality={quality} />
          </Suspense>
        )}
      </div>

      <HeroNav onNavigate={onNavigate} onScrollToSection={scrollToSection} />
      <ProgressIndicator activeSection={activeSection} onJump={scrollToSection} />
      <CircularNav
        onPrev={() => scrollToSection(activeSection - 1)}
        onNext={() => scrollToSection(activeSection + 1)}
      />
      <ScrollHint visible={activeSection === 0} />

      <div ref={containerRef} className="cinematic-scroll-track">
        <section className="cinematic-hero" data-section-index={0}>
          <HeroContent onScrollToSection={scrollToSection} />
        </section>

        {SECTIONS.map((section, i) => (
          <TextSection
            key={section.title}
            index={i + 1}
            label={section.label}
            title={section.title}
            description={section.description}
          />
        ))}

        <FinalCTA onNavigate={onNavigate} />
      </div>
    </div>
  );
}
