"use client";

import { useEffect, useRef, useState } from "react";
import type { WinsteelVideo } from "@/content/winsteel";

/**
 * The videos page: one large player (Promo first) and, under it, the other five as thumbnails;
 * pressing one loads it into the player and plays it.
 *
 * The player: the poster with a large play button, then the controls (play/pause, seek, time,
 * mute, fullscreen). Nothing is downloaded until play is pressed (no src before that, and
 * preload="none"). Fullscreen uses the Fullscreen API on the player, so the controls stay (on a
 * phone held upright it turns to landscape where the browser allows), and on iPhone, which has no
 * element fullscreen, the video's own webkitEnterFullscreen. If a file cannot be loaded, the
 * player says "Video unavailable". The video pauses when the visitor moves to another page.
 *
 * Keys, with focus anywhere in the player: Space or K play/pause, M mute, F fullscreen,
 * arrow left/right 5 s back/forward (the seek bar's own keys work as usual).
 */
type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };
type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const fmt = (t: number) => {
  const s = Math.max(0, Math.floor(Number.isFinite(t) ? t : 0));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m % 60).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

export function VideoStage({ videos }: { videos: WinsteelVideo[] }) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [cur, setCur] = useState(0);
  const [started, setStarted] = useState(false); // play was pressed (the src is set)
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
  const v = videos[cur];

  // events from the video element
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const loaded = () => !!el.getAttribute("src");
    const on = (type: string, fn: () => void) => {
      el.addEventListener(type, fn);
      return () => el.removeEventListener(type, fn);
    };
    const offs = [
      on("play", () => setPlaying(true)),
      on("pause", () => setPlaying(false)),
      on("ended", () => setPlaying(false)),
      on("playing", () => {
        setWaiting(false);
        setShown(true);
      }),
      on("waiting", () => setWaiting(true)),
      on("canplay", () => setWaiting(false)),
      on("timeupdate", () => loaded() && setTime(el.currentTime)),
      on("durationchange", () => loaded() && setDur(Number.isFinite(el.duration) ? el.duration : 0)),
      on("loadedmetadata", () => loaded() && setDur(Number.isFinite(el.duration) ? el.duration : 0)),
      on("volumechange", () => setMuted(el.muted)),
      on("error", () => {
        if (loaded()) {
          setFailed(true);
          setWaiting(false);
        }
      }),
      on("webkitendfullscreen", () => setFull(false)),
    ];
    // another page: pause
    const onPage = () => {
      if (root.current?.closest<HTMLElement>("[data-page]")?.dataset.pos !== "current") el.pause();
    };
    window.addEventListener("ws:page", onPage);
    return () => {
      offs.forEach((off) => off());
      window.removeEventListener("ws:page", onPage);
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

  /** sets the file and plays it; called from the press itself, so browsers allow the sound */
  const start = (src: string) => {
    const el = video.current;
    if (!el) return;
    if (el.getAttribute("src") !== src) {
      el.src = src;
      setStarted(true);
      setWaiting(true);
    }
    el.play().catch((e: DOMException) => {
      setWaiting(false);
      if (e?.name === "NotSupportedError") setFailed(true);
    });
  };
  const play = () => {
    if (!failed) start(v.src);
  };
  /** a thumbnail: into the player, and play */
  const pick = (i: number) => {
    const el = video.current;
    if (!el) return;
    el.pause();
    setCur(i);
    setShown(false);
    setFailed(false);
    setTime(0);
    setDur(0);
    start(videos[i].src);
  };
  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused || el.ended) play();
    else el.pause();
  };
  const seekBy = (d: number) => {
    const el = video.current;
    if (!el || !started) return;
    el.currentTime = Math.min(Math.max(0, el.currentTime + d), el.duration || el.currentTime + d);
  };
  const toggleMute = () => {
    const el = video.current;
    if (el) el.muted = !el.muted;
  };
  const toggleFull = () => {
    const doc = document as FsDoc;
    const el = root.current as FsEl | null;
    const vid = video.current as IosVideo | null;
    if (!el || !vid) return;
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
    else if (vid.webkitEnterFullscreen) {
      // iPhone: only the video itself can go fullscreen, and only once it has a source
      if (!vid.getAttribute("src")) play();
      vid.webkitEnterFullscreen();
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
    } else if (k === "m" && v.audio) {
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
  const total = dur ? fmt(dur) : v.duration;
  const progress = dur ? (time / dur) * 100 : 0;

  return (
    <div className="ws-stage" data-reveal>
      <figure className="ws-stage-main">
        <div className="ws-stage-col">
          <div
            ref={root}
            className="ws-player"
            data-state={state}
            data-idle={playing && idle ? "" : undefined}
            data-full={full ? "" : undefined}
            onKeyDown={onKey}
            onPointerMove={wake}
            onFocus={wake}
          >
            <video ref={video} className="ws-player-video" preload="none" playsInline title={v.label} onClick={started && !failed ? toggle : undefined} />
            {!shown && (
              // eslint-disable-next-line @next/next/no-img-element -- a plain poster; the portfolio's image loader is not for this page
              <img key={v.id} className="ws-player-poster" src={v.poster} alt="" decoding="async" />
            )}

            {failed ? (
              <p className="ws-player-failed" role="status">
                Video unavailable
              </p>
            ) : !started ? (
              <button type="button" className="ws-player-big" onClick={play} aria-label={`Play video: ${v.label}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </button>
            ) : (
              <>
                {waiting && <span className="ws-player-spin" aria-hidden="true" />}
                <div className="ws-player-bar" role="group" aria-label={`${v.label} controls`}>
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
                      const el = video.current;
                      if (el?.getAttribute("src")) el.currentTime = Number(e.target.value);
                      setTime(Number(e.target.value));
                    }}
                    aria-label="Seek"
                    aria-valuetext={`${fmt(time)} of ${total}`}
                    style={{ "--p": `${progress}%` } as React.CSSProperties}
                  />
                  <span className="ws-player-time">
                    {fmt(time)} / {total}
                  </span>
                  {v.audio && (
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
                      {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
                    </svg>
                  </button>
                </div>
              </>
            )}
          </div>
          <figcaption className="ws-video-caption">
            <span className="ws-video-label">{v.label}</span>
            <span className="ws-video-dur">{v.duration}</span>
          </figcaption>
        </div>
      </figure>

      <ul className="ws-thumbs" aria-label="More videos">
        {videos.map((t, i) =>
          i === cur ? null : (
            <li key={t.id}>
              <button type="button" className="ws-thumb" onClick={() => pick(i)}>
                <span className="ws-thumb-img">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a plain poster */}
                  <img src={t.poster} alt="" loading="lazy" decoding="async" />
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5z" />
                  </svg>
                </span>
                <span className="ws-thumb-cap">
                  <span className="ws-sr">Play video: </span>
                  <span className="ws-thumb-label">{t.label}</span>
                  <span className="ws-thumb-dur">{t.duration}</span>
                </span>
              </button>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
