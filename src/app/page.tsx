"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, MotionConfig } from "framer-motion";
import { MessageCircle, FileText, Github } from "lucide-react";

import BootPreloader from "@/components/boot-preloader";
import ChatWidget from "@/components/chat-widget";
import HeartBurst from "@/components/heart-burst";
import HomeSection from "@/components/sections/home-section";
import WorkSection from "@/components/sections/work-section";
import LabSection from "@/components/sections/lab-section";
import AboutSection from "@/components/sections/about-section";
import ContactSection from "@/components/sections/contact-section";
import { NowPlaying } from "@/components/floating-ui";
import { sections, sectionLabels, contact, type Section, type Mood } from "@/lib/content";
import type { Pose } from "@/components/robot/poses";

// WebGL only ever runs in the browser.
const RobotStage = dynamic(() => import("@/components/robot"), { ssr: false });

/**
 * Where the figure stands, in world units. One unit is ~216px at this camera
 * (34 fov, z 6.2).
 *
 * Home pushes it right of centre: the hero copy now occupies the left half
 * where a wordmark used to, and at 0 the figure's head landed across the
 * proof numbers. About pulls it left into its own column — see .about-grid.
 */
const FIGURE_X: Record<Section, number> = {
  /* Centred. It sat right of centre to clear the hero copy that used to
     occupy the left half; with that gone there is nothing to clear. */
  home: 0,
  /* Not shown on Experience or Projects (see FIGURE_ON). */
  work: 0,
  lab: 0,
  /* Measured from the About figure column — see useGutterX. A fixed -1.62
     centred it at 1470px but put it half behind the card at 1200px. */
  about: -1.62,
  /* Measured instead — see useGutterX. */
  contact: 0,
};

/**
 * Where the figure appears at all. Experience and Projects are reading
 * surfaces — a rail and a column of text — and a figure standing behind text
 * is a legibility problem, not depth. Below the single-column breakpoint it is
 * Home only: About and Contact stack into one column there, and the figure
 * would stand behind their panels.
 */
const FIGURE_ON: Record<Section, boolean> = {
  home: true,
  work: false,
  lab: false,
  about: true,
  contact: true,
};

/** Which pose the robot holds on each section. Home runs its own cycle. */
const SECTION_POSE: Record<Section, Pose> = {
  home: "idle",
  work: "work",
  lab: "work",
  about: "idle",
  contact: "bow",
};

/**
 * Below the About/Contact grid breakpoint every section is one column, so
 * there is no left column to push the figure into, and the figure is shown on
 * Home only.
 */
function useSingleColumn() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1100px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return narrow;
}

/**
 * Contact's figure stands in the gutter between its two columns. That gutter
 * is not centred and its offset changes with the width (−38px at 1120, −136px
 * at 1366), so at any fixed x the figure's arm tucked under a panel somewhere.
 * Converted to world units off the camera (fov 34, z 6.2): the vertical fov
 * fixes how many pixels one unit is, from the viewport height.
 */
