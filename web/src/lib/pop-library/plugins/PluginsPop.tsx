import type { PopProps } from "../types";
import { usePlugins } from "./usePlugins";
import "./plugins.css";

export function PluginsPop({ pop, onAction }: PopProps) {
  const { plugins, count, activeCount } = usePlugins(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--plugins">
      <div className="shiva-pop__micro-head">
        <span className="shiva-pop__micro-glyph" aria-hidden="true">
          &#9672;
        </span>
        <span className="shiva-pop__micro-label">PLUGINS ON</span>
        <span className="shiva-pop__micro-count">{activeCount}/{count}</span>
      </div>
      {plugins.length === 0 ? (
        <div className="shiva-pop__plugins-empty">No plugins installed</div>
      ) : (
        <div className="shiva-pop__plugins-grid">
          {plugins.map((plugin) => (
            <button
              key={plugin.name}
              type="button"
              className={
                plugin.active
                  ? "shiva-pop__plugins-tile shiva-pop__plugins-tile--active"
                  : "shiva-pop__plugins-tile"
              }
              aria-pressed={plugin.active}
              onClick={() => onAction(pop.id, `plugins:${plugin.name}`)}
            >
              <span
                className="shiva-pop__plugins-tile-dot"
                aria-hidden="true"
              />
              {plugin.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
