import { motion } from "framer-motion";
import MagneticButton from "../ui/MagneticButton";

const reveal = {
  hidden: { opacity: 0, y: 40, filter: "blur(10px)" },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.9, delay: 0.2 + i * 0.12, ease: [0.16, 1, 0.3, 1] },
  }),
};

export default function HeroContent({ onScrollToSection }) {
  return (
    <div className="cinematic-hero__content">
      <motion.span className="cinematic-eyebrow" custom={0} initial="hidden" animate="visible" variants={reveal}>
        Next-generation technology
      </motion.span>

      <motion.h1 className="cinematic-hero__title" custom={1} initial="hidden" animate="visible" variants={reveal}>
        See what was
        <br />
        never visible.
      </motion.h1>

      <motion.p className="cinematic-hero__sub" custom={2} initial="hidden" animate="visible" variants={reveal}>
        Experience technology from the inside out. Explore every layer,
        component and system through an immersive digital experience.
      </motion.p>

      <motion.div custom={3} initial="hidden" animate="visible" variants={reveal}>
        <MagneticButton className="cinematic-btn cinematic-btn--primary" onClick={() => onScrollToSection(1)}>
          <span>Explore the Technology</span>
          <span className="cinematic-btn__arrow" aria-hidden="true">→</span>
        </MagneticButton>
      </motion.div>

      <motion.span className="cinematic-hero__hint" custom={4} initial="hidden" animate="visible" variants={reveal}>
        Scroll to explore
      </motion.span>
    </div>
  );
}
