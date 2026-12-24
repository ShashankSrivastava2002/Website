"use client";

import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { work } from "@/lib/content";
import { EASE, STAGE } from "@/lib/motion";
import { useReadingLine } from "@/lib/use-reading-line";
import WorkBullet from "@/components/work-card";
/* Detail pages for Experience are switched off for now — see the commented
   CaseStudyDialog below. `study()` still builds them, so turning them back on
   is uncommenting the three marked spots. */
import CaseStudyDialog, {
  CsChips,
  CsLead,
  CsNumbered,
  CsSection,
  type CaseStudy,
} from "@/components/case-study";

/**
 * Experience: the career rail on the left and, beside it, one centred reading
 * column. Under each company's title is a short list of plain-English
 * achievement bullets; each bullet opens that area's case study, where the
 * engineering detail lives. The robot steps out for this section, so there is
 * no empty middle zone any more.
 */

type Company = (typeof work.companies)[number];
type Area = Company["areas"][number];
type Point = { text: string; inferred?: boolean };

/**
 * The phrases the copy already bolds — the author's own emphasis — lifted into
 * a highlights row. Nothing is written here; it is extracted.
 */
function highlights(points: Point[]) {
  const out: string[] = [];
  // exec loop rather than matchAll: the tsconfig target predates iterating it.
  const re = /\*\*([^*]+)\*\*/g;
  for (const p of points) {
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(p.text))) {
      const t = m[1].replace(/[`*]/g, "").replace(/\.$/, "").trim();
      if (t.length > 3 && t.length <= 96 && !out.includes(t)) out.push(t);
    }
  }
  return out.slice(0, 5);
}

/**
 * The company stack filtered down to what this area actually mentions, so the
 * chips are about the work on the card rather than the whole employer.
 * Bounded on both sides — SAM must not match "same", which the generative
 * area's copy uses — and version suffixes are dropped, so YOLOV8 still
 * matches "YOLO".
 */
function stackFor(text: string, stack: readonly string[]) {
  const hay = text.toLowerCase();
  const generic = new Set(["custom", "model"]);
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return stack.filter((entry) =>
    entry.split("/").some((part) => {
      const phrase = part.trim().toLowerCase().replace(/\s*v?\d+(\.\d+)?$/, "");
      if (!phrase) return false;
      const first = phrase.split(/\s+/)[0];
      const words = [phrase, ...(first.length >= 4 && !generic.has(first) ? [first] : [])];
      return words.some((w) => new RegExp(`\\b${esc(w)}\\b`, "i").test(hay));
    })
  );
}

function study(c: Company, a: Area): CaseStudy {
  const lead = "lead" in a ? a.lead : undefined;
  const longLead = lead && lead.length >= 40 ? lead : undefined;
  const points = a.points as Point[];
  // With no real lead, the first point is the definition of the thing — it
  // becomes the opening sentence and the list carries the rest.
  const opening = longLead ?? points[0]?.text ?? "";
  const listed = longLead ? points : points.slice(1);
  const hl = highlights(listed);
  const text = [lead ?? "", ...points.map((p) => p.text)].join(" ");

  return {
    pill: `${c.id.toUpperCase()}_${a.index}`,
    // A lead too short to be a sentence ("The flagship.") is a label, so it
    // is shown as one.
    badge: lead && !longLead ? lead.replace(/\.$/, "") : undefined,
    title: a.title,
    meta: [c.name, c.role, c.period],
    diagram: a.diagram,
    diagramAlt: a.diagramAlt,
    glance: [
      ["Company", c.name],
      ["Role", c.role],
      ["Period", c.period],
      ["Location", c.location],
    ],
    stack: stackFor(text, c.stack),
    body: (
      <>
        <CsLead text={opening} />
        {hl.length > 0 && (
          <CsSection label="Highlights" tone="callout">
            <CsChips items={hl} />
          </CsSection>
        )}
        {listed.length > 0 && (
          <CsSection n="01" label="What was built" tone="card">
            <CsNumbered items={listed} />
          </CsSection>
        )}
        {listed.some((p) => p.inferred) && (
          <p className="cs-foot">† Inferred from the nature of the work — confirm before relying on it.</p>
        )}
      </>
    ),
  };
}

/** Every area of every company, in page order — the case-study pager walks
    straight from one company's last project into the next company's first. */
const timeline = work.companies.flatMap((c, ci) =>
  c.areas.map((a) => ({ company: c, ci, area: a, study: study(c, a) }))
);
const studies = timeline.map((t) => t.study);

/** The recruiter line for an area, if it has one. Areas without one are still
    case studies — the pager reaches them — they just have no line of their own. */
const bulletOf = (a: Area) => ("bullet" in a ? (a.bullet as string) : undefined);

/**
 * Experience as one continuous timeline.
 *
 * Every company's bullets run down the one column in order, each group under
 * its own header, and scrolling carries the reader from the end of one company
 * straight into the next. The rail stays beside them as a position indicator —
 * it lights the company being read, and a click scrolls to that company.
 *
 * The active bullet follows the reading line too. Hover and focus still move
 * it directly.
 */
export default function WorkSection() {
  // DETAIL PAGES (1/3) — uncomment to bring back the Experience detail popup.
  // const [open, setOpen] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [company, setCompany] = useState(0);
  const column = useRef<HTMLDivElement>(null);

  useReadingLine(column, "[data-card]", setActive, "data-card");
  useReadingLine(column, "[data-group]", setCompany);

  const jumpTo = useCallback((ci: number) => {
    const el = column.current?.querySelector<HTMLElement>(`[data-group="${ci}"]`);
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }, []);

  const total = String(timeline.filter((t) => bulletOf(t.area)).length).padStart(2, "0");

  return (
    /* page--split: rail left, one centred reading column beside it. */
    <div className="page page--flush page--split">
      <div className="md">
        <nav className="md-rail" aria-label="Companies">
          <div className="md-rail-head md-rail-head--title">
            <h2 className="md-rail-title">Experience</h2>
            <b aria-hidden>{String(work.companies.length).padStart(2, "0")}</b>
          </div>
          {work.companies.map((c, ci) => (
            <button
              key={c.id}
              type="button"
              className="md-tab"
              data-active={ci === company}
              aria-current={ci === company ? "true" : undefined}
              onClick={() => jumpTo(ci)}
            >
              <span className="md-tab-period">{c.period}</span>
              <span className="md-tab-name">{c.name}</span>
              <span className="md-tab-role">{c.role}</span>
            </button>
          ))}
        </nav>

        <div className="md-detail">
          <div className="md-detail-inner" ref={column}>
            <div className="md-rail-head" aria-hidden>
              <span>SELECTED WORK</span>
              <b>{total}</b>
            </div>

            {work.companies.map((c, ci) => (
              <section
                key={c.id}
                className="wgroup"
                data-group={ci}
                aria-labelledby={`wgroup-${c.id}`}
              >
                <header className="wgroup-head">
                  <span className="wgroup-period">{c.period}</span>
                  <h3 className="wgroup-name" id={`wgroup-${c.id}`}>
                    {c.name}
                  </h3>
                  <span className="wgroup-role">{c.role}</span>
                </header>

                <ul className="wlist">
                  {timeline.map((t, gi) => {
                    const line = bulletOf(t.area);
                    return t.ci !== ci || !line ? null : (
                      <li key={`${c.id}-${t.area.index}`} data-card={gi}>
                        <WorkBullet
                          text={line}
                          art={t.area.diagram}
                          detail={t.area.title}
                          active={gi === active}
                          onActivate={() => setActive(gi)}
                          // DETAIL PAGES (2/3)
                          // onOpen={() => setOpen(gi)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>

      {/* DETAIL PAGES (3/3)
      <CaseStudyDialog
        items={studies}
        open={open}
        section="work"
        onClose={() => setOpen(null)}
        onStep={setOpen}
      />
      */}
    </div>
  );
}

export function SectionIntro({
  index,
  label,
  text,
}: {
  index: string;
  label: string;
  text: string;
}) {
  return (
    <motion.header
      className="page-intro"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: STAGE.duration, ease: EASE, delay: STAGE.intro }}
    >
      <span className="page-index">
        {index} / {label}
      </span>
      <p>{text}</p>
    </motion.header>
  );
}

export function PanelHead({ title, count }: { title: string; count: number }) {
  return (
    <div className="panel-head">
      <span>{title}</span>
      <b>{String(count).padStart(2, "0")}</b>
    </div>
  );
}
