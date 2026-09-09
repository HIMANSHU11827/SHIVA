import { useMemo } from "react";
import { useAudioPlayer } from "./useAudioPlayer";
import { buildWaveform, formatTime, readDuration, resolveAudioSource } from "./audio-engine";
import type { PopProps } from "../types";
import "./audio.css";

export function AudioPop({ pop, onAction }: PopProps) {
  const {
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
  } = useAudioPlayer(pop);

  const src = resolveAudioSource(pop.widgetData, pop.previewUrl);
  const bars = useMemo(() => buildWaveform(pop.id || pop.title || "audio", 32), [pop.id, pop.title]);
  const total = duration > 0 ? duration : readDuration(pop.widgetData);
  const activeBars = Math.round(progress * bars.length);

  const handleToggle = () => {
    toggle();
    onAction(pop.id, "play");
  };

  return (
    <div className={playing ? "shiva-pop__widget shiva-pop__widget--audio shiva-pop__widget--playing" : "shiva-pop__widget shiva-pop__widget--audio"}>
      {src ? (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onPlay={handlePlay}
          onPause={handlePause}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
        />
      ) : (
        <audio
          ref={audioRef}
          preload="none"
          onPlay={handlePlay}
          onPause={handlePause}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
        />
      )}
      <button type="button" className="shiva-pop__audio-play" aria-label={playing ? "Pause" : "Play"} onClick={handleToggle}>
        {playing ? "Pause" : "Play"}
      </button>
      <div
        className={playing ? "shiva-pop__audio-wave shiva-pop__audio-wave--playing" : "shiva-pop__audio-wave"}
        aria-hidden="true"
      >
        {bars.map((h, i) => (
          <span
            key={i}
            className={
              i < activeBars
                ? "shiva-pop__audio-bar shiva-pop__audio-bar--active"
                : "shiva-pop__audio-bar"
            }
            style={{ height: `${Math.round(h * 100)}%` }}
          />
        ))}
      </div>
      <span className="shiva-pop__audio-time">
        {formatTime(currentTime)} / {formatTime(total)}
      </span>
    </div>
  );
}
