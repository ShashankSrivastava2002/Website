"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { EffectComposer, ToneMapping, Noise } from "@react-three/postprocessing";
import { ToneMappingMode, BlendFunction } from "postprocessing";
import { suspend } from "suspend-react";
import * as THREE from "three";

import Figure from "./figure";
import { useCharacters } from "./characters";
import { HOME_CYCLE, MORPH_DURATION, type Pose } from "./poses";
import { applyDissolve, makeDissolveUniforms, setDissolveActive } from "./dissolve";
import { Spring } from "./spring";
import { FIGURE_HEIGHT, FLOOR_Y, RIG_SCALE, RIG_Y, type Fit } from "./fit";

export type { Pose } from "./poses";
export type { Fit } from "./fit";

/** Bundled offline HDRI — no CDN fetch, real reflections on the plating. */
const studio = import("@pmndrs/assets/hdri/studio.exr").then((m) => m.default);

/* ------------------------------------------------------------------ */

/** Cycles home through idle → wave → idle → think on a timer. */
function useHomeCycle(active: boolean): Pose {
  const [i, setI] = useState(0);
  const idx = useRef(0);

  useEffect(() => {
    if (!active) {
      idx.current = 0;
      setI(0);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const cur = HOME_CYCLE[idx.current % HOME_CYCLE.length];
      timer = setTimeout(() => {
        idx.current += 1;
        setI(idx.current);
        step();
      }, cur.hold * 1000);
    };
    step();
    return () => clearTimeout(timer);
  }, [active]);

  return HOME_CYCLE[i % HOME_CYCLE.length].pose;
}

/* ------------------------------------------------------------------ */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

/**
 * How big the figures are, and where the floor is.
 *
 * One height for both. The robot and the human stand different heights in their
 * 1.65 — a 10% difference that, left alone, would make the About morph read as
 * the figure shrinking rather than changing. `Figure` scales each by its own
 * measured bind-pose bounding box, so both arrive at exactly FIGURE_HEIGHT with
 * their soles on FLOOR_Y and the morph becomes an identity swap and nothing
 * else.
 *
 * This replaces HUMAN_FIT, which existed because the two procedural rigs were
 * modelled independently and had to be reconciled after the fact with a scale
 * and an offset measured off their soles and head anchors. Deriving both
 * numbers from each model's own extents removes the reconciliation instead of
 * doing it more carefully — there is nothing left to get 2% wrong.
 *
 * FLOOR_Y sits just above the floor shadow plane at -1.45.
 */
/* Sizes, the floor and the narrow-screen fit live in ./fit — a module with
   no three.js in it, so the page can measure and fit without loading this
   bundle. */

/**
 * The identity swap.
 *
 * Frame-by-frame the reference does three things in sequence, not a crossfade:
 *   1. the robot tumbles through a full forward somersault,
 *   2. its mesh is swallowed by blocky chromatic noise (see dissolve.ts),
 *   3. the human resolves back out of that same noise.
 *
 * So the flip is rigid-body motion on the group, and the dissolve is a shader
 * on the materials — the two are driven from one progress value.
 */
