import type { PopProps } from "../types";
import { useScreenMirror } from "./useScreenMirror";
import "./screen.css";

export function ScreenPop({ pop, onAction }: PopProps) {
  const { src, sources, caption, hasImage } = useScreenMirror(pop);
  const extraCount = sources.length > 1 ? sources.length - 1 : 0;

  return (
    <div className="shiva-pop__widget shiva-pop__widget--screen">
      <div className="shiva-pop__widget-header shiva-pop__screen-header">
        <span
          className="shiva-pop__screen-live-dot"
          aria-hidden="true"
        />
        <span className="shiva-pop__screen-title">
          {pop.title || "Screen"}
        </span>
        <span className="shiva-pop__screen-badge">LIVE</span>
      </div>
      <div className="shiva-pop__screen-frame">
        {hasImage && src ? (
          <img
            className="shiva-pop__screen-image"
            src={src}
            alt={caption ?? pop.title ?? "Screen mirror"}
            loading="lazy"
          />
        ) : (
          <div className="shiva-pop__screen-empty">
            {pop.body || "No screen feed"}
          </div>
        )}
        <span className="shiva-pop__screen-scan" aria-hidden="true" />
        <span className="shiva-pop__screen-stand" aria-hidden="true" />
      </div>
      {caption && caption !== pop.title ? (
        <div className="shiva-pop__screen-caption">{caption}</div>
      ) : null}
      {pop.bodyRows && pop.bodyRows.length > 0 ? (
        <ul className="shiva-pop__screen-rows">
          {pop.bodyRows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}
      <div className="shiva-pop__screen-actions">
        {extraCount > 0 ? (
          <span className="shiva-pop__screen-more">
            +{extraCount} more view{extraCount === 1 ? "" : "s"}
          </span>
        ) : null}
        <button type="button" onClick={() => onAction(pop.id, "refresh")}>
          Refresh
        </button>
        <button type="button" onClick={() => onAction(pop.id, "open")}>
          Open
        </button>
      </div>
    </div>
  );
}
