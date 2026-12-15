"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One video on the WINSTEEL page: the poster with a large play button, then the custom controls
 * (play/pause, seek, time, mute, fullscreen). Nothing is downloaded until the visitor presses play:
 * the <video> has no src until then (and preload="none"). Only one video plays at a time.
 * Fullscreen uses the Fullscreen API on the player (so the controls stay), and on iPhone, which
 * has no element fullscreen, the video's own webkitEnterFullscreen. If the file cannot be loaded,
 * the card says "Video unavailable" instead of showing a broken player.
 *
 * Keys, with focus anywhere in the player: Space or K play/pause, M mute, F fullscreen,
 * arrow left/right 5 s back/forward (the seek bar's own keys work as usual).
 *
 * When one video starts, every other that has loaded lets go of its file (its src is removed), and
 * keeps its place to carry on from. A paused video otherwise goes on downloading, and Chrome holds
 * a new one back until an older download ends: in testing the fourth video took 10 s to start.
 */
type Props = {
  src: string;
  poster: string;
  label: string;
  duration: string;
  audio: boolean;
  featured?: boolean;
};

// every player on the page, with the function that makes it let go of its file
const all = new Map<HTMLVideoElement, () => void>();

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitDisplayingFullscreen?: boolean };

const fmt = (t: number) => {
  const s = Math.max(0, Math.floor(Number.isFinite(t) ? t : 0));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m % 60).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

