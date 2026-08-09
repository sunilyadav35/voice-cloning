import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import logo from "../../assets/logo.png";

export default function LoadingScreen({ onDone }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let raf;
    const start = performance.now();
    const duration = 1300;

    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      setProgress(Math.floor(p * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setTimeout(onDone, 200);
      }
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onDone]);

  return (
    <motion.div
      className="loading-screen"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: "easeInOut" }}
    >
      <div className="loading-screen__logo-wrap">
        <img src={logo} alt="Arise" className="loading-screen__logo" />
      </div>
      <span className="loading-screen__label">Loading experience</span>
      <div className="loading-screen__bar">
        <div className="loading-screen__bar-fill" style={{ width: `${progress}%` }} />
      </div>
      <span className="loading-screen__percent">{String(progress).padStart(2, "0")}%</span>
    </motion.div>
  );
}
