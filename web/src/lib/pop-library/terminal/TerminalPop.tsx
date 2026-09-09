import { useEffect, useRef } from "react";
import { CornerDownLeft, X } from "lucide-react";
import { useTerminal } from "./useTerminal";
import type { PopProps } from "../types";
import "./terminal.css";

export function TerminalPop({ pop, onAction }: PopProps) {
  const { history, input, setInput, submit, clear, recall } = useTerminal(pop);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history]);

  const run = () => {
    const cmd = input.trim();
    if (!cmd) return;
    const wasClear = submit(cmd);
    setInput("");
    onAction(pop.id, wasClear ? "clear" : "run");
  };

  const handleClear = () => {
    clear();
    onAction(pop.id, "clear");
  };

  return (
    <div className="shiva-pop__widget shiva-pop__widget--terminal">
      <div className="shiva-pop__term-scanline" aria-hidden="true" />
      <div ref={scrollRef} className="shiva-pop__term-history" aria-live="polite">
        {history.length === 0 ? (
          <div className="shiva-pop__term-empty">Type &quot;help&quot; to begin.</div>
        ) : (
          history.map((line, i) => (
            <div
              key={i}
              className={
                line.role === "input"
                  ? "shiva-pop__term-line shiva-pop__term-line--input"
                  : "shiva-pop__term-line shiva-pop__term-line--output"
              }
            >
              {line.text}
            </div>
          ))
        )}
      </div>
      <div className="shiva-pop__term-row">
        <span className="shiva-pop__term-prompt" aria-hidden="true">$</span>
        <span className="shiva-pop__term-cursor" aria-hidden="true" />
        <input
          className="shiva-pop__term-input"
          value={input}
          placeholder={pop.title ? `Run in ${pop.title}...` : "Type command..."}
          aria-label="Terminal input"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              run();
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              const cmd = recall(-1);
              if (cmd !== null) setInput(cmd);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              const cmd = recall(1);
              if (cmd !== null) setInput(cmd);
            }
          }}
        />
        <button type="button" className="shiva-pop__term-run" aria-label="Run command" onClick={run}>
          <CornerDownLeft aria-hidden="true" />
        </button>
        <button type="button" className="shiva-pop__term-clear" aria-label="Clear terminal" onClick={handleClear}>
          <X aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
