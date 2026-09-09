import { useCallback, useEffect, useRef, useState } from "react";
import {
  clampIndex,
  nextTrackIndex,
  prevTrackIndex,
  progressFromAudio,
  readProgress,
  readTracks,
} from "./music-engine";
import type { PopProps } from "../types";

type Pop = PopProps["pop"];

export function useMusicPlayer(pop: Pop) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks] = useState(() => readTracks(pop.widgetData));
  const [trackIndex, setTrackIndex] = useState(() =>
    clampIndex(pop.trackIndex ?? 0, readTracks(pop.widgetData).length),
  );
  const [playing, setPlaying] = useState(pop.playing ?? false);
  const [progress, setProgress] = useState(() => readProgress(pop.widgetData));
  const [currentTime, setCurrentTime] = useState(0);

  const track = tracks[trackIndex] ?? tracks[0]!;

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (playing && track.src) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, track.src, trackIndex]);

  const toggle = useCallback(() => {
    setPlaying((p) => !p);
  }, []);

  const restartTrack = useCallback(() => {
    setProgress(0);
    setCurrentTime(0);
  }, []);

  const next = useCallback(() => {
    setTrackIndex((i) => nextTrackIndex(i, tracks.length));
    restartTrack();
  }, [tracks.length, restartTrack]);

  const prev = useCallback(() => {
    setTrackIndex((i) => prevTrackIndex(i, tracks.length));
    restartTrack();
  }, [tracks.length, restartTrack]);

  const handleTimeUpdate = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    setProgress(progressFromAudio(el.currentTime, el.duration));
  }, []);

  const handleEnded = useCallback(() => {
    next();
  }, [next]);

  const seek = useCallback((ratio: number) => {
    const el = audioRef.current;
    const r = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) {
      setProgress(r);
      return;
    }
    el.currentTime = r * el.duration;
    setProgress(r);
  }, []);

  return { audioRef, tracks, track, trackIndex, playing, progress, currentTime, toggle, next, prev, seek, handleTimeUpdate, handleEnded };
}
