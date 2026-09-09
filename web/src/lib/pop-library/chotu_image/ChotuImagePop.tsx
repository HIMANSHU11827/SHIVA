import type { PopProps } from "../types";
import { useChotuImage } from "./useChotuImage";
import "./chotu-image.css";

export function ChotuImagePop({ pop, onAction }: PopProps) {
  const { src, caption, alt, hasImage } = useChotuImage(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--chotu_image">
      <div className="shiva-pop__widget-header shiva-pop__chotu-header">
        <span
          className="shiva-pop__chotu-sun"
          aria-hidden="true"
        />
        <span className="shiva-pop__chotu-title">
          {pop.title || "Chotu Image"}
        </span>
      </div>
      <div className="shiva-pop__chotu-frame">
        {hasImage && src ? (
          <img
            className="shiva-pop__chotu-image shiva-pop__chotu-image--zoom"
            src={src}
            alt={alt}
            loading="lazy"
          />
        ) : (
          <div className="shiva-pop__chotu-empty">
            {pop.body || "No image yet"}
          </div>
        )}
      </div>
      {caption ? (
        <div className="shiva-pop__chotu-caption">{caption}</div>
      ) : null}
      {pop.bodyRows && pop.bodyRows.length > 0 ? (
        <ul className="shiva-pop__chotu-rows">
          {pop.bodyRows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}
      <div className="shiva-pop__chotu-actions">
        <button type="button" onClick={() => onAction(pop.id, "open")}>
          Open
        </button>
        <button type="button" onClick={() => onAction(pop.id, "refresh")}>
          New frame
        </button>
      </div>
    </div>
  );
}
