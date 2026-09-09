import { useBrowser } from "./useBrowser";
import { buildNavigateAction } from "./browser-engine";
import type { PopProps } from "../types";
import "./chrome.css";

export function ChromePop({ pop, onAction }: PopProps) {
  const { url, draft, handleDraft, go } = useBrowser(pop.widgetData, pop.previewUrl, pop.body);

  const submit = () => {
    const next = go();
    if (next !== "") onAction(pop.id, buildNavigateAction(next));
  };

  return (
    <div className="shiva-pop__widget shiva-pop__widget--chrome">
      <div className="shiva-pop__chrome-bar">
        <span className="shiva-pop__chrome-traffic" aria-hidden="true">
          <i className="shiva-pop__chrome-dot shiva-pop__chrome-dot--red" />
          <i className="shiva-pop__chrome-dot shiva-pop__chrome-dot--yellow" />
          <i className="shiva-pop__chrome-dot shiva-pop__chrome-dot--green" />
        </span>
        <span className="shiva-pop__chrome-shimmer" aria-hidden="true" />
        <span className="shiva-pop__chrome-tab">{pop.title || "Browser"}</span>
      </div>
      <div className="shiva-pop__chrome-urlbar">
        <input
          className="shiva-pop__chrome-input"
          type="text"
          value={draft}
          placeholder="Search or URL..."
          aria-label="URL bar"
          onChange={(e) => handleDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
        <button className="shiva-pop__chrome-go" type="button" onClick={submit}>
          Go
        </button>
      </div>
      {url !== "" ? (
        <iframe
          className="shiva-pop__chrome-frame"
          src={url}
          title={pop.title || "Browser preview"}
          sandbox="allow-scripts allow-same-origin"
        />
      ) : (
        <div className="shiva-pop__chrome-empty">Enter a URL to preview</div>
      )}
    </div>
  );
}