function Morph({
  target,
  robot,
  human,
}: {
  target: number; // 0 = robot, 1 = human
  robot: React.RefObject<THREE.Group>;
  human: React.RefObject<THREE.Group>;
}) {
  const v = useRef(0);
  const patched = useRef(false);
  const uRobot = useRef(makeDissolveUniforms());
  const uHuman = useRef(makeDissolveUniforms());
  const wasDissolving = useRef(false);

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);

    /* One progress value drives the somersault, both dissolve windows and the
       landing, so nothing can drift out of sync.

       It advances at a fixed rate rather than damping toward the target: an
       exponential approach slows as it nears 1, which stretched the tail of the
       dissolve out to nothing and made a re-trigger mid-flight crawl. The
       easing lives in the sub-windows below, which are already shaped. */
    if (v.current !== target) {
      const dir = target > v.current ? 1 : -1;
      v.current = clamp01(v.current + (dir * d) / MORPH_DURATION);
      v.current = dir > 0 ? Math.min(v.current, target) : Math.max(v.current, target);
    }
    const m = v.current;

    // Patch every material in both rigs once they exist.
    if (!patched.current && robot.current && human.current) {
      for (const [g, u] of [
        [robot.current, uRobot.current] as const,
        [human.current, uHuman.current] as const,
      ]) {
        g.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh && mesh.material) applyDissolve(mesh.material as THREE.Material, u);
        });
      }
      patched.current = true;
    }

    uRobot.current.uTime.value = state.clock.elapsedTime;
    uHuman.current.uTime.value = state.clock.elapsedTime;

    // The two windows OVERLAP: the robot is still coming apart while the human
    // is already reassembling, so there is never an empty frame between them.
    const robotProg = smooth(clamp01(m / 0.7));
    const humanProg = 1 - smooth(clamp01((m - 0.3) / 0.7));
    uRobot.current.uProgress.value = robotProg;
    uHuman.current.uProgress.value = humanProg;

    /* Only pay for transparency while something is actually dissolving. At rest
       (m pinned at 0 or 1) both rigs go back to the opaque pass. */
    const dissolving = m > 0.001 && m < 0.999;
    if (dissolving !== wasDissolving.current) {
      wasDissolving.current = dissolving;
      if (robot.current) setDissolveActive(robot.current, dissolving);
      if (human.current) setDissolveActive(human.current, dissolving);
    }

    if (robot.current) {
      robot.current.visible = robotProg < 0.999;
      // Full forward somersault, rising and falling through the tumble.
      const spin = smooth(clamp01(m / 0.6));
      robot.current.rotation.x = -spin * Math.PI * 2;
      robot.current.position.y = Math.sin(spin * Math.PI) * 0.9;
    }

    if (human.current) {
      human.current.visible = humanProg < 0.999;
      const land = smooth(clamp01((m - 0.5) / 0.5));
      human.current.rotation.x = (1 - land) * -0.6;
      human.current.position.y = (1 - land) * 0.5;
    }
  });

  return null;
}

/* ------------------------------------------------------------------ */

/**
 * The section-change tumble.
 *
 * At ~28s in the reference recording the character does not crossfade between
 * section poses — it launches, rotates through the air, and lands in the new
 * one. Ours simply re-posed, which is why section changes felt like a slide
 * deck rather than one continuous character.
 *
 * `gen` bumps on every section change; each bump starts a fresh arc. The whole
 * thing is one normalised 0..1 sweep so the hop, the spin and the landing
 * squash cannot drift apart, and it runs on the rig's OWN group so it composes
 * with the cursor spring and the walk without fighting either.
 */
/**
 * The floor shadow: a soft elliptical pool that follows the figure's feet.
 *
 * This replaced drei's ContactShadows. That renders the scene top-down into a
 * render target and blurs it, and on this transparent canvas the result went
 * through the post-processing chain un-premultiplied: on its own it composited
 * to nothing, and through the composer its low-alpha fringe came out lighter
 * than the page — a jagged white smear trailing off the left boot. A static
 * radial texture has no render target and no fringe to get wrong, and it costs
 * one quad instead of a second scene render every frame.
 *
 * It tracks the x of whichever figure is showing, so it walks in with the robot
 * and follows the dance travel, but sits outside the tumble group so it stays
 * flat on the floor when the figure flips.
 */
