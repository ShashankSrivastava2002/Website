"use client";

import { motion } from "framer-motion";
import { Mail, Github, Linkedin, FileText, ArrowUpRight, GraduationCap } from "lucide-react";
import { about, contact, work, type Mood } from "@/lib/content";
import { EASE, STAGE, bodyDelay } from "@/lib/motion";
import Medallions from "@/components/medallions";

const ICONS = {
  mail: Mail,
  github: Github,
  linkedin: Linkedin,
  file: FileText,
} as const;

/**
 * About, with Contact folded in: one card with education and how to reach
 * him — nothing else. The figure (and its robot-to-human flip) stands in the
 * left column; the bubbles around it are links.
 *
 * `human` is owned by the page, because the 3D stage reads it too.
 */
export default function AboutSection({
  human,
  onFlip,
  onMood,
}: {
  human: boolean;
  onFlip: () => void;
  onMood: (m: Mood) => void;
}) {
  const edu = work.education[0];
  const reveal = (i: number) => ({
    initial: { opacity: 0, y: 22 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: STAGE.duration, ease: EASE, delay: bodyDelay(i) },
  });

  return (
    <div className="page">
      {/* Titled like Experience and Projects: the name left, the nav index right. */}
      <div className="md-rail-head md-rail-head--title about-title">
        <h2 className="md-rail-title">About</h2>
        <b aria-hidden>04</b>
      </div>

      <div className="about-grid">
        {/* ----------------------- badges ----------------------- */}
        {/* The figure itself is the 3D stage behind this column — the robot
            dissolves into the human model there. The column is as tall as the
            card stack now, so the badges and the flip control ride in a
            sticky, screen-high frame that stays with the fixed figure. */}
        <div className="about-figure">
          <div className="about-figure-stick">
            {/* The 3D figure renders in the layer behind this column; this is
                the hit area that triggers the identity flip. */}
            <button
              className="figure-hit"
              onClick={onFlip}
              aria-label={human ? "Switch back to the robot" : "Switch to the human"}
            >
              <span className="figure-hint">
                {human ? "TAP TO RETURN" : "TAP TO REVEAL"}
              </span>
            </button>

            <Medallions items={about.badges} />
          </div>
        </div>

        <div className="about-stack">
          {/* One card: education, then how to get in touch.
              id="contact" keeps old /#contact links landing here. */}
          <motion.div className="about-card about-contact" id="contact" {...reveal(1)}>
            {/* ----------------------- education ----------------------- */}
            <section className="about-sub" aria-labelledby="about-edu">
              <div className="panel-head panel-head--flush">
                <span id="about-edu">EDUCATION</span>
              </div>
              <div className="edu">
                <span className="edu-icon" aria-hidden>
                  <GraduationCap size={20} />
                </span>
                <div className="edu-text">
                  <b>{edu.title}</b>
                  <span>{edu.company}</span>
                </div>
                <span className="edu-period">{edu.period}</span>
              </div>
            </section>

            {/* ------------------------ contact ------------------------ */}
            <section className="about-sub" aria-labelledby="about-contact">
              <div className="panel-head panel-head--flush">
                <span id="about-contact">GET IN TOUCH</span>
              </div>

              <ul className="links">
                {contact.links.map((l) => {
                  const Icon = ICONS[l.icon as keyof typeof ICONS];
                  return (
                    <li key={l.label}>
                      <a
                        href={l.href}
                        target={l.href.startsWith("http") || l.href.endsWith(".pdf") ? "_blank" : undefined}
                        rel="noreferrer"
                        onMouseEnter={() => onMood("listening")}
                        onMouseLeave={() => onMood("idle")}
                      >
                        <span className="link-icon"><Icon size={16} /></span>
                        <span className="link-text">
                          <b>{l.label}</b>
                          <em>{l.value}</em>
                        </span>
                        <ArrowUpRight size={14} className="link-out" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
