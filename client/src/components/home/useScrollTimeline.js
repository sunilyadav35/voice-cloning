import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const SECTION_COUNT = 6; // hero, 01..04, final

/**
 * One continuous ScrollTrigger over the whole scroll track drives a mutable
 * `sceneState.current.t` (0..1) that the 3D scene reads per-frame — kept out
 * of React state so the Three.js render loop never re-renders React.
 * `activeSection` is derived from the same progress for the UI (nav,
 * progress indicator) and only updates state when the section actually
 * changes.
 */
export function useScrollTimeline(containerRef) {
  const sceneState = useRef({ t: 0 });
  const [activeSection, setActiveSection] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.6,
      onUpdate: (self) => {
        sceneState.current.t = self.progress;
        const section = Math.min(SECTION_COUNT - 1, Math.floor(self.progress * SECTION_COUNT));
        setActiveSection((prev) => (prev === section ? prev : section));
      },
    });

    return () => trigger.kill();
  }, [containerRef]);

  function scrollToSection(index) {
    const el = containerRef.current;
    if (!el) return;
    const clamped = Math.min(SECTION_COUNT - 1, Math.max(0, index));
    const scrollable = el.offsetHeight - window.innerHeight;
    // Land mid-bucket so it matches the same floor(progress * SECTION_COUNT)
    // math used to derive activeSection, rather than a boundary edge.
    const targetProgress = (clamped + 0.5) / SECTION_COUNT;
    const targetY = el.offsetTop + scrollable * targetProgress;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }

  return { sceneState, activeSection, scrollToSection, sectionCount: SECTION_COUNT };
}