function BlobShadow({
  robot,
  human,
}: {
  robot: React.RefObject<THREE.Group>;
  human: React.RefObject<THREE.Group>;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    // alphaMap reads the green channel, so the falloff is drawn in grey.
    g.addColorStop(0, "#fff");
    g.addColorStop(0.5, "#b0b0b0");
    g.addColorStop(0.8, "#404040");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Left in linear space: an alpha ramp decoded as sRGB flattens into a disc.
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(() => {
    const src = human.current?.visible ? human.current : robot.current;
    // The Figure's own root is the first child; its x is the walk/dance travel.
    const x = src?.children[0]?.position.x ?? 0;
    if (mesh.current) mesh.current.position.x = x;
  });

  return (
    <mesh ref={mesh} position={[0, -1.45, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
      <planeGeometry args={[1.8, 0.64]} />
      <meshBasicMaterial
        color="#0e1620"
        alphaMap={texture}
        transparent
        opacity={0.5}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

function Tumble({ gen, target }: { gen: number; target: React.RefObject<THREE.Group> }) {
  const t = useRef(1); // 1 = settled; a new gen starts a fresh arc at 0
  const last = useRef(gen);
  const queued = useRef(false);
  const DURATION = 0.92;

  useFrame((_, dt) => {
    /* A section change arriving MID-FLIP is queued rather than applied.
       Restarting the arc immediately was a hard reset of `t`, and since the
       figure is up to 0.72 above the floor at the top of the hop, that snapped
       it straight back down: measured across a 120-frame sweep with a
       re-trigger at frame 28, position.y jumped 0.6789 in a single frame,
       against a worst step of 0.0409 anywhere in a clean flip. Sixteen times
       the largest legitimate movement, which reads as the model teleporting.

       Queueing keeps every section change's hop — the next one starts the frame
       this one lands — and the handover is exactly continuous, because a
       settled arc and a fresh one both sit at y 0, rotation 0, scale 1. */
    if (gen !== last.current) {
      last.current = gen;
      if (t.current >= 1) t.current = 0;
      else queued.current = true;
    }
    if (!target.current) return;

    if (t.current < 1) {
      t.current = Math.min(1, t.current + Math.min(dt, 0.05) / DURATION);
    }
    if (t.current >= 1 && queued.current) {
      queued.current = false;
      t.current = 0;
    }
    const p = t.current;
    const g = target.current;

    if (p >= 1) {
      g.position.y = 0;
      g.rotation.x = 0;
      g.scale.setScalar(1);
      return;
    }

    // A single hop: up fast, down slower, with the spin front-loaded so the
    // figure is already upright before it lands.
    const arc = Math.sin(p * Math.PI);
    g.position.y = arc * 0.72;
    g.rotation.x = -smooth(clamp01(p / 0.78)) * Math.PI * 2;

    // Landing squash — a short compression on touchdown, which is what stops
    // the arrival reading as the model simply being teleported back to zero.
    const land = clamp01((p - 0.82) / 0.18);
    const squash = Math.sin(land * Math.PI) * 0.09;
    g.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  });

  return null;
}

/* ------------------------------------------------------------------ */

/**
 * Phones: draw at most `fps` times a second. The canvas's own loop is off
 * there ("never") and this drives it, rendering inside the same animation
 * frame it decides on. (Asking for a frame with invalidate() instead let the
 * render slip to the next one and measured at half the intended rate.)
 * useFrame deltas come from the clock, so every animation keeps real-time
 * speed — it is only drawn less often.
 */
function FrameCap({ fps }: { fps: number }) {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const step = 1000 / fps;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < step - 2) return;
      last = t;
      advance(t);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fps, advance]);
  return null;
}

/** Phone-class screen, read once when the stage mounts (the GL context's
 *  antialias and shadow setup can't change after creation anyway). */
function useLite() {
  const [lite] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches
  );
  return lite;
}

function Scene({
  pose,
  paused,
  morph,
  startX,
  offsetX,
  fit,
  tumbleGen,
  danceGen,
  lite,
}: {
  lite: boolean;
  pose: Pose;
  paused: boolean;
  morph: number;
  startX: number;
  offsetX: number;
  fit: Fit | null;
  tumbleGen: number;
  danceGen: number;
}) {
  const chars = useCharacters();
  const robotRef = useRef<THREE.Group>(null);
  const humanRef = useRef<THREE.Group>(null);
  /* Its own group: Morph already owns robotRef's rotation and position for the
     somersault, so the tumble needs a separate transform or the two overwrite
     each other every frame. Nesting composes them instead. */
  const tumbleRef = useRef<THREE.Group>(null);

  /* The About page moves the figure into the left column. Applying `offsetX`
     to the group directly teleported the whole rig 2.15 units in a single
     frame on every section change — a hard cut in the middle of an otherwise
     animated page. It walks there instead. */
  const rigRef = useRef<THREE.Group>(null);
  const slide = useRef(new Spring(offsetX, 22, 0.72));
  /* Size and height ride springs too, so moving between sections whose free
     band differs (Home's gap above the chat, About's stage) glides. */
  const size = useRef(new Spring(fit?.scale ?? RIG_SCALE, 22, 0.9));
  const lift = useRef(new Spring(fit?.y ?? RIG_Y, 22, 0.9));
  useFrame((_, dt) => {
    if (rigRef.current) {
      const d = Math.min(dt, 0.05);
      rigRef.current.position.x = slide.current.step(offsetX, d);
      rigRef.current.position.y = lift.current.step(fit?.y ?? RIG_Y, d);
      rigRef.current.scale.setScalar(size.current.step(fit?.scale ?? RIG_SCALE, d));
    }
  });

  return (
    <>
      {/* Cut hard, from 0.62. Ambient is flat fill — it lights every surface
          equally and is the enemy of anything trying to read as metal. It was
          only that high to stop the old tone curve clipping the chrome; AgX
          rolls those highlights off on its own, so the fill can come out and
          the HDRI can do the work it is there for. The reference runs 0.02;
          0.16 is as far as ours goes without the unlit side of the figure
          going to solid black against a light page. */}
      <ambientLight intensity={0.16} />
      {/* Front-key so the gloss and chrome catch a highlight rather than only
          mirroring the environment.

          Pulled back from 1.5: combined with the HDRI it drove the chrome ball
          joints past white, so the shoulders and hips clipped into flat puffs
          with no form in them. A little more ambient and a little less key
          keeps the same contrast without losing the highlight roll-off, which
          is the part that makes chrome read as metal rather than as paint. */}
      <directionalLight position={[2, 4, 6]} intensity={1.25} castShadow={!lite} />
      <directionalLight position={[-5, 2, -3]} intensity={0.55} color="#a8d8ff" />
      <pointLight position={[-2.4, 1.2, 3]} intensity={0.45} color="#ffffff" />
      <pointLight position={[2.6, -0.6, 2.4]} intensity={0.32} color="#cfe6ff" />

      {/* With the fill lights pulled back this is now the main source, which
          is the point — reflections off a real environment are what separate
          chrome from grey paint. */}
      <Environment files={suspend(studio) as string} environmentIntensity={1.25} />

      {/* Raised from -0.62: the bottom ticker now occupies the last ~30px of
          the viewport and the boots were crowding it. */}
      <group ref={rigRef} scale={fit?.scale ?? RIG_SCALE} position={[offsetX, fit?.y ?? RIG_Y, 0]}>
        <group ref={tumbleRef}>
          <group ref={robotRef}>
            <Figure
              character={chars.robot}
              pose={pose}
              paused={paused}
              startX={startX}
              danceGen={danceGen}
              height={FIGURE_HEIGHT}
              floorY={FLOOR_Y}
            />
          </group>
          {/* No fit constants any more: both figures are scaled by their own
              measured bind-pose extents to the SAME height with their soles on
              the SAME floor, so the two land on each other by construction.
              HUMAN_FIT existed because the old pair were modelled independently
              and had to be reconciled after the fact. */}
          <group ref={humanRef} visible={false}>
            <Figure
              character={chars.human}
              pose={pose}
              paused={paused}
              height={FIGURE_HEIGHT}
              floorY={FLOOR_Y}
            />
          </group>
        </group>

        <Morph target={morph} robot={robotRef} human={humanRef} />
        <Tumble gen={tumbleGen} target={tumbleRef} />

        <BlobShadow robot={robotRef} human={humanRef} />
      </group>

      {/* No bloom pass.

         It was here to make the visor and chest read as emissive, but on a
         LIGHT page it could not be made to behave. Bloom is additive: over
         #e9edf4 its falloff saturates straight to white, so anything it
         touched grew a pale halo. The threshold was supposed to limit it to
         genuinely emissive surfaces, and it cannot — measured on this scene,
         the chrome shell under the studio HDRI is BRIGHTER in the linear
         buffer than the emissive materials are, so every threshold either
         haloed the whole body or killed the visor. There is no value between
         them. The emissives are simply set bright enough to read as lit
         instead, and the figure keeps a clean silhouette.

         Tone mapping and grain stay. AgX rather than the default ACES: ACES
         pushes bright saturated pixels toward white and skews warm, so the
         chrome highlights clipped flat and lost the roll-off that reads as
         metal. AgX holds hue through the shoulder. The grain runs last so it
         lands in display space rather than being crushed by the curve. */}
      {/* Phones skip the composer: its two full-screen passes cost more than
          the whole figure. The renderer applies the same AgX curve instead
          (see the Canvas gl), so colours match; only the grain is lost. */}
      {!lite && (
        <EffectComposer multisampling={0}>
          <ToneMapping mode={ToneMappingMode.AGX} />
          <Noise premultiply blendFunction={BlendFunction.OVERLAY} opacity={0.1} />
        </EffectComposer>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */

export default function RobotStage({
  pose = "idle",
  paused = false,
  cycleHome = false,
  /** 0 = robot, 1 = human. Drives the About-page morph. */
  morph = 0,
  /** false stops the render loop while the layer is hidden */
  running = true,
  /** size and height override for narrow screens — see fitToBand */
  fit = null,
  /** device-pixel-ratio cap; phones pass a lower one */
  maxDpr = 1.6,
  /** plays the walk-in from off-screen once, on first mount */
  walkIn = false,
  /** shifts the whole rig sideways (About puts it in the left column) */
  offsetX = 0,
  /** bump to launch a section-change tumble */
  tumbleGen = 0,
  /** bump on every like — fires the next dance move */
  danceGen = 0,
}: {
  pose?: Pose;
  paused?: boolean;
  cycleHome?: boolean;
  morph?: number;
  running?: boolean;
  fit?: Fit | null;
  maxDpr?: number;
  walkIn?: boolean;
  offsetX?: number;
  tumbleGen?: number;
  danceGen?: number;
}) {
  const cycled = useHomeCycle(cycleHome && !paused);
  const [arrived, setArrived] = useState(!walkIn);

  // Walk in from stage-left, then hand over to the normal pose logic.
  useEffect(() => {
    if (!walkIn) return;
    const id = setTimeout(() => setArrived(true), 2600);
    return () => clearTimeout(id);
  }, [walkIn]);

  const active: Pose = !arrived ? "walk" : cycleHome ? cycled : pose;
  /* Phones get a lighter render: 1x resolution, no antialias, no shadow
     map, no post-processing, 30fps. The figure is small there and the
     difference is hard to see; the frame time is not. */
  const lite = useLite();

  return (
    <Canvas
      className="robot-canvas"
      /* Capped below 2. At dpr 2 this is a 4.6-megapixel target carrying MSAA,
         a shadow pass and a bloom chain; 1.6 cuts that by ~36% and the figure
         is a glossy black silhouette on a flat field, where the difference is
         very hard to see. Retina still gets sub-pixel detail. */
      dpr={lite ? 1 : [1, maxDpr]}
      /* Experience and Projects hide the layer; while hidden nothing is
         drawn, so the GPU sits idle instead of rendering an invisible figure. */
      frameloop={running && !lite ? "always" : "never"}
      shadows={!lite}
      camera={{ position: [0, 0.15, 6.2], fov: 34 }}
      /* The composer owns tone mapping now — leaving the renderer's own
         curve on as well would apply it twice. */
      gl={{
        antialias: !lite,
        alpha: true,
        toneMapping: lite ? THREE.AgXToneMapping : THREE.NoToneMapping,
      }}
    >
      <Suspense fallback={null}>
        <Scene
          pose={active}
          paused={paused}
          morph={morph}
          startX={walkIn ? -2.6 : 0}
          offsetX={offsetX}
          fit={fit}
          tumbleGen={tumbleGen}
          danceGen={danceGen}
          lite={lite}
        />
      </Suspense>
      {lite && running && <FrameCap fps={30} />}
    </Canvas>
  );
}
