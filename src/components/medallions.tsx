"use client";

import { useCallback, useRef } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { Github, Linkedin, Mail, MapPin } from "lucide-react";
import { about, contact } from "@/lib/content";

const ICONS = { github: Github, linkedin: Linkedin, mail: Mail, map: MapPin } as const;

export type Medallion = {
  /** The face. A contact link's icon key makes the seal that link; `map` is
      the location, which is not a link. */
  icon: keyof typeof ICONS;
  label: string;
  tint: string;
  x: number;
  y: number;
  spin: number;
};

/**
 * The About bubbles — GitHub, LinkedIn, email, and where he is — as objects
 * you can pick up.
 *
 * They were five flat text pills, which is the weakest thing on a page whose
 * whole subject is a physical figure. These are seals: a lit face, a dashed
 * inner ring, a resting tilt, and real weight in the shadow.
 *
 * The drag deliberately writes straight to the element's custom properties
 * instead of going through state — a pointermove that re-rendered the list
 * sixty times a second would fight the WebGL figure behind it for frames. The
 * offset lives in a ref so it survives a re-render of the parent (the identity
 * flip re-renders this column).
 */
export default function Medallions({ items }: { items: Medallion[] }) {
  const offsets = useRef<Record<number, { x: number; y: number }>>({});
  const drag = useRef<{ id: number; el: HTMLElement; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const moved = useRef(false);

  const onDown = useCallback((e: ReactPointerEvent<HTMLElement>, i: number) => {
    const el = e.currentTarget;
    const at = offsets.current[i] ?? { x: 0, y: 0 };
    drag.current = { id: i, el, sx: e.clientX - at.x, sy: e.clientY - at.y, ox: e.clientX, oy: e.clientY };
    moved.current = false;
    el.setPointerCapture(e.pointerId);
    el.dataset.held = "true";
  }, []);

  const onMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.ox, e.clientY - d.oy) > 5) moved.current = true;
    const x = e.clientX - d.sx;
    const y = e.clientY - d.sy;
    offsets.current[d.id] = { x, y };
    d.el.style.setProperty("--dx", `${x}px`);
    d.el.style.setProperty("--dy", `${y}px`);
  }, []);

  const onUp = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    d.el.releasePointerCapture(e.pointerId);
    delete d.el.dataset.held;
    drag.current = null;
  }, []);

  return (
    <div className="badges">
      {items.map((m, i) => {
        const Icon = ICONS[m.icon];
        const link = contact.links.find((l) => l.icon === m.icon);
        const external = link?.href.startsWith("http");
        const shared = {
          className: "medallion",
          /* Which side of the figure it sits on; narrow screens pin each
             side to its edge of the stage. */
          "data-side": m.x < 50 ? "left" : "right",
          style: {
            "--i": i,
            "--x": `${m.x}%`,
            "--y": `${m.y}%`,
            "--spin": `${m.spin}deg`,
            "--tint": m.tint,
          } as CSSProperties,
          onPointerDown: (e: ReactPointerEvent<HTMLElement>) => onDown(e, i),
          onPointerMove: onMove,
          onPointerUp: onUp,
          onPointerCancel: onUp,
        };
        const face = (
          <>
            <span className="medallion-value" aria-hidden>
              <Icon size={24} strokeWidth={1.8} />
            </span>
            <span className="medallion-label" aria-hidden>{m.label}</span>
          </>
        );

        if (!link) {
          // The location: something to read and push around, not a link.
          return (
            <div key={m.label} {...shared} role="img" aria-label={`Based in ${about.based}`}>
              {face}
            </div>
          );
        }
        return (
          <a
            key={m.label}
            {...shared}
            href={link.href}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined}
            aria-label={external ? `${link.label} (opens in a new tab)` : `${link.label}: ${link.value}`}
            draggable={false}
            onClick={(e) => {
              // A drag ends in a click; only a press that stayed put follows the link.
              if (moved.current) e.preventDefault();
            }}
          >
            {face}
          </a>
        );
      })}
    </div>
  );
}
