"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Reports which of a column's items the reader is on, as the page scrolls.
 *
 * "On" means the last item whose top has passed the reading line — 45% of the
 * way down the viewport, a little below the page-level section line (40%) so a
 * section and its first item change over in that order rather than at once.
 * Items are found by `selector` inside `root`, in DOM order. The index
 * reported is the item's position in that order, or, when `attr` is given,
 * the number in that attribute — for lists that skip some of their items.
 *
 * Fires only when the index actually changes, so callers can set state from
 * it freely. Passive scroll listener, one rAF per frame at most.
 */
export function useReadingLine(
  root: RefObject<HTMLElement>,
  selector: string,
  onIndex: (i: number) => void,
  attr?: string
) {
  const cb = useRef(onIndex);
  cb.current = onIndex;

  useEffect(() => {
    let raf = 0;
    let last = -1;
    const measure = () => {
      raf = 0;
      const host = root.current;
      if (!host) return;
      const items = host.querySelectorAll<HTMLElement>(selector);
      const line = window.innerHeight * 0.45;
      let at = 0;
      items.forEach((el, i) => {
        if (el.getBoundingClientRect().top <= line) at = attr ? Number(el.getAttribute(attr)) : i;
      });
      if (at !== last) {
        last = at;
        cb.current(at);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [root, selector, attr]);
}
