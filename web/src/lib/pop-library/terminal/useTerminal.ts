import { useCallback, useState } from "react";
import { appendCommand, isClearCommand } from "./terminal-engine";
import type { TerminalLine } from "./terminal-engine";
import type { PopProps } from "../types";

type Pop = PopProps["pop"];

function seedFromPop(pop: Pop): TerminalLine[] {
  const lines: TerminalLine[] = [];
  if (pop.body) lines.push({ role: "output", text: pop.body });
  if (pop.bodyRows) {
    for (const row of pop.bodyRows) lines.push({ role: "output", text: row });
  }
  return lines;
}

export function useTerminal(pop: Pop) {
  const [history, setHistory] = useState<TerminalLine[]>(() => seedFromPop(pop));
  const [input, setInput] = useState("");
  const [cmdLog, setCmdLog] = useState<string[]>([]);
  const [navIndex, setNavIndex] = useState<number | null>(null);

  const resetNav = useCallback(() => setNavIndex(null), []);

  const submit = useCallback((raw: string): boolean => {
    const cmd = raw.trim();
    if (!cmd) return false;
    resetNav();
    if (isClearCommand(cmd)) {
      setHistory([]);
      setCmdLog((prev) => [...prev, cmd]);
      return true;
    }
    setHistory((prev) => appendCommand(prev, cmd));
    setCmdLog((prev) => [...prev, cmd]);
    return false;
  }, [resetNav]);

  const clear = useCallback(() => {
    setHistory([]);
    resetNav();
  }, [resetNav]);

  /** Recall an earlier command: dir=-1 older (ArrowUp), dir=+1 newer (ArrowDown). */
  const recall = useCallback((dir: -1 | 1): string | null => {
    if (cmdLog.length === 0) return null;
    const base = navIndex === null ? cmdLog.length : navIndex;
    const candidate = base + dir;
    if (candidate < 0 || candidate > cmdLog.length) return null;
    setNavIndex(candidate);
    return candidate === cmdLog.length ? "" : (cmdLog[candidate] ?? "");
  }, [cmdLog, navIndex]);

  return { history, input, setInput, submit, clear, recall };
}
