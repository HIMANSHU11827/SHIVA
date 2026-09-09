import { useYoutube } from "./useYoutube";
import { buildYoutubeOpenAction } from "./youtube-engine";
import type { PopProps } from "../types";
import "./youtube.css";

export function YoutubePop({ pop, onAction }: PopProps) {
  const video = useYoutube(pop.widgetData, pop.previewUrl, pop.title);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--youtube">
      <div className="shiva-pop__youtube-stage">
        {video.thumbnail !== "" ? (
          <img className="shiva-pop__youtube-thumb" src={video.thumbnail} alt={video.title} />
        ) : (
          <div className="shiva-pop__youtube-thumb shiva-pop__youtube-thumb--empty">No preview</div>
        )}
        <span className="shiva-pop__youtube-play" aria-hidden="true">
          <i className="shiva-pop__youtube-play-ring" />
          <i className="shiva-pop__youtube-play-triangle" />
        </span>
      </div>
      <div className="shiva-pop__youtube-title">{video.title}</div>
      {video.views !== "" ? <div className="shiva-pop__youtube-views">{video.views}</div> : null}
      <button
        className="shiva-pop__youtube-open"
        type="button"
        disabled={video.watchUrl === ""}
        onClick={() => onAction(pop.id, buildYoutubeOpenAction(video.watchUrl))}
      >
        Open
      </button>
    </div>
  );
}
