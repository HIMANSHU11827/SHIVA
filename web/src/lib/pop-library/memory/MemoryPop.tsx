import { useMemory } from "./useMemory";
import { isEmpty } from "./memory-engine";
import type { PopProps } from "../types";
import "./memory.css";

export function MemoryPop({ pop }: PopProps) {
  const { text, tags } = useMemory(pop.widgetData);
  const empty = isEmpty({ text, tags });
  const body = text || pop.body;
  // Frame already supplies the Remember control — no inline duplicate.
  // Hint only when there is truly nothing to show.
  const showHint = empty && !pop.body;

  return (
    <div className="shiva-pop__widget shiva-pop__widget--memory">
      <div className="shiva-pop__memory-hero">
        <span className="shiva-pop__memory-orb" aria-hidden="true" />
        <span className="shiva-pop__memory-hero-count">{tags.length}</span>
        <span className="shiva-pop__memory-hero-label">PINNED</span>
      </div>
      <div className="shiva-pop__memory-card">
        {body || "Nothing remembered yet."}
      </div>
      {tags.length > 0 ? (
        <ul className="shiva-pop__memory-tags">
          {tags.map((tag) => (
            <li key={tag} className="shiva-pop__memory-tag">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      {showHint ? (
        <div className="shiva-pop__memory-hint">Shiva will pin memories here.</div>
      ) : null}
    </div>
  );
}
