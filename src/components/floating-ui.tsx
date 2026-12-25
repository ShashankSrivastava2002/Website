"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Minus,
  MessageSquareOff,
  Grid2x2,
  MoreHorizontal,
} from "lucide-react";
import { playlist, songs } from "@/config/songs";

/* ------------------------------------------------------------------ */
/* music player                                                        */
/* ------------------------------------------------------------------ */

/* The queue comes from src/config/songs.ts. Playback goes through
   YouTube's own embedded player, which is what makes it legal to play
   someone else's music here — and YouTube's terms in return require the
   player to stay visible at 200x200 or more while it plays. This player
   knowingly doesn't hold to that: by the owner's choice, music keeps
   playing with the panel closed and starts from the card's thumbnail. */

/** Minimal slice of the YouTube IFrame API this file uses. */
type YTPlayer = {
  loadPlaylist: (
    q: string[] | { list: string; listType: "playlist"; index?: number },
    index?: number
  ) => void;
  cuePlaylist: (
    q: string[] | { list: string; listType: "playlist"; index?: number },
    index?: number
  ) => void;
  getPlaylist: () => string[] | null;
  playVideo: () => void;
  pauseVideo: () => void;
  nextVideo: () => void;
  previousVideo: () => void;
  setLoop: (loop: boolean) => void;
  getPlaylistIndex: () => number;
  getVideoData: () => { title?: string; author?: string; video_id?: string };
  destroy: () => void;
};

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      width: string;
      height: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: YTPlayer }) => void;
        onStateChange?: (e: { data: number; target: YTPlayer }) => void;
        onError?: (e: { data: number; target: YTPlayer }) => void;
      };
    }
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const YT_PLAYING = 1;
const YT_PAUSED = 2;

/** Pulls the 11-character video id out of any YouTube / YouTube Music link. */
function toVideoId(raw: string): string | null {
  const s = raw.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const url = new URL(s);
    const v = url.searchParams.get("v");
    if (v && /^[\w-]{11}$/.test(v)) return v;
    const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
    if (/^[\w-]{11}$/.test(last)) return last; // youtu.be/ID, /shorts/ID, /embed/ID
  } catch {
    /* not a URL */
  }
  return null;
}

/** Pulls the playlist id out of a YouTube / YouTube Music playlist link. */
function toPlaylistId(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  try {
    const list = new URL(s).searchParams.get("list");
    return list && /^[\w-]+$/.test(list) ? list : null;
  } catch {
    return /^[\w-]+$/.test(s) ? s : null;
  }
}

/* The API script is loaded on the first press of play, not with the page,
   so visitors who never touch the player never talk to YouTube. */
let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube player failed to load"));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}

type Status = "idle" | "loading" | "playing" | "paused" | "error";

const YT_CUED = 5;

