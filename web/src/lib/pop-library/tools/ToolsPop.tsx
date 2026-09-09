import type { PopProps } from "../types";
import { useTools } from "./useTools";
import "./tools.css";

export function ToolsPop({ pop, onAction }: PopProps) {
  const { tools, activeCount, total } = useTools(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--tools">
      <div className="shiva-pop__micro-head">
        <span className="shiva-pop__micro-glyph" aria-hidden="true">
          &#9670;
        </span>
        <span className="shiva-pop__micro-label">TOOLS ON</span>
        <span className="shiva-pop__micro-count">{activeCount}/{total}</span>
      </div>
      {tools.length === 0 ? (
        <div className="shiva-pop__tools-empty">
          {pop.body || "No tools"}
        </div>
      ) : (
        <div className="shiva-pop__tools-grid">
          {tools.map((tool) => (
            <button
              key={tool.name}
              type="button"
              className={
                tool.active
                  ? "shiva-pop__tool shiva-pop__tool--active"
                  : "shiva-pop__tool"
              }
              onClick={() => onAction(pop.id, `tool:${tool.name}`)}
              title={tool.description ?? tool.name}
              aria-pressed={tool.active}
            >
              <span className="shiva-pop__tool-name">{tool.name}</span>
              {tool.description ? (
                <span className="shiva-pop__tool-desc">
                  {tool.description}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}
      {pop.bodyRows && pop.bodyRows.length > 0 ? (
        <ul className="shiva-pop__tools-notes">
          {pop.bodyRows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