export function VideoPlayer({ src, poster, label, duration, audio, featured }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false); // play was pressed once (the src is set)
  const [shown, setShown] = useState(false); // the first frame is on screen (the poster can go)
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef(0);
  const resumeAt = useRef(0); // where to carry on after letting go of the file

  // events from the video element
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const loaded = () => !!v.getAttribute("src");
    all.set(v, () => {
      resumeAt.current = v.ended ? 0 : v.currentTime;
      v.pause();
      v.removeAttribute("src");
      v.load(); // ends the download
      setShown(false); // the poster again, not a black frame
      setWaiting(false);
    });
    const on = (type: string, fn: () => void) => {
      v.addEventListener(type, fn);
      return () => v.removeEventListener(type, fn);
    };
    const offs = [
      on("play", () => {
        all.forEach((release, o) => o !== v && o.getAttribute("src") && release()); // one at a time
        setPlaying(true);
      }),
      on("pause", () => setPlaying(false)),
      on("ended", () => setPlaying(false)),
      on("playing", () => {
        setWaiting(false);
        setShown(true);
      }),
      on("waiting", () => setWaiting(true)),
      on("canplay", () => setWaiting(false)),
      // while it has no file these report 0, which is not where the visitor left it
      on("timeupdate", () => loaded() && setTime(v.currentTime)),
      on("durationchange", () => loaded() && setDur(Number.isFinite(v.duration) ? v.duration : 0)),
      on("loadedmetadata", () => loaded() && setDur(Number.isFinite(v.duration) ? v.duration : 0)),
      on("volumechange", () => setMuted(v.muted)),
      on("error", () => {
        if (v.getAttribute("src")) setFailed(true);
      }),
      on("webkitendfullscreen", () => setFull(false)),
    ];
    return () => {
      offs.forEach((off) => off());
      all.delete(v);
    };
  }, []);

  useEffect(() => {
    const doc = document as FsDoc;
    let was = false;
    const sync = () => {
      const on = (doc.fullscreenElement ?? doc.webkitFullscreenElement) === root.current;
      setFull(on);
      if (was && !on) {
        try {
          screen.orientation?.unlock?.(); // browsers release it on exit too; this is for the rest
        } catch {}
      }
      was = on;
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      window.clearTimeout(idleTimer.current);
    };
  }, []);

  const play = () => {
    const v = video.current;
    if (!v || failed) return;
    if (!v.getAttribute("src")) {
      v.src = src; // the first press: only now does the browser fetch the video
      if (resumeAt.current) v.currentTime = resumeAt.current; // after letting go: the same place
      setStarted(true);
      setWaiting(true);
    }
    v.play().catch((e: DOMException) => {
      setWaiting(false);
      if (e?.name === "NotSupportedError") setFailed(true);
    });
  };
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused || v.ended) play();
    else v.pause();
  };
  const seekBy = (d: number) => {
    const v = video.current;
    if (!v || !started) return;
    const to = (t: number) => Math.min(Math.max(0, t + d), dur || t + d);
    if (v.getAttribute("src")) v.currentTime = to(v.currentTime);
    else setTime((resumeAt.current = to(resumeAt.current)));
  };
  const toggleMute = () => {
    const v = video.current;
    if (v) v.muted = !v.muted;
  };
  const toggleFull = () => {
    const doc = document as FsDoc;
    const el = root.current as FsEl | null;
    const v = video.current as IosVideo | null;
    if (!el || !v) return;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
      else doc.webkitExitFullscreen?.();
      return;
    }
    if (el.requestFullscreen)
      el.requestFullscreen()
        .then(() => {
          // a phone held upright: turn to landscape, as the videos are (Android Chrome allows it
          // only in fullscreen; elsewhere the lock is refused and nothing changes)
          const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          if (matchMedia("(pointer: coarse) and (orientation: portrait)").matches) o?.lock?.("landscape").catch(() => {});
        })
        .catch(() => {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else if (v.webkitEnterFullscreen) {
      // iPhone: only the video itself can go fullscreen, and only once it has a source
      if (!v.getAttribute("src")) play();
      v.webkitEnterFullscreen();
      setFull(true);
    }
  };

  // controls fade while playing and untouched; any movement or focus brings them back
  const wake = () => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), 2500);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (failed || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    const onButton = t.tagName === "BUTTON";
    const onRange = t.tagName === "INPUT";
    const k = e.key.toLowerCase();
    if ((k === " " && !onButton && !onRange) || k === "k") {
      e.preventDefault();
      toggle();
    } else if (k === "m" && audio) {
      e.preventDefault();
      toggleMute();
    } else if (k === "f") {
      e.preventDefault();
      toggleFull();
    } else if ((k === "arrowleft" || k === "arrowright") && !onRange) {
      e.preventDefault();
      seekBy(k === "arrowleft" ? -5 : 5);
    } else return;
    wake();
  };

  const state = failed ? "failed" : !started ? "idle" : playing ? "playing" : "paused";
  const total = dur ? fmt(dur) : duration;
  const progress = dur ? (time / dur) * 100 : 0;

  return (
    <div
      ref={root}
      className={`ws-player${featured ? " ws-player--featured" : ""}`}
      data-state={state}
      data-idle={playing && idle ? "" : undefined}
      data-full={full ? "" : undefined}
      onKeyDown={onKey}
      onPointerMove={wake}
      onFocus={wake}
    >
      <video
        ref={video}
        className="ws-player-video"
        preload="none"
        playsInline
        title={label}
        onClick={started && !failed ? toggle : undefined}
      />
      {!shown && (
        // eslint-disable-next-line @next/next/no-img-element -- a plain poster; the portfolio's image loader is not for this page
        <img className="ws-player-poster" src={poster} alt="" loading="lazy" decoding="async" />
      )}

      {failed ? (
        <p className="ws-player-failed" role="status">
          Video unavailable
        </p>
      ) : !started ? (
        <button type="button" className="ws-player-big" onClick={play} aria-label={`Play video: ${label}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </button>
      ) : (
        <>
          {waiting && <span className="ws-player-spin" aria-hidden="true" />}
          <div className="ws-player-bar" role="group" aria-label={`${label} controls`}>
            <button type="button" className="ws-player-btn" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13l11-6.5z" />}
              </svg>
            </button>
            <input
              className="ws-player-seek"
              type="range"
              min={0}
              max={dur || 0}
              step={0.1}
              value={Math.min(time, dur || 0)}
              onChange={(e) => {
                const v = video.current;
                if (v?.getAttribute("src")) v.currentTime = Number(e.target.value);
                else resumeAt.current = Number(e.target.value);
                setTime(Number(e.target.value));
              }}
              aria-label="Seek"
              aria-valuetext={`${fmt(time)} of ${total}`}
              style={{ "--p": `${progress}%` } as React.CSSProperties}
            />
            <span className="ws-player-time">
              {fmt(time)} / {total}
            </span>
            {audio && (
              <button type="button" className="ws-player-btn" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
                  {muted ? (
                    <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  ) : (
                    <path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  )}
                </svg>
              </button>
            )}
            <button type="button" className="ws-player-btn" onClick={toggleFull} aria-label={full ? "Exit fullscreen" : "Fullscreen"}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {full ? (
                  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                ) : (
                  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                )}
              </svg>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
