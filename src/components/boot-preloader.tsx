"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { bootLines } from "@/lib/content";

export default function BootPreloader({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    const start = performance.now();
    /* Was 2600ms — about 4% of a recruiter's minute spent on a progress bar,
       every first visit. 1s still reads as a boot sequence. */
    const DURATION = 1000;
    let raf = 0;

    const finish = () => {
      if (done.current) return;
      done.current = true;
      setPct(100);
      setTimeout(onDone, 200);
    };

    // Any intent to get on with it ends the sequence now.
    const skip = () => {
      cancelAnimationFrame(raf);
      finish();
    };
    const skipKeys = (e: KeyboardEvent) => {
      if (!e.metaKey && !e.ctrlKey && !e.altKey) skip();
    };
    window.addEventListener("pointerdown", skip);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchstart", skip, { passive: true });
    window.addEventListener("keydown", skipKeys);

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      // ease-out so the counter decelerates into 100
      setPct(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else finish();
    };

    raf = requestAnimationFrame(tick);

    // rAF is suspended entirely in a background tab, so the sequence above
    // would never complete if the page opens unfocused. Timers still fire, so
    // this guarantees the boot always ends.
    const backstop = setTimeout(finish, DURATION + 300);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(backstop);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchstart", skip);
      window.removeEventListener("keydown", skipKeys);
    };
  }, [onDone]);

  // Which boot line is showing: divide the run into equal slices.
  const step = Math.min(bootLines.length - 1, Math.floor((pct / 100) * bootLines.length));

  return (
    <div className="boot">
      <div className="boot-inner">
        <div className="boot-bar">
          <motion.div
            className="boot-bar-fill"
            style={{ width: `${pct}%` }}
            transition={{ ease: "linear" }}
          />
        </div>

        <div className="boot-meta">
          <span className="boot-pct">{String(pct).padStart(3, "0")}</span>
          <span className="boot-line">{bootLines[step]}</span>
        </div>
      </div>
    </div>
  );
}
