import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useMusicPlayer } from "./useMusicPlayer";
import { formatTime } from "./music-engine";
import type { PopProps } from "../types";
import "./music.css";

export function MusicPop({ pop, onAction }: PopProps) {
  const { audioRef, track, trackIndex, tracks, playing, progress, currentTime, toggle, next, prev, seek, handleTimeUpdate, handleEnded } =
    useMusicPlayer(pop);

  const total = track.duration || 0;
  const pct = Math.round(progress * 100);

  const act = (action: string, fn: () => void) => () => {
    fn();
    onAction(pop.id, action);
  };

  return (
    <div className={playing ? "shiva-pop__widget shiva-pop__widget--music shiva-pop__widget--playing" : "shiva-pop__widget shiva-pop__widget--music"}>
      {track.src ? (
        <audio ref={audioRef} src={track.src} onTimeUpdate={handleTimeUpdate} onEnded={handleEnded} preload="metadata" />
      ) : (
        <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onEnded={handleEnded} preload="none" />
      )}
      <span className="shiva-pop__tonearm" aria-hidden="true" />
      <div
        className={playing ? "shiva-pop__vinyl shiva-pop__vinyl--spinning" : "shiva-pop__vinyl"}
        aria-hidden="true"
      >
        <span className="shiva-pop__vinyl-label">{track.title}</span>
      </div>
      <div className="shiva-pop__music-track">
        <div className="shiva-pop__music-title">{track.title}</div>
        <div className="shiva-pop__music-artist">{track.artist}</div>
        <div className="shiva-pop__music-index">
          {trackIndex + 1} / {tracks.length}
        </div>
      </div>
      <div
        className="shiva-pop__music-progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) seek((e.clientX - rect.left) / rect.width);
        }}
      >
        <div className="shiva-pop__music-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="shiva-pop__music-time">
        {formatTime(currentTime)} / {formatTime(total)}
      </div>
      <div className="shiva-pop__music-controls">
        <button type="button" className="shiva-pop__music-prev" aria-label="Previous track" onClick={act("prev", prev)}>
          <SkipBack aria-hidden="true" />
        </button>
        <button type="button" className="shiva-pop__music-play" aria-label={playing ? "Pause" : "Play"} onClick={act("play", toggle)}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button type="button" className="shiva-pop__music-next" aria-label="Next track" onClick={act("next", next)}>
          <SkipForward aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
