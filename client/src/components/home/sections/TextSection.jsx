import { motion } from "framer-motion";

export default function TextSection({ index, label, title, description }) {
  return (
    <section className="cinematic-section" data-section-index={index} aria-label={title}>
      <motion.div
        className="cinematic-section__inner"
        initial={{ opacity: 0, y: 50, filter: "blur(12px)" }}
        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        <span className="cinematic-eyebrow">{label}</span>
        <h2 className="cinematic-section__title">{title}</h2>
        <p className="cinematic-section__desc">{description}</p>
      </motion.div>
    </section>
  );
}
