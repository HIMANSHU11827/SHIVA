# SHIVA Pop Library — Folder Structure

> **Read this fully before writing any code.** This document defines the folder architecture for the pop library.

---

## 1. Folder Structure

```
web/src/lib/pop-library/
├── index.ts                    ← Main library entry, exports POP_LIBRARY
├── types.ts                    ← Shared TypeScript interfaces
├── utils.ts                    ← Shared utilities
│
├── calculator/                 ← Each pop has its own folder
│   ├── index.ts                ← PopDefinition export
│   ├── CalculatorPop.tsx       ← Main component
│   ├── useCalculator.ts        ← Logic hook
│   ├── calculator-engine.ts    ← Calculation logic
│   └── calculator.css.ts       ← Pop-specific styles (if any)
│
├── music/
│   ├── index.ts
│   ├── MusicPop.tsx
│   ├── useMusicPlayer.ts
│   ├── audio-engine.ts
│   └── ...
│
├── weather/
│   ├── index.ts
│   ├── WeatherPop.tsx
│   ├── useWeather.ts
│   └── ...
│
├── terminal/
│   ├── index.ts
│   ├── TerminalPop.tsx
│   ├── useTerminal.ts
│   └── ...
│
├── mic/
│   ├── index.ts
│   ├── MicPop.tsx
│   ├── useMicRecorder.ts
│   └── ...
│
├── video/
│   ├── index.ts
│   ├── VideoPop.tsx
│   ├── useVideoPlayer.ts
│   └── ...
│
├── browser/
│   ├── index.ts
│   ├── BrowserPop.tsx
│   ├── useBrowser.ts
│   └── ...
│
├── clock/
│   ├── index.ts
│   ├── ClockPop.tsx
│   ├── useClock.ts
│   └── ...
│
├── system/
│   ├── index.ts
│   ├── SystemPop.tsx
│   ├── useSystemStats.ts
│   └── ...
│
├── todo/
│   ├── index.ts
│   ├── TodoPop.tsx
│   ├── useTodo.ts
│   └── ...
│
├── memory/
│   ├── index.ts
│   ├── MemoryPop.tsx
│   ├── useMemory.ts
│   └── ...
│
├── search/
│   ├── index.ts
│   ├── SearchPop.tsx
│   ├── useSearch.ts
│   └── ...
│
├── file/
│   ├── index.ts
│   ├── FilePop.tsx
│   ├── useFileManager.ts
│   └── ...
│
├── image/
│   ├── index.ts
│   ├── ImagePop.tsx
│   ├── useImageViewer.ts
│   └── ...
│
├── screen/
│   ├── index.ts
│   ├── ScreenPop.tsx
│   ├── useScreenMirror.ts
│   └── ...
│
├── youtube/
│   ├── index.ts
│   ├── YoutubePop.tsx
│   ├── useYoutube.ts
│   └── ...
│
├── skills/
│   ├── index.ts
│   ├── SkillsPop.tsx
│   └── ...
│
├── plugins/
│   ├── index.ts
│   ├── PluginsPop.tsx
│   └── ...
│
├── mcp/
│   ├── index.ts
│   ├── McpPop.tsx
│   └── ...
│
├── extensions/
│   ├── index.ts
│   ├── ExtensionsPop.tsx
│   └── ...
│
├── gateway/
│   ├── index.ts
│   ├── GatewayPop.tsx
│   └── ...
│
├── tools/
│   ├── index.ts
│   ├── ToolsPop.tsx
│   └── ...
│
├── audio/
│   ├── index.ts
│   ├── AudioPop.tsx
│   └── ...
│
├── generated/
│   ├── index.ts
│   ├── GeneratedPop.tsx
│   └── ...
│
└── chotu/
    ├── index.ts
    ├── ChotuPop.tsx
    └── ...
```

---

## 2. Each Pop Folder Contains

```
<pop-name>/
├── index.ts                ← Exports PopDefinition + component
├── <PopName>Pop.tsx        ← Main React component
├── use<PopName>.ts         ← Custom hook (logic/state)
├── <pop-name>-engine.ts    ← Core logic (calculation, audio, etc.)
├── <pop-name>.css.ts       ← Pop-specific CSS (if needed)
└── types.ts                ← Pop-specific types (if needed)
```

---

## 3. Main Library Entry (`index.ts`)

