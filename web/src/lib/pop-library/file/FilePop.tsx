import type { PopProps } from "../types";
import { useFileManager } from "./useFileManager";
import "./file.css";

export function FilePop({ pop, onAction }: PopProps) {
  const { files, total, percentFor } = useFileManager(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--file">
      <div className="shiva-pop__file-hero">
        <span className="shiva-pop__file-tab" aria-hidden="true" />
        <span className="shiva-pop__file-hero-label">FILES</span>
        <span className="shiva-pop__file-hero-total">{total}</span>
      </div>
      {files.length === 0 ? (
        <div className="shiva-pop__file-empty">
          {pop.body || "No files"}
        </div>
      ) : (
        <ul className="shiva-pop__file-list">
          {files.map((file) => (
            <li key={file.name} className="shiva-pop__file-row">
              <button
                type="button"
                className="shiva-pop__file-name"
                onClick={() => onAction(pop.id, `open:${file.name}`)}
                title={`Open ${file.name}`}
              >
                {file.name}
              </button>
              <span className="shiva-pop__file-count">{file.count}</span>
              <span className="shiva-pop__file-bar">
                <span
                  className="shiva-pop__file-bar-fill"
                  style={{ width: `${percentFor(file.count)}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {pop.bodyRows && pop.bodyRows.length > 0 ? (
        <ul className="shiva-pop__file-notes">
          {pop.bodyRows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
