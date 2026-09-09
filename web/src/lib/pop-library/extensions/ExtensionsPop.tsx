import type { PopProps } from "../types";
import { useExtensions } from "./useExtensions";
import "./extensions.css";

export function ExtensionsPop({ pop, onAction }: PopProps) {
  const { extensions, count, enabledCount } = useExtensions(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--extensions">
      <div className="shiva-pop__micro-head">
        <span className="shiva-pop__micro-glyph" aria-hidden="true">
          &#9638;
        </span>
        <span className="shiva-pop__micro-label">EXTENSIONS ON</span>
        <span className="shiva-pop__micro-count">{enabledCount}/{count}</span>
      </div>
      {extensions.length === 0 ? (
        <div className="shiva-pop__extensions-empty">
          No extensions installed
        </div>
      ) : (
        <ul className="shiva-pop__extensions-list">
          {extensions.map((extension) => (
            <li key={extension.name} className="shiva-pop__extensions-row">
              <button
                type="button"
                className={
                  extension.enabled
                    ? "shiva-pop__extensions-button shiva-pop__extensions-button--enabled"
                    : "shiva-pop__extensions-button shiva-pop__extensions-button--disabled"
                }
                aria-pressed={extension.enabled}
                onClick={() =>
                  onAction(pop.id, `extensions:${extension.name}`)
                }
              >
                <span
                  className="shiva-pop__extensions-switch"
                  aria-hidden="true"
                />
                {extension.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