function useGutterX(selector: string) {
  const [x, setX] = useState(0);
  useEffect(() => {
    const measure = () => {
      const g = document.querySelector(selector)?.getBoundingClientRect();
      if (!g) return;
      const pxPerUnit = window.innerHeight / (2 * 6.2 * Math.tan((17 * Math.PI) / 180));
      setX(((g.left + g.right) / 2 - window.innerWidth / 2) / pxPerUnit);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [selector]);
  return x;
}

export default function Page() {
  const [booting, setBooting] = useState(true);
  const singleColumn = useSingleColumn();
  const [bootExiting, setBootExiting] = useState(false);
  const [section, setSection] = useState<Section>("home");
  const [mood, setMood] = useState<Mood>("idle");
  /* The pause control belongs to the utility cluster, which is currently
     unplaced — see the note where it used to render. `paused` stays because
     the robot still reads it; the setter, and the mute state that nothing
     else read, come back with the controls. */
  const [paused] = useState(false);
  const [returning, setReturning] = useState(false);
  const contactX = useGutterX("#contact .contact-gutter");
  const aboutX = useGutterX("#about .about-figure");
  const figureX = singleColumn
    ? 0
    : section === "contact"
      ? contactX
      : section === "about"
        ? aboutX
        : FIGURE_X[section];
  const figureOn = FIGURE_ON[section] && (!singleColumn || section === "home");

  // Skip the boot sequence on repeat visits within a session.
  useEffect(() => {
    if (sessionStorage.getItem("booted")) setBooting(false);
    if (localStorage.getItem("seen")) setReturning(true);
    localStorage.setItem("seen", "1");
  }, []);

  const finishBoot = useCallback(() => {
    sessionStorage.setItem("booted", "true");
    // The fade-out is a CSS transition and the unmount is on a timer, so the
    // layer always clears — an AnimatePresence exit would stall in a hidden
    // tab, where rAF is suspended, and trap the visitor on the preloader.
    setBootExiting(true);
    setTimeout(() => setBooting(false), 520);
  }, []);

  /* Ambient CSS animation (the grain layer, the ticker, the badge float)
     keeps compositing in a background tab — Chrome throttles it but does not
     stop it. The stylesheet pauses all three off this attribute. */
  useEffect(() => {
    const sync = () => {
      document.body.dataset.away = String(document.visibilityState === "hidden");
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  // The tab title reflects the robot's mood, the way the reference does.
  useEffect(() => {
    document.title =
      mood === "idle"
        ? "SHASH·AI — Shashank Srivastava"
        : `SHASH·AI — Shashank Srivastava · ${mood}`;
  }, [mood]);

  useEffect(() => {
    if (section === "work" || section === "lab") setMood("thinking");
    else if (section === "about") setMood("bashful");
    else if (section === "contact") setMood("listening");
    else setMood("idle");
  }, [section]);

  const handleMood = useCallback((m: Mood) => setMood(m), []);

  /* Every section change launches one tumble. Counting changes rather than
     watching `section` means re-selecting the current tab does nothing, which
     is what you want — the figure should not hop when nothing moved. */
  const [tumbleGen, setTumbleGen] = useState(0);

  /* Every like bumps this; the robot walks down its move list, so rapid likes
     escalate from a kick to the full dive. See robot/dance.ts. */
  const [danceGen, setDanceGen] = useState(0);
  const onLike = useCallback(() => setDanceGen((g) => g + 1), []);

  /* The L key used to live inside the like counter. The counter is gone but
     the shortcut is not — it costs no pixels, and it is the only way to make
     the figure dance. Ignored while a field has focus, or L would be
     unspellable in the chat box. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "l" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (/input|textarea|select/i.test(t.tagName) || t.isContentEditable)) return;
      onLike();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onLike]);
  const firstSection = useRef(true);
  useEffect(() => {
    if (firstSection.current) {
      firstSection.current = false;
      return;
    }
    setTumbleGen((g) => g + 1);
  }, [section]);

  /* ---------------------------------------------------------------------
     One scrolling page. Every section is mounted, stacked in order, and the
     one under the reading line (40% down the viewport) is "current": it
     drives the figure's pose and position, the accent, the mood and the nav.

     Deliberately not scroll-jacked. The page never moves on its own; a
     visitor skimming for a minute keeps the scroll bar, the trackpad's
     momentum and the ability to stop mid-card. No scroll-snap either — see
     the note at the top of globals.css.

     While a nav click is smooth-scrolling, the sections it passes over are
     ignored — otherwise a jump from Home to Contact walked the figure through
     three poses and three tumbles on the way. Any input of the visitor's own
     hands control straight back. */
  const navTarget = useRef<Section | null>(null);

  useEffect(() => {
    let raf = 0;
    let release = 0;
    const measure = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let current: Section = sections[0];
      for (const s of sections) {
        const el = document.getElementById(s);
        if (el && el.getBoundingClientRect().top <= line) current = s;
      }
      // A short last section can never reach the line; the floor counts.
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) {
        current = sections[sections.length - 1];
      }
      if (navTarget.current) {
        if (current !== navTarget.current) return;
        navTarget.current = null;
      }
      setSection(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const takeBack = () => {
      navTarget.current = null;
    };
    // Backstop: a smooth scroll the browser cut short must not freeze the spy.
    const onNav = () => {
      clearTimeout(release);
      release = window.setTimeout(() => {
        navTarget.current = null;
        onScroll();
      }, 1400);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", takeBack, { passive: true });
    window.addEventListener("touchstart", takeBack, { passive: true });
    window.addEventListener("shash:nav", onNav);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(release);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", takeBack);
      window.removeEventListener("touchstart", takeBack);
      window.removeEventListener("shash:nav", onNav);
    };
  }, []);

  /** Nav, hero and deep links all come through here. */
  const goTo = useCallback((s: Section, smooth = true) => {
    const el = document.getElementById(s);
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    navTarget.current = s;
    setSection(s);
    window.dispatchEvent(new Event("shash:nav"));
    el.scrollIntoView({ behavior: smooth && !still ? "smooth" : "auto", block: "start" });
    history.replaceState(null, "", s === "home" ? window.location.pathname : `#${s}`);
  }, []);

  /* A shared link to /#lab should land on Lab — once the boot screen is out
     of the way, so the visitor sees the scroll rather than arriving mid-page
     behind it. */
  useEffect(() => {
    if (booting) return;
    const h = window.location.hash.slice(1) as Section;
    if ((sections as readonly string[]).includes(h)) goTo(h, false);
  }, [booting, goTo]);

  /** Nav chat icon: back to the top, then put the caret in the ask box. The
      dock is fixed, so focusing it never fights the scroll. */
  const jumpToChat = useCallback(() => {
    goTo("home");
    document.querySelector<HTMLInputElement>(".chat-input input")?.focus({ preventScroll: true });
  }, [goTo]);

  // The About page flips between the robot and the human figure. The state
  // lives here because both the 3D stage and the copy need to stay in sync.
  /** Pulled from the contact links so there is one source of truth for it. */
  const githubHref = contact.links.find((l) => l.icon === "github")?.href;

  const [human, setHuman] = useState(false);
  const [morphGen, setMorphGen] = useState(0);

  // Landing on About plays the reveal on its own after a short beat; after
  // that it's on the visitor, via the figure's hit area.
  useEffect(() => {
    if (section !== "about") {
      setHuman(false);
      return;
    }
    const id = setTimeout(() => {
      setHuman(true);
      setMorphGen((g) => g + 1);
    }, 800);
    return () => clearTimeout(id);
  }, [section]);

  /** The identity flip is triggered by clicking the figure, not on a timer. */
  const flip = useCallback(() => {
    setHuman((v) => !v);
    setMorphGen((g) => g + 1);
  }, []);

  return (
    /* The section choreography — blur, desaturate, stagger — is framer-motion,
       which does not read prefers-reduced-motion on its own. `reducedMotion="user"`
       makes it drop transforms and opacity animations for anyone who has asked
       the OS for stillness, which the CSS animations already respected. */
    <MotionConfig reducedMotion="user">
    <div data-section={section}>
      {booting && (
        <div className="boot-layer" data-exiting={bootExiting}>
          <BootPreloader onDone={finishBoot} />
        </div>
      )}

      {/* -------------------- the robot, behind everything -------------------- */}
      {/* Shown on Home, About and Contact (Home only on narrow screens) —
          see FIGURE_ON. Hidden is an opacity fade, never an unmount, so the
          figure does not reload or re-walk in; while it is hidden the render
          loop stops. */}
      <div
        className="robot-layer"
        data-boot={booting}
        data-front={section === "about"}
        data-on={figureOn}
        aria-hidden
      >
        <RobotStage
          pose={SECTION_POSE[section]}
          cycleHome={!booting && section === "home"}
          paused={paused}
          morph={section === "about" && human ? 1 : 0}
          running={figureOn}
          /* At 34° fov and z=6.2 one world unit is 212px, so About's -1.62
             centres the figure in its column, under the heart emitter. */
          offsetX={figureX}
          tumbleGen={tumbleGen}
          danceGen={danceGen}
          walkIn
        />
      </div>

      {/* ------------------------------ chrome ------------------------------ */}
      {/* There is no topbar. The name, the tagline and the like counter held
          104px of stage padding open on every section and bought nothing back:
          the name is in the tab title, the tagline repeats what About says at
          length, and the counter was decoration. The L shortcut it used to
          announce is wired straight to the page instead (see the effect
          above), so the figure still dances and the hearts still fly.

          What is left is the nav, which runs down the right gutter rather than
          across the top. The
          stage is capped at 1240px inside a wider viewport, so there was
          already a ~100px margin the old horizontal pill never used — moving
          into it clears the top of the page entirely and, incidentally, gives
          the labels room to say EXPERIENCE where a pill could only fit WORK.
          Both label lengths are in the DOM so the narrow breakpoint can swap
          to the short form without JavaScript. */}
      <nav className="nav" aria-label="Sections">
        {sections.map((s, i) => (
          <button
            key={s}
            className="nav-item"
            data-active={section === s}
            aria-current={section === s ? "page" : undefined}
            onClick={() => goTo(s)}
          >
            <span className="nav-index" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
            <span className="nav-label">{sectionLabels[s]}</span>
            <span className="nav-label nav-label--short">{s.toUpperCase()}</span>
            {section === s && (
              <motion.span
                layoutId="nav-pill"
                className="nav-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
          </button>
        ))}

        <span className="nav-rule" aria-hidden />

        {/* CV and the repo are what a recruiter reaches for first, and both
            used to be several clicks deep on Contact. */}
        <div className="nav-utils">
          <button
            className="nav-icon"
            onClick={jumpToChat}
            aria-label="Ask the assistant a question"
            title="Ask a question"
          >
            <MessageCircle size={14} />
          </button>
          <a
            className="nav-icon"
            href="/shashank-resume.pdf"
            target="_blank"
            rel="noreferrer"
            aria-label="Open CV as a PDF in a new tab"
            title="CV (PDF)"
          >
            <FileText size={13} />
          </a>
          {githubHref && (
            <a
              className="nav-icon"
              href={githubHref}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub profile"
              title="GitHub"
            >
              <Github size={13} />
            </a>
          )}
        </div>
      </nav>

      {/* ------------------------------ pages ------------------------------ */}
      <main className="stage" id="main">
        {/* Every section, in order, each at least a screen tall. Each one
            animates in the first time it scrolls into view (whileInView in
            the section components), not on mount. */}
        {sections.map((s) => (
          <section key={s} id={s} className="sect" data-sect={s} aria-label={sectionLabels[s]}>
            <div className="stage-inner">
              {/* The decode holds until the preloader is out of the way, or it
                  plays behind it and is over before anyone sees it. */}
              {s === "home" && <HomeSection start={!booting} onExplore={() => goTo("work")} />}
              {s === "work" && <WorkSection />}
              {s === "lab" && <LabSection />}
              {s === "about" && <AboutSection human={human} gen={morphGen} onFlip={flip} />}
              {s === "contact" && <ContactSection onMood={handleMood} />}
            </div>
          </section>
        ))}
      </main>

      {/* --------------------------- floating UI --------------------------- */}
      {/* Love shots leave the FIGURE in a V, not the counter — see heart-burst.
          On About the robot is offset into the left column, so the emitter
          follows it. */}
      <HeartBurst gen={danceGen} offset={Math.round(figureX * 216)} />

      {/* The chat follows the visitor instead of living only on Home — it is
          the persona, and having it disappear the moment you click Work made
          the rest of the site feel like a different product. Its prompts
          change per section (see sectionSuggestions). */}
      <aside className="chat-dock" data-section={section}>
        <ChatWidget onMood={handleMood} returning={returning} section={section} />
      </aside>

      <NowPlaying />

      {/* The utility cluster (quality / mute / pause / feedback / more) used to
          sit at 22,20 — bottom-left, over the first column of every inner
          page. Pulled out until there is a place for it that isn't on top of
          the content. The component and its styles are still here, and the
          state below is still wired, so putting it back is one line. */}
    </div>
    </MotionConfig>
  );
}
