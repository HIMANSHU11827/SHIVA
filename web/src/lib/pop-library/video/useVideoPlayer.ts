import { useCallback, useRef, useState } from "react";
import { clampProgress, progressFromTime } from "./video-engine";
import type { PopProps } from "../types";

type Pop = PopProps["pop"];

export function useVideoPlayer(pop: Pop) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(pop.playing ?? false);
  const [progress, setProgress] = useState(() => {
    const p = pop.progress;
    return typeof p === "number" ? clampProgress(p) : 0;
  });
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const toggle = useCallback(() => {
    const el = videoRef.current;
    if (!el) {
      setPlaying((p) => !p);
      return;
    }
    if (el.paused) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, []);

  const handlePlay = useCallback(() => setPlaying(true), []);
  const handlePause = useCallback(() => setPlaying(false), []);

  const handleTimeUpdate = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    setProgress(progressFromTime(el.currentTime, el.duration));
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    setDuration(Number.isFinite(el.duration) ? el.duration : 0);
  }, []);

  const handleEnded = useCallback(() => {
    setPlaying(false);
    setProgress(0);
    setCurrentTime(0);
  }, []);

  return {
    videoRef,
    playing,
    progress,
    currentTime,
    duration,
    toggle,
    handlePlay,
    handlePause,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleEnded,
  };
}
