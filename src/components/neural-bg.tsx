"use client";

import { useEffect, useRef } from "react";

/**
 * The background: a faint constellation of nodes that drift, link up when
 * close, lean toward the cursor, and pass small pulses along their links.
 *
 * Rebuilt from the site on `main` — see docs/design-reference-neural-bg.md for
 * the reference's numbers and the gaps fixed here (dpr, reduced motion,
 * hidden tabs, teardown, orphaned pulses).
 *
 * Drawn in the current section's `--accent`, read off the canvas's own
 * computed style (the accent is set per `[data-section]`), and eased to the new
 * colour when `section` changes rather than cut.
 */

type Node = { x: number; y: number; vx: number; vy: number; r: number; phase: number; cr: number };
type Pulse = { from: Node; to: Node; t: number };
type RGB = [number, number, number];

const FALLBACK: RGB = [41, 113, 106];

function parseAccent(el: Element): RGB {
  const hex = getComputedStyle(el).getPropertyValue("--accent").trim();
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return FALLBACK;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export default function NeuralBg({ section }: { section: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /* The section change is the only thing that moves the accent, so the loop
     re-reads it through this ref instead of calling getComputedStyle every
     frame. */
  const recolour = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let nodes: Node[] = [];
    let pulses: Pulse[] = [];
    let lastPulse = 0;
    let raf = 0;
    let mouse: { x: number; y: number } | null = null;

    let colour: RGB = parseAccent(canvas);
    let target: RGB = colour;
    recolour.current = () => {
      target = parseAccent(canvas);
      if (still.matches) {
        colour = target;
        drawStatic();
      }
    };

    const rgba = (a: number) =>
      `rgba(${Math.round(colour[0])},${Math.round(colour[1])},${Math.round(colour[2])},${a})`;

    function size() {
      // Phones: a full-screen 2x canvas redrawn every frame is real GPU work
      // for faint lines; 1.5x is still crisp there.
      const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 768 ? 1.5 : 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function build() {
      // ~40% denser than the reference's 1 per 18000px² / max 60: at that
      // density the page still read as empty between the sections' content.
      const count = Math.min(85, Math.floor((w * h) / 12500));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 2 + 1,
        phase: Math.random() * Math.PI * 2,
        cr: 0,
      }));
      nodes.forEach((n) => (n.cr = n.r));
      pulses = [];
    }

    /* Phones draw every other frame (30fps) and step the motion twice as far,
       so the network moves at the same speed for half the work. */
    const lite = window.matchMedia("(max-width: 768px)").matches;
    const speed = lite ? 2 : 1;
    let frame = 0;

    function draw(time: number, animate: boolean) {
      ctx!.clearRect(0, 0, w, h);

      if (animate) {
        // Ease toward the section's accent (~0.5s at 60fps).
        for (let k = 0; k < 3; k++) colour[k] += (target[k] - colour[k]) * 0.08 * speed;
        colour = [...colour] as RGB;

        for (const n of nodes) {
          n.x += n.vx * speed;
          n.y += n.vy * speed;
          if (n.x < 0 || n.x > w) n.vx *= -1;
          if (n.y < 0 || n.y > h) n.vy *= -1;
          n.cr = n.r + Math.sin(time * 0.002 + n.phase) * 0.5;
          if (mouse) {
            const dx = mouse.x - n.x;
            const dy = mouse.y - n.y;
            const d = Math.hypot(dx, dy);
            if (d < 200 && d > 0) {
              n.x += dx * 0.002;
              n.y += dy * 0.002;
            }
          }
        }
      }

      // Links between nodes, and to the cursor.
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.strokeStyle = rgba((1 - d / 130) * 0.2);
            ctx!.lineWidth = 0.6;
            ctx!.stroke();
          }
        }
        if (animate && mouse) {
          const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (d < 160) {
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(mouse.x, mouse.y);
            ctx!.strokeStyle = rgba((1 - d / 160) * 0.3);
            ctx!.lineWidth = 0.7;
            ctx!.stroke();
          }
        }
      }

      // Nodes on top of the lines.
      ctx!.fillStyle = rgba(0.5);
      for (const n of nodes) {
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, Math.max(0.5, n.cr), 0, Math.PI * 2);
        ctx!.fill();
      }

      if (!animate) return;

      // Pulses: a signal crossing a short link.
      if (time - lastPulse > 350 && nodes.length > 1) {
        lastPulse = time;
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        if (from !== to && Math.hypot(from.x - to.x, from.y - to.y) < 140) {
          pulses.push({ from, to, t: 0 });
        }
      }
      pulses = pulses.filter((p) => p.t <= 1);
      for (const p of pulses) {
        p.t += 0.02 * speed;
        const x = p.from.x + (p.to.x - p.from.x) * p.t;
        const y = p.from.y + (p.to.y - p.from.y) * p.t;
        const fade = Math.max(0, 1 - p.t);
        ctx!.beginPath();
        ctx!.arc(x, y, 4, 0, Math.PI * 2);
        ctx!.fillStyle = rgba(0.12 * fade);
        ctx!.fill();
        ctx!.beginPath();
        ctx!.arc(x, y, 2, 0, Math.PI * 2);
        ctx!.fillStyle = rgba(0.7 * fade);
        ctx!.fill();
      }
    }

    const loop = (time: number) => {
      if (!lite || (frame++ & 1) === 0) draw(time, true);
      raf = requestAnimationFrame(loop);
    };

    function drawStatic() {
      draw(0, false);
    }

    function start() {
      cancelAnimationFrame(raf);
      raf = 0;
      if (still.matches) {
        drawStatic();
        return;
      }
      if (!document.hidden) raf = requestAnimationFrame(loop);
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        size();
        build();
        if (still.matches) drawStatic();
      }, 150);
    };
    const onMove = (e: MouseEvent) => {
      mouse = { x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      mouse = null;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    size();
    build();
    start();

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    still.addEventListener("change", start);

    return () => {
      stop();
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      still.removeEventListener("change", start);
      recolour.current = () => {};
    };
  }, []);

  // The accent is set by [data-section] — re-read it once the attribute lands.
  useEffect(() => {
    recolour.current();
  }, [section]);

  return <canvas ref={canvasRef} className="neural-bg" aria-hidden />;
}
