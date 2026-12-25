"use client";

import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Sparkles, Trophy } from "lucide-react";
import type { CelebrationStyle } from "@/lib/types";

const VIDEO_SRC = "/mission%20passed-1.mp4";
const CONFETTI_DURATION = 3000;
const VIDEO_FALLBACK_MS = 25_000;

/**
 * One-shot "Mission Passed" celebration shown when Today Missions, a Goal,
 * or the Daily Routine hits 100%. No playback controls and never blocks taps.
 */
export function MissionPassed({
  style,
  onDone,
}: {
  style: CelebrationStyle;
  onDone: () => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setLeaving(true);
    window.setTimeout(onDone, 360);
  };

  useEffect(() => {
    timerRef.current = window.setTimeout(
      finish,
      style === "video" ? VIDEO_FALLBACK_MS : CONFETTI_DURATION,
    );

    if (style === "confetti") {
      const colors = ["#2A8A6F", "#FFB45E", "#FFD97D", "#8FD3B7", "#ffffff"];
      const burst = (scale = 1) =>
        confetti({
          particleCount: Math.round(70 * scale),
          spread: 75,
          startVelocity: 34,
          origin: { y: 0.62 },
          colors,
          disableForReducedMotion: true,
        });
      burst(1);
      const t1 = window.setTimeout(() => burst(0.8), 260);
      const t2 = window.setTimeout(() => burst(0.7), 560);
      return () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style]);

  useEffect(() => {
    if (style !== "video") return;
    const video = videoRef.current;
    if (!video) return;
    // Try playing with sound (there was a user gesture when the task was ticked);
    // fall back to muted autoplay if the browser blocks unmuted playback.
    const p = video.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        video.muted = true;
        void video.play().catch(() => finish());
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style]);

  return (
    <div
      data-testid="mission-passed"
      data-style={style}
      role="status"
      aria-live="polite"
      aria-label="Mission Passed"
      className={`mission-overlay pointer-events-none${leaving ? " mission-overlay-out" : ""}`}
    >
      {style === "video" ? (
        <div className="mission-video-wrap">
          <video
            ref={videoRef}
            src={VIDEO_SRC}
            autoPlay
            playsInline
            preload="auto"
            controls={false}
            disablePictureInPicture
            disableRemotePlayback
            controlsList="nodownload nofullscreen noremoteplayback"
            onEnded={finish}
            onError={finish}
            className="mission-video"
          />
        </div>
      ) : null}

      {style === "confetti" ? (
        <div className="mission-badge">
          <span className="mission-badge-icon">
            <Sparkles size={32} />
          </span>
          <div className="mt-3 font-sans text-[1.5rem] font-black tracking-[-0.02em] text-white">
            Mission Passed!
          </div>
          <div className="mt-1 text-[0.85rem] font-bold text-white/80">
            සම්පූර්ණ කළා — ඊළඟ පියවරට යමු ✨
          </div>
        </div>
      ) : null}

      {style === "glow" ? (
        <div className="mission-glow-stage">
          <div className="mission-glow-ring mission-glow-ring-1" />
          <div className="mission-glow-ring mission-glow-ring-2" />
          <div className="mission-glow-ring mission-glow-ring-3" />
          <div className="mission-badge mission-badge-glow">
            <span className="mission-badge-icon">
              <Trophy size={32} />
            </span>
            <div className="mt-3 font-sans text-[1.5rem] font-black tracking-[-0.02em] text-white">
              Mission Passed!
            </div>
            <div className="mt-1 text-[0.85rem] font-bold text-white/80">
              අපූරු වැඩක් — දවස ජයගත්තා 🌿
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
