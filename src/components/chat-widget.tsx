"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import {
  persona,
  replies,
  fallbackReply,
  suggestions,
  sectionSuggestions,
  type Mood,
} from "@/lib/content";

type Msg = { from: "bot" | "you"; text: string };

/**
 * Keyword scan — the reply with the most hits wins, earlier replies on a tie.
 *
 * Matched against whole words, not raw substrings. As substrings, the
 * greeting's "hi" fired inside "shipping", "which" and "him", so three of the
 * site's own suggestion chips were answered with "Hey. I'm shash." Keys of
 * three letters or fewer must be the whole word; longer ones match the start
 * of a word, which keeps stems like "orchestr" and "retriev" working. A key
 * with a space is a phrase, matched in the text, and counts double — it is
 * the more specific signal ("open to work" over "work").
 */
function matchReply(input: string) {
  const q = input.toLowerCase();
  const words = q.match(/[a-z0-9]+/g) ?? [];
  const hit = (k: string) =>
    k.includes(" ")
      ? q.includes(k)
        ? 2
        : 0
      : words.some((w) => (k.length <= 3 ? w === k : w.startsWith(k)))
        ? 1
        : 0;
  let best: (typeof replies)[number] | null = null;
  let bestScore = 0;

  for (const r of replies) {
    const score = r.keys.reduce((n, k) => n + hit(k), 0);
    if (score > bestScore) {
      best = r;
      bestScore = score;
    }
  }
  return best ?? { text: fallbackReply, mood: "thinking" as Mood };
}

/** Types `text` out one character at a time. */
function useTypewriter(text: string, speed = 18) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    if (!text) return;
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed]);
  return shown;
}

export default function ChatWidget({
  onMood,
  returning = false,
  section = "home",
}: {
  onMood: (m: Mood) => void;
  returning?: boolean;
  /** which page the visitor is on — the prompts follow it */
  section?: string;
}) {
  const SUGGESTIONS =
    sectionSuggestions[section] ??
    (returning ? suggestions.returning : suggestions.first);
  const opener = returning ? persona.greetingReturning : persona.greeting;
  const [log, setLog] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /* The reply waiting out its "thinking" beat. Asking again inside that
     700ms used to start a second timer, and the second reply overwrote the
     first — one of the two questions silently never got an answer. Now a new
     question lands the queued reply in the log first. */
  const queued = useRef<{ id: number; text: string } | null>(null);
  useEffect(() => () => {
    if (queued.current) clearTimeout(queued.current.id);
  }, []);

  // The greeting types itself out on first paint; after that the typewriter
  // is driven by whatever reply is `pending`.
  const streaming = useTypewriter(pending ?? opener);
  const isStreaming = streaming.length < (pending ?? opener).length;

  useEffect(() => {
    onMood(isStreaming ? "speaking" : "idle");
  }, [isStreaming, onMood]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [log, streaming]);

  function ask(question: string) {
    const q = question.trim();
    if (!q) return;

    // Move whatever is currently streaming — or still queued — into the log first.
    const early = queued.current;
    if (early) clearTimeout(early.id);
    queued.current = null;
    setLog((prev) => [
      ...prev,
      ...(pending ? [{ from: "bot" as const, text: pending }] : []),
      ...(early ? [{ from: "bot" as const, text: early.text }] : []),
      { from: "you" as const, text: q },
    ]);
    setDraft("");
    setPending(null);
    onMood("thinking");

    const { text, mood } = matchReply(q);
    // A beat of "thinking" before it answers, so the mood change is legible.
    const id = window.setTimeout(() => {
      queued.current = null;
      setPending(text);
      onMood(mood);
    }, 700);
    queued.current = { id, text };
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <span className="chat-name">{persona.name.toUpperCase()}</span>
        <span className="chat-status" data-busy={isStreaming}>
          {isStreaming ? "speaking" : "listening"}
        </span>
      </div>

      {/* The visible log types itself out a character at a time, which a live
          region would announce as a stream of fragments. This announces each
          finished reply once instead. */}
      <p className="sr-only" aria-live="polite">
        {pending ?? ""}
      </p>

      <div className="chat-log" ref={scroller}>
        {log.map((m, i) => (
          <div key={i} className={`chat-msg chat-msg--${m.from}`}>
            {m.text}
          </div>
        ))}

        {/* the live, typing message */}
        <div className="chat-msg chat-msg--bot chat-msg--live">
          {streaming}
          <span className="caret" data-on={isStreaming} />
        </div>
      </div>

      <div className="chat-suggestions">
        <AnimatePresence initial={false}>
          {SUGGESTIONS.map((s) => (
            <motion.button
              key={s}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="chip"
              onClick={() => ask(s)}
              onMouseEnter={() => onMood("listening")}
              onMouseLeave={() => onMood(isStreaming ? "speaking" : "idle")}
            >
              <span className="chip-arrow">›</span> {s}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => onMood("listening")}
          onBlur={() => onMood(isStreaming ? "speaking" : "idle")}
          placeholder={`ask ${persona.name} something…`}
          aria-label={`Ask ${persona.name}`}
        />
        <button type="submit" aria-label="Send" disabled={!draft.trim()}>
          <ArrowRight size={15} />
        </button>
      </form>
    </div>
  );
}
