import { useVideoPlayer } from "./useVideoPlayer";
import { formatTime, resolvePoster, resolveVideoSource } from "./video-engine";
import type { PopProps } from "../types";
import "./video.css";

export function VideoPop({ pop, onAction }: PopProps) {
  const {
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
  } = useVideoPlayer(pop);

  const src = resolveVideoSource(pop.widgetData, pop.previewUrl, pop.previewUrl2);
  const poster = resolvePoster(pop.widgetData);
  const pct = Math.round(progress * 100);
  const label = pop.title || "Video";

  const handleToggle = () => {
    toggle();
    onAction(pop.id, "play");
  };

  return (
    <div className={playing ? "shiva-pop__widget shiva-pop__widget--video shiva-pop__widget--playing" : "shiva-pop__widget shiva-pop__widget--video"}>
      <div className="shiva-pop__video-frame">
        {src ? (
          <video
            ref={videoRef}
            className="shiva-pop__video-el"
            src={src}
            poster={poster}
            controls={false}
            preload="metadata"
            playsInline
            onPlay={handlePlay}
            onPause={handlePause}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleEnded}
          />
        ) : (
          <div className="shiva-pop__video-thumb" role="img" aria-label={label}>
            {pop.previewUrl ? (
              <img className="shiva-pop__video-img" src={pop.previewUrl} alt={label} />
            ) : (
              <span className="shiva-pop__video-placeholder">{label}</span>
            )}
          </div>
        )}
        {!playing ? (
          <button
            type="button"
            className="shiva-pop__video-overlay"
            aria-label={`Play ${label}`}
            onClick={handleToggle}
          >
            <span className="shiva-pop__video-overlay-icon" aria-hidden="true">▶</span>
          </button>
        ) : null}
      </div>
      <div className="shiva-pop__video-bar">
        <button type="button" className="shiva-pop__video-play" aria-label={playing ? "Pause" : "Play"} onClick={handleToggle}>
          {playing ? "Pause" : "Play"}
        </button>
        <div className="shiva-pop__video-progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Video progress">
          <div className="shiva-pop__video-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="shiva-pop__video-time">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}