export function MusicPlayer() {
  /* A playlist link in the config wins over the song list. */
  const listId = useMemo(() => toPlaylistId(playlist), []);
  const ids = useMemo(
    () => (listId ? [] : songs.map(toVideoId).filter((id): id is string => id !== null)),
    [listId]
  );

  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [index, setIndex] = useState(0);
  const [meta, setMeta] = useState<{ title: string; author: string }>({ title: "", author: "" });
  /* The playlist's contents are only known once YouTube has loaded it. */
  const [count, setCount] = useState(ids.length);
  const [videoId, setVideoId] = useState<string | null>(ids[0] ?? null);
  /* Has anything actually played yet? Until then the card says PRESS PLAY
     even though the loaded-but-not-started player reports itself paused. */
  const [played, setPlayed] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  /* Whether the player should start playing as soon as it is ready: true
     when the thumbnail was pressed, false when it was only warmed up. */
  const wantPlay = useRef(false);
  /* Consecutive songs that refused to play. Reset by any song that does;
     if it reaches the queue length, nothing in the list is embeddable and
     skipping on would spin forever. */
  const failures = useRef(0);

  useEffect(() => {
    if (!started || playerRef.current || !hostRef.current) return;
    let cancelled = false;

    const syncFromPlayer = (p: YTPlayer) => {
      const list = p.getPlaylist() ?? [];
      const i = Math.max(0, p.getPlaylistIndex());
      if (list.length) setCount(list.length);
      setIndex(i);
      const d = p.getVideoData();
      const id = d.video_id || list[i];
      if (id) setVideoId(id);
      if (d.title) {
        /* YouTube Music's auto-made artist channels are named "Artist - Topic". */
        setMeta({ title: d.title, author: (d.author ?? "").replace(/ - Topic$/, "") });
      }
    };

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        /* YouTube replaces its target element with an iframe, so hand it a
           node React never rendered rather than one React will try to
           reconcile later. */
        const target = document.createElement("div");
        hostRef.current.appendChild(target);
        playerRef.current = new YT.Player(target, {
          width: "200",
          height: "200",
          host: "https://www.youtube-nocookie.com",
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
          events: {
            onReady: (e) => {
              readyRef.current = true;
              const p = e.target;
              /* Ready counts as paused, so the Play buttons work even if
                 the browser refuses to autoplay. */
              setStatus((s) => (s === "loading" || s === "idle" ? "paused" : s));
              const play = wantPlay.current;
              if (listId) {
                const q = { list: listId, listType: "playlist" as const, index: 0 };
                if (play) p.loadPlaylist(q);
                else p.cuePlaylist(q);
              } else if (play) p.loadPlaylist(ids, 0);
              else p.cuePlaylist(ids, 0);

              if (play) {
                /* The click that asked for music was spent waiting for
                   YouTube to load, and some browsers (Safari above all)
                   then refuse to start. Open the player so the visitor
                   has a Play button that counts as a fresh click. */
                window.setTimeout(() => {
                  if (wantPlay.current && !cancelled) setOpen(true);
                }, 2500);
              }
            },
            onStateChange: (e) => {
              const p = e.target;
              if (e.data === YT_PLAYING) {
                failures.current = 0;
                wantPlay.current = false;
                p.setLoop(true);
                syncFromPlayer(p);
                setPlayed(true);
                setStatus("playing");
              } else if (e.data === YT_PAUSED) {
                setStatus("paused");
              } else if (e.data === YT_CUED) {
                syncFromPlayer(p);
              }
            },
            onError: (e) => {
              /* 101/150: owner blocks embedding. 100: removed or private.
                 2: bad id. 5: can't play in an HTML5 player. */
              console.warn(
                `[music] skipped ${e.target.getVideoData().video_id ?? "a song"} (YouTube error ${e.data})`
              );
              failures.current += 1;
              const total = e.target.getPlaylist()?.length ?? 0;
              /* No list at all means the playlist itself didn't load:
                 private, deleted, or a wrong id. */
              if (total === 0 || failures.current >= total) {
                wantPlay.current = false;
                setStatus("error");
                return;
              }
              e.target.nextVideo();
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [started, ids, listId]);

  useEffect(
    () => () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    },
    []
  );

  /* While the player is open, a press anywhere else on the page (or Esc)
     closes it. Closing never touches playback: music that was on stays on.
     Presses inside the YouTube video don't reach this document at all. */
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    /* Deferred a frame so the press that opened the player doesn't also
       count as a press outside it. */
    const id = window.requestAnimationFrame(() => {
      document.addEventListener("pointerdown", onDown, true);
      document.addEventListener("keydown", onKey);
    });
    return () => {
      window.cancelAnimationFrame(id);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!listId && ids.length === 0) return null;

  const playing = status === "playing";

  /* Loads YouTube ahead of the click (on hover / focus), so that by the
     time the thumbnail is pressed the player is there to start inside the
     click itself — which is what browsers' autoplay rules want. */
  const warmUp = () => {
    if (started) return;
    setStarted(true);
  };

  const play = () => {
    const p = playerRef.current;
    if (p && readyRef.current) {
      p.playVideo();
      return;
    }
    wantPlay.current = true;
    setStatus("loading");
    warmUp();
  };

  const toggle = () => {
    if (playing) playerRef.current?.pauseVideo();
    else play();
  };

  const openPanel = () => {
    warmUp();
    setOpen(true);
  };

  const title = meta.title || "My playlist";
  const sub =
    meta.author || (count ? `${count} song${count === 1 ? "" : "s"}` : "YouTube Music");
  const label =
    status === "loading"
      ? "LOADING"
      : status === "error"
        ? "CAN'T PLAY"
        : playing
          ? "NOW PLAYING"
          : status === "paused" && played
            ? "PAUSED"
            : "PRESS PLAY";

  return (
    <>
      {/* The card: the thumbnail plays and pauses, the rest of it opens
          the player. */}
      <div
        className="nowplaying"
        data-state={playing ? "playing" : "paused"}
        data-started={played ? "true" : undefined}
        hidden={open}
        onPointerEnter={warmUp}
        onClick={openPanel}
      >
        <button
          type="button"
          className="np-art-btn"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          onFocus={warmUp}
          disabled={status === "error"}
          aria-label={playing ? "Pause music" : "Play music"}
          title={playing ? "Pause" : "Play"}
        >
          {videoId ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              className="np-art"
              src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
              alt=""
            />
          ) : (
            /* Playlist not loaded yet: the old gradient tile stands in. */
            <span className="np-art" />
          )}
          <span className="np-art-icon" aria-hidden>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </span>
        </button>
        <button
          type="button"
          className="np-open"
          onFocus={warmUp}
          aria-label={meta.title ? `Open music player: ${meta.title}` : "Open music player"}
        >
          <span className="np-text">
            <span className="np-label" aria-hidden>
              <i /> <i /> <i /> {label}
            </span>
            <b>{title}</b>
            <em>{sub}</em>
          </span>
        </button>
      </div>

      <section
        ref={panelRef}
        className="np-panel"
        data-open={open ? "true" : "false"}
        data-state={playing ? "playing" : "paused"}
        aria-hidden={!open}
        aria-label="Music player"
      >
        <header className="np-head">
          <span className="np-label">
            <i /> <i /> <i /> {label}
          </span>
          <button
            type="button"
            className="np-btn"
            onClick={() => setOpen(false)}
            tabIndex={open ? 0 : -1}
            aria-label="Close player"
            title="Close"
          >
            <Minus size={14} />
          </button>
        </header>

        <div className="np-video" ref={hostRef} />

        <div className="np-meta">
          <b>{status === "error" ? (listId ? "Playlist can't play here" : "None of these songs can play here") : title}</b>
          <em>
            {status === "error"
              ? listId
                ? "Is it Public or Unlisted?"
                : "Their owners block playback on other sites"
              : count
                ? `${sub} · ${index + 1} / ${count}`
                : sub}
          </em>
        </div>

        <div className="np-controls">
          <button type="button" className="np-btn" tabIndex={open ? 0 : -1} onClick={() => playerRef.current?.previousVideo()} aria-label="Previous song" title="Previous">
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className="np-btn np-btn-main"
            tabIndex={open ? 0 : -1}
            onClick={toggle}
            disabled={status === "loading" || status === "error"}
            aria-label={playing ? "Pause" : "Play"}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" className="np-btn" tabIndex={open ? 0 : -1} onClick={() => playerRef.current?.nextVideo()} aria-label="Next song" title="Next">
            <SkipForward size={15} />
          </button>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* utility cluster                                                     */
/* ------------------------------------------------------------------ */

/* Not rendered anywhere at the moment. It sat bottom-left, on top of the
   first column of every inner page; it is staged here, styled and wired,
   until there is a corner for it. See the note in page.tsx. */
export function UtilityCluster({
  paused,
  setPaused,
  muted,
  setMuted,
}: {
  paused: boolean;
  setPaused: (v: boolean) => void;
  muted: boolean;
  setMuted: (v: boolean) => void;
}) {
  return (
    <div className="utils">
      <button aria-label="Toggle quality" title="Quality">
        <Grid2x2 size={14} />
      </button>
      <button
        onClick={() => setMuted(!muted)}
        aria-label={muted ? "Unmute" : "Mute"}
        title={muted ? "Unmute" : "Mute"}
      >
        {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
      </button>
      <button
        onClick={() => setPaused(!paused)}
        aria-label={paused ? "Resume animations" : "Pause animations"}
        title={paused ? "Resume animations" : "Pause animations"}
      >
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      <button aria-label="Send feedback" title="Feedback">
        <MessageSquareOff size={14} />
      </button>
      <button aria-label="More" title="More">
        <MoreHorizontal size={14} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* featured idea strip                                                 */
/* ------------------------------------------------------------------ */

