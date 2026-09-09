import { useGeneratedImage } from "./useGeneratedImage";
import type { PopProps } from "../types";
import "./generated.css";

export function GeneratedPop({ pop }: PopProps) {
  const card = useGeneratedImage(pop.widgetData, pop.previewUrl, pop.title, pop.body);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--generated">
      <span className="shiva-pop__generated-sparkles" aria-hidden="true">
        <i className="shiva-pop__generated-sparkle shiva-pop__generated-sparkle--a">✦</i>
        <i className="shiva-pop__generated-sparkle shiva-pop__generated-sparkle--b">✦</i>
        <i className="shiva-pop__generated-sparkle shiva-pop__generated-sparkle--c">✦</i>
      </span>
      {card.imageUrl !== "" ? (
        <img className="shiva-pop__generated-image" src={card.imageUrl} alt={card.title} />
      ) : (
        <div className="shiva-pop__generated-empty">No image yet</div>
      )}
      <div className="shiva-pop__generated-title">{card.title}</div>
      {card.body !== "" ? <div className="shiva-pop__generated-body">{card.body}</div> : null}
      {typeof pop.progress === "number" ? (
        <div className="shiva-pop__generated-progress">
          <div
            className="shiva-pop__generated-progress-bar"
            style={{ width: `${Math.min(100, Math.max(0, pop.progress))}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
