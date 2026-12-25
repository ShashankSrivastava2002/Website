/**
 * The figure's size, floor and camera, as plain numbers — no three.js here, so
 * the page can import `fitToBand` without pulling in the 3D bundle.
 *
 * `Figure` scales the model by its own measured bind-pose bounding box, so it
 * arrives at exactly FIGURE_HEIGHT with its soles on FLOOR_Y. FLOOR_Y sits just
 * above the floor shadow plane at -1.45.
 */
export const FIGURE_HEIGHT = 2.5;
export const FLOOR_Y = -1.42;

/** The rig's default size and height (desktop). */
export const RIG_SCALE = 0.72;
export const RIG_Y = -0.5;

/** Must match the Canvas camera in ./index.tsx. */
const CAMERA_Z = 6.2;
const CAMERA_Y = 0.15;
const FOV = 34;

/** A size and height for the rig, in world units. */
export type Fit = { scale: number; y: number };

/**
 * Fit the figure, feet to crown, into a horizontal band of the viewport given
 * in CSS pixels — used on narrow screens, where the figure has to stand in the
 * gap between the page's own panels instead of behind them. Never larger than
 * the desktop size.
 */
export function fitToBand(top: number, bottom: number, viewportH: number): Fit | null {
  if (!(bottom - top > 60) || !viewportH) return null;
  const pxPerUnit = viewportH / (2 * CAMERA_Z * Math.tan(((FOV / 2) * Math.PI) / 180));
  const toWorld = (px: number) => CAMERA_Y + (viewportH / 2 - px) / pxPerUnit;
  const yTop = toWorld(top);
  const yBottom = toWorld(bottom);
  const scale = Math.min(RIG_SCALE, (yTop - yBottom) / FIGURE_HEIGHT);
  // Feet on the band's floor: the rig's local floor is FLOOR_Y.
  return { scale, y: yBottom - FLOOR_Y * scale };
}
