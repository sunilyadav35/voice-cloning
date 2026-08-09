import { motion } from "framer-motion";
import MagneticButton from "../ui/MagneticButton";

export default function FinalCTA({ onNavigate }) {
  return (
    <section className="cinematic-final" data-section-index={5} aria-label="Explore what comes next">
      <motion.div
        className="cinematic-final__inner"
        initial={{ opacity: 0, y: 40, filter: "blur(12px)" }}
        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        <h2 className="cinematic-final__title">Explore what comes next.</h2>
        <p className="cinematic-final__sub">
          Technology shouldn't just be experienced. It should be understood.
        </p>
        <div className="cinematic-final__actions">
          <MagneticButton className="cinematic-btn cinematic-btn--primary" onClick={() => onNavigate("voice-clone")}>
            <span>Explore Platform</span>
            <span className="cinematic-btn__arrow" aria-hidden="true">→</span>
          </MagneticButton>
          <MagneticButton className="cinematic-btn cinematic-btn--ghost" onClick={() => onNavigate("video-cloning")}>
            <span>Talk to us</span>
          </MagneticButton>
        </div>
      </motion.div>
    </section>
  );
}
