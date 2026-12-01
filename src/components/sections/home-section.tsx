"use client";

import { ArrowDown, Download } from "lucide-react";
import DecodingName from "@/components/decoding-name";
import { brief } from "@/lib/content";

/**
 * Home is the name, the brief, the assistant and the figure.
 *
 * The brief is for the visitor with a minute to spare — usually a recruiter.
 * Role and company, availability, the three numbers, and the CV, all above the
 * fold, so nobody has to find the nav to learn the basics. The chat dock and
 * the figure are fixed layers owned by the page.
 */
export default function HomeSection({
  start = true,
  onExplore,
}: {
  start?: boolean;
  /** Scrolls on to Experience. */
  onExplore: () => void;
}) {
  return (
    <div className="home">
      <DecodingName start={start} />

      <div className="brief" data-on={start}>
        <p className="brief-line">
          <span>
            {brief.role} <span className="brief-at">@</span> {brief.company}
          </span>
          <span className="brief-sep" aria-hidden>
            ·
          </span>
          <span className="brief-open">
            <i aria-hidden />
            {brief.status}
          </span>
          <span className="brief-sep" aria-hidden>
            ·
          </span>
          <span>{brief.location}</span>
        </p>

        <ul className="brief-proof" aria-label="Highlights">
          {brief.proof.map((s) => (
            <li key={s.label}>
              <b>{s.value}</b>
              <span>{s.label.toLowerCase()}</span>
            </li>
          ))}
        </ul>

        <div className="brief-cta">
          <a
            className="btn btn--primary"
            href={brief.cv}
            download="Shashank-Srivastava-CV.pdf"
          >
            <Download size={15} aria-hidden />
            Download CV
          </a>
          <button type="button" className="btn" onClick={onExplore}>
            See experience
            <ArrowDown size={15} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