```typescript
import { calculator } from "./calculator";
import { music } from "./music";
import { weather } from "./weather";
import { terminal } from "./terminal";
// ... all other pops

export const POP_LIBRARY: Record<string, PopDefinition> = {
  calculator,
  music,
  weather,
  terminal,
  // ... all other pops
};

export const POP_LIBRARY_ORDER = [
  "screen", "tools", "terminal", "skills", "plugins", "mcp", "extensions", "mic",
  "chotu", "image", "generated", "audio", "video", "music", "youtube", "browser",
  "calculator", "weather", "todo", "clock", "file", "memory", "gateway", "search", "system"
];

export function getPopDefinition(kind: string): PopDefinition {
  const k = kind.toLowerCase();
  if (POP_LIBRARY[k]) return POP_LIBRARY[k];
  // Fallback for dynamic/unknown kinds
  return {
    kind: k, label: k.charAt(0).toUpperCase() + k.slice(1), icon: "Zap", number: "",
    defaultSize: "md", pinnable: true, popout: true, defaultLifetime: "temp", autoPin: false, gatherKey: k,
    theme: { bg: "rgba(2,11,21,0.92)", border: "rgba(18,233,244,0.45)", glow: "rgba(18,233,244,0.18)", accent: "#12e9f4", text: "#e3fbff", muted: "#8fb4c3" },
    controls: [{ id: "copy", label: "Copy", kind: "button", action: "copy" }],
  };
}
```

---

## 4. Example: Calculator Pop Folder

### `calculator/index.ts`
```typescript
import type { PopDefinition } from "../types";

export const calculator: PopDefinition = {
  kind: "calculator",
  label: "Calculator",
  icon: "Calculator",
  number: "17",
  defaultSize: "sm",
  pinnable: true,
  popout: false,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "calculator",
  theme: {
    bg: "rgba(2,11,21,0.92)",
    border: "rgba(18,233,244,0.45)",
    glow: "rgba(18,233,244,0.18)",
    accent: "#12e9f4",
    text: "#e3fbff",
    muted: "#8fb4c3",
  },
  controls: [
    { id: "display", label: "0", kind: "display" },
    { id: "keypad", label: "Keypad", kind: "input", action: "keypad" },
  ],
};
```

### `calculator/CalculatorPop.tsx`
```typescript
import { useCalculator } from "./useCalculator";
import type { PopProps } from "../types";

export function CalculatorPop({ pop, onAction }: PopProps) {
  const { display, handleKey } = useCalculator();
  return (
    <div className="shiva-pop__widget shiva-pop__widget--calculator">
      <div className="shiva-pop__calc-display">{display}</div>
      <div className="shiva-pop__calc-keypad">
        {["7","8","9","÷","4","5","6","×","1","2","3","−","0",".","=","+"].map((key) => (
          <button key={key} onClick={() => handleKey(key)}>{key}</button>
        ))}
      </div>
    </div>
  );
}
```

### `calculator/useCalculator.ts`
```typescript
import { useState, useCallback } from "react";
import { calculate } from "./calculator-engine";

export function useCalculator() {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");

  const handleKey = useCallback((key: string) => {
    if (key === "=") {
      setDisplay(calculate(expression));
      setExpression("");
    } else if (["+","−","×","÷"].includes(key)) {
      setExpression(prev => prev + key);
      setDisplay("0");
    } else {
      setDisplay(prev => prev === "0" ? key : prev + key);
      setExpression(prev => prev + key);
    }
  }, [expression]);

  return { display, handleKey };
}
```

### `calculator/calculator-engine.ts`
```typescript
export function calculate(expression: string): string {
  try {
    // Safe evaluation of math expression
    const sanitized = expression
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-");
    const result = Function(`"use strict"; return (${sanitized})`)();
    return String(result);
  } catch {
    return "Error";
  }
}
```

---

## 5. Key Rules

1. **Each pop is self-contained** — all code lives in its folder
2. **No cross-pop imports** — pops don't import from each other
3. **Shared code goes in `pop-library/` root** — types.ts, utils.ts
4. **Each pop exports a `PopDefinition`** — the main library imports it
5. **Component naming: `<PopName>Pop.tsx`** — consistent across all pops
6. **Hook naming: `use<PopName>.ts`** — consistent
7. **Engine/logic: `<pop-name>-engine.ts`** — pure logic, no React
8. **CSS: `<pop-name>.css.ts`** — only if pop-specific styles needed (most styles in index.css)

---

## 6. Adding a New Pop

1. Create folder: `web/src/lib/pop-library/<pop-name>/`
2. Create files: `index.ts`, `<PopName>Pop.tsx`, `use<PopName>.ts`
3. Export `PopDefinition` from `index.ts`
4. Import and add to `POP_LIBRARY` in `pop-library/index.ts`
5. Add to `POP_LIBRARY_ORDER`
6. Done.

---

*Last updated: 2026-09-08*
