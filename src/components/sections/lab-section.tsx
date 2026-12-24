"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Github } from "lucide-react";
import { lab } from "@/lib/content";
import { useReadingLine } from "@/lib/use-reading-line";
import WorkBullet from "@/components/work-card";
import CaseStudyDialog, {
  CsLead,
  CsNumbered,
  CsProse,
  CsSection,
  type CaseStudy,
} from "@/components/case-study";

/**
 * Projects (Lab in code): the same rail-plus-bullets layout as Experience.
 * Each project gets its title, a GitHub link, and two or three plain-English
 * bullets; every bullet opens the same case study, which carries the detail.
 * Ordered by strength, not date.
 */

type Project = (typeof lab.projects)[number];
type Note = { label: string; text: string; warn?: boolean };

const typeOf = (p: Project) => p.status.charAt(0) + p.status.slice(1).toLowerCase();

/** Only links that were checked to resolve are in content; the label is always
    readable ("GitHub"), never the raw repository name. */
function RepoLink({ p }: { p: Project }) {
  if (!p.repo) return null;
  return (
    <a className="proj-link" href={p.repo} target="_blank" rel="noreferrer" aria-label={`${p.name} on GitHub (opens in a new tab)`}>
      <Github size={13} aria-hidden />
      GitHub
      <ArrowUpRight size={12} aria-hidden />
    </a>
  );
}

function study(p: Project): CaseStudy {
  const note = ("note" in p ? p.note : undefined) as Note | undefined;
  const framing = "framing" in p ? (p.framing as string | undefined) : undefined;

  return {
    pill: `PROJ_${p.id.toUpperCase()}`,
    title: p.name,
    meta: [typeOf(p), p.headline.join(" · ")],
    diagram: p.diagram,
    diagramAlt: p.diagramAlt,
    glance: [
      ["Type", typeOf(p)],
      ...(p.repo ? [["Code", <RepoLink key="repo" p={p} />] as [string, ReactNode]] : []),
      ["Built on", p.headline.join(" · ")],
    ],
    stack: p.stack,
    body: (
      <>
        <CsLead text={p.hook} />

        <CsSection n="01" label="Context">
          <CsProse text={p.context} />
        </CsSection>

        {framing && (
          <CsSection label="Framing" tone="callout">
            <CsProse text={framing} />
          </CsSection>
        )}

        <CsSection n="02" label="The hard part" tone="card">
          <h4 className="cs-subtitle">{p.hardPart.title}</h4>
          {p.hardPart.intro && <CsProse text={p.hardPart.intro} />}
          <CsNumbered items={p.hardPart.points} />
        </CsSection>

        {/* Warn notes are messages to the site owner, not to visitors. */}
        {note && !note.warn && (
          <CsSection label={note.label} tone="impact">
            <CsProse text={note.text} />
          </CsSection>
        )}
      </>
    ),
  };
}

const studies = lab.projects.map(study);

export default function LabSection() {
  const [open, setOpen] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const column = useRef<HTMLDivElement>(null);
  // The lit project — and its rail entry — follow the scroll; hover still moves it.
  useReadingLine(column, "[data-card]", setActive, "data-card");

  const count = String(lab.projects.length).padStart(2, "0");

  return (
    /* The same layout as Experience: an index rail left, one centred reading
       column beside it. */
    <div className="page page--flush page--split lab">
      <div className="md">
        <nav className="md-rail" aria-label="Project index">
          <div className="md-rail-head md-rail-head--title">
            <h2 className="md-rail-title">Projects</h2>
            <b aria-hidden>{count}</b>
          </div>
          {lab.projects.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className="md-tab"
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setOpen(i)}
              aria-haspopup="dialog"
            >
              <span className="md-tab-period">{p.status}</span>
              <span className="md-tab-name">{p.name}</span>
              <span className="md-tab-role">{p.headline.join(" · ")}</span>
            </button>
          ))}
        </nav>

        <div className="md-detail" role="region" aria-label="Projects">
          <div className="md-detail-inner" ref={column}>
            <div className="md-rail-head" aria-hidden>
              <span>PROJECTS</span>
              <b>{count}</b>
            </div>

            {lab.projects.map((p, i) => (
              <section
                key={p.id}
                className="wgroup"
                data-card={i}
                aria-labelledby={`proj-${p.id}`}
              >
                <header className="wgroup-head">
                  <span className="wgroup-period">{p.status}</span>
                  <h3 className="wgroup-name" id={`proj-${p.id}`}>
                    {p.name}
                  </h3>
                  <span className="wgroup-role">
                    {p.headline.join(" · ")}
                    <RepoLink p={p} />
                  </span>
                </header>

                <ul className="wlist">
                  {p.bullets.map((b, bi) => (
                    <li key={bi}>
                      <WorkBullet
                        text={b}
                        art={p.diagram}
                        detail={p.name}
                        active={i === active}
                        onActivate={() => setActive(i)}
                        onOpen={() => setOpen(i)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>

      <CaseStudyDialog
        items={studies}
        open={open}
        section="lab"
        onClose={() => setOpen(null)}
        onStep={setOpen}
      />
    </div>
  );
}
