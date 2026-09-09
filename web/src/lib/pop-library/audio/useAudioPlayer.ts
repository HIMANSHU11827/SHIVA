import { useCallback, useRef, useState } from "react";
import { clamp01 } from "./audio-engine";
import type { PopProps } from "../types";

type Pop = PopProps["pop"];

export function useAudioPlayer(pop: Pop) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(pop.playing ?? false);
  const [progress, setProgress] = useState(() => {
    const p = pop.progress;
    return typeof p === "number" ? clamp01(p) : 0;
  });
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const toggle = useCallback(() => {
    const el = audioRef.current;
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
    const el = audioRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    setCurrentTime(el.currentTime);
    setProgress(clamp01(el.currentTime / el.duration));
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    setDuration(Number.isFinite(el.duration) ? el.duration : 0);
  }, []);

  const handleEnded = useCallback(() => {
    setPlaying(false);
    setProgress(0);
    setCurrentTime(0);
  }, []);

  return {
    audioRef,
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
