# SHIVA Pop System — Complete Context for AI Agents

> **Read this fully before writing any code.** This document defines the entire popup (HUD Pop) architecture, design principles, current state, and what needs to be built/fixed.

---

## 1. What Are Pops?

Pops are **real, interactive, floating mini-apps** that appear on the SHIVA HUD screen. They are NOT static notification cards. Each pop is a fully functional, real-time window into what Shiva is doing or what the user needs.

### Core Principles (MUST FOLLOW)

| Principle | Meaning |
|-----------|---------|
| **Real Software** | Music player actually plays music. Terminal actually runs commands. Calculator actually calculates. Not pictures — the real thing. |
| **Common Sense Controls** | Each pop has the controls you'd expect. Music → play/pause/next/prev. Video → play/pause/seek. Terminal → input field. Nothing extra, nothing missing. |
| **Live Mirror** | When Shiva opens YouTube, you see YouTube playing in the pop. When Shiva browses the web, you see the page. Real-time window into what's happening. |
| **Anything Can Be a Pop** | Music, video, browser, terminal, mic, calculator, weather, files, memory, system, code editor, whiteboard, map, calendar, notes, AI agent — literally anything. |
| **Any Shape, Any Size** | Shape follows function. Clock = round. Video = widescreen 16:9. Terminal = tall rectangle. Vinyl = circle. Gauge = semicircle. Blob = organic. |
| **Instrument, Not Card** | A pop is an instrument, never a notification card. No full border box + header strip + title + body pattern. Each pop picks one of 5 silhouettes: **dial** (circle, big number, ring fill — time, weather, mic), **bar-panel** (label-left/value-right rows with thin bars + corner brackets — system, gateway, files), **viewfinder** (thin frame, corner ticks, caption strip — screen, image, video), **strip** (one horizontal bar, inline controls — music, search, terminal), **dock-circle** (single glowing icon ring — skills, plugins, tools, library entries). The boundary is drawn by rings, corners, or lines — never a plain rectangle. |
| **Big Number First** | Every data pop leads with ONE huge glowing value (5x the label size): `11:33`, `3°`, `63%`. Tiny uppercase label second. Text that describes data ("working through…") is forbidden — draw the data instead. |
| **One Accent With Meaning** | Cyan is the base. Orange = power/energy. Red = alert/critical. Purple = memory/AI-generated. Never decorate — color always means something. |
| **Data-Driven** | Pops are defined in a library config (data), NOT hardcoded in components. Adding a pop = adding a config entry, NOT writing new component code. |
| **Three Lifetimes** | `temp` (auto-dismiss), `timer` (countdown, auto-dismiss at 0), `permanent` (stays until unpinned). User doesn't choose — pop behaves based on what it is. |
| **Shiva Decides** | Shiva auto-pins important pops. User can override. |
| **Interactive** | Click, type, control directly inside any pop. |
| **Pop Out** | Any pop can be maximized to full screen. |
| **Shareable** | Export/import pop configs as JSON. Download from others, create your own. |
| **Unique Identity** | Every pop has its own theme, design, script, data, personality. No two pops look the same. |
| **Real-Time Data** | Weather shows actual weather. Time shows real time. System shows real CPU/RAM. All data updates live. |

---

## 2. Architecture

### File Structure

```
web/src/
├── lib/
│   ├── pop-library.ts      ← SINGLE SOURCE OF TRUTH: all pop definitions as data
│   ├── hud-pops.ts          ← types, helpers, template store (UI-agnostic)
│   ├── pop-gather.ts        ← live data fetchers per pop kind
│   └── pop-library.test.ts  ← tests for the library
├── components/
│   ├── HudPops.tsx          ← generic dynamic renderer (reads from library)
│   └── SlashPopover.tsx     ← slash-command autocomplete (separate system)
├── pages/
│   └── ShivaHudPage.tsx     ← main HUD page, wires everything
└── index.css                ← all styles (themes, shapes, animations)
```

### Data Flow

```
pop-library.ts (config/data)
        ↓
HudPops.tsx (generic renderer reads library, renders dynamically)
        ↓
pop-gather.ts (fetches live data for each pop based on library definition)
        ↓
ShivaHudPage.tsx (wires interactivity, pop-out, pin/unpin, share, library panel)
```

### The Pop Library (`pop-library.ts`)

This is the heart of the system. It defines every pop as a data object:

```typescript
export interface PopDefinition {
  kind: string;           // unique identifier
  label: string;          // display name
  icon: string;           // icon name
  number: string;         // HUD number (1-25+)
  defaultSize: "sm" | "md" | "lg" | "max";
  theme: PopTheme;        // colors, borders, glow
  controls: PopControl[]; // buttons, inputs, displays, toggles, sliders
  pinnable: boolean;      // can user pin this?
  popout: boolean;        // can this go fullscreen?
  defaultLifetime: "temp" | "timer" | "permanent";
  defaultTtlMs?: number;  // for timer pops
  autoPin: boolean;       // does Shiva auto-pin this?
  gatherKey: string;      // maps to pop-gather.ts data fetcher
}

export const POP_LIBRARY: Record<string, PopDefinition> = {
  music: {
    kind: "music", label: "Music Player", icon: "Music", number: "14",
    defaultSize: "md", pinnable: true, popout: true,
    defaultLifetime: "permanent", autoPin: true, gatherKey: "music",
    theme: { bg: "...", border: "...", glow: "...", accent: "#12e9f4", text: "#e3fbff", muted: "#8fb4c3" },
    controls: [
      { id: "prev", label: "Prev", kind: "button", action: "prev" },
      { id: "play", label: "Play", kind: "toggle", tone: "primary", action: "play" },
      { id: "next", label: "Next", kind: "button", action: "next" },
    ],
  },
  // ... all other pops defined here
};
```

**To add a new pop: add one entry to `POP_LIBRARY`. No component changes needed.**

---

## 3. Current State

### What Exists (updated 2026-09-09)

- `pop-library/` — 27 pops, each its own folder (`index.ts` PopDefinition + `<Name>Pop.tsx` + `use<Name>.ts` + `<name>-engine.ts` + `<name>.css`), registered in `POP_LIBRARY`, `POP_LIBRARY_ORDER`, and the component registry in `components.ts`. See `SHIVA-POP-LIBRARY-FOLDER-STRUCTURE.md`.
- `HudPops.tsx` — generic data-driven renderer (reads definitions + registry, per-pop drag, no per-pop logic).
- `pop-gather.ts` — live data fetchers per `gatherKey` (weather via open-meteo, system via API, memory via API, …).
- `ShivaHudPage.tsx` — wires interactivity (media/terminal/calc/mic controls), pop-out, pin/unpin + auto-pin, share export/import, library panel, smart positioning, drag for core + conversation.
- `index.css` — theme/shape/animation system via CSS custom properties (`--pop-*`).

### Current Gap: Instrument Feel

The system works; the faces lag. Most pops still render as generic cards (header strip + title + body text). Per the Instrument principle above, each pop needs its own silhouette + one big live number. Reference faces: `generated` (own purple theme), `time` (dial), `weather` (arc dial), `system` (bar panel). New pops must ship with an instrument face, not a card.

### Problems to Fix

1. **HudPops.tsx is hardcoded** — has a massive `WidgetBody` function with per-pop `if (k === "music")` blocks. Must become a generic renderer that reads from `pop-library.ts`.
2. **All inline styles** — HudPops.tsx has `style={{}}` everywhere. Must extract to CSS classes.
3. **No real interactivity** — buttons don't actually do anything. Music doesn't play. Terminal doesn't accept input. Calculator doesn't calculate.
4. **No shape variety** — all pops are the same rectangle. Need circles, widescreen, pills, blobs, etc.
5. **No theme system** — all pops use the same navy/cyan. Need per-pop themes (water, fire, nature, space, etc.).
6. **pop-gather.ts has placeholder data** — weather is hardcoded "31°F Snow", time is static, system stats are fake. Need real live data.
7. **No pop-out feature** — pops can't be maximized to full screen.
8. **No pin/unpin UI** — no way for users to pin pops.
9. **No share feature** — can't export/import pop configs.
10. **No pop library panel** — no UI to browse and spawn pops from the library.
11. **Duplicate files** — `SlashPopover.tsx.new` is identical to `SlashPopover.tsx`.
12. **No timer system** — timer pops don't actually count down and auto-dismiss.
13. **No auto-pin logic** — Shiva doesn't auto-pin important pops.

---

## 4. What Needs to Be Built

### Phase 1: Data-Driven Renderer
- Rewrite `HudPops.tsx` to be a **generic renderer** that reads from `pop-library.ts`
- Remove ALL per-pop `if (k === "...")` blocks
- Extract ALL inline styles to CSS classes in `index.css`
- The renderer should handle: shape, theme, controls, data display — all from the library config

### Phase 2: Real Interactivity
- Music player: HTML5 Audio API, play/pause/next/prev, volume, progress
- Terminal: real input field, command history, output display
- Calculator: real calculation engine
- Mic: Web Audio API, real waveform visualization
- Video: HTML5 Video API or iframe embed
- Browser: iframe with navigation
- Search: real search input with results
- Todo: add/remove/check items
- Weather: real API (wttr.in or open-meteo)
- Time: real clock with seconds
- System: real CPU/RAM (from API or performance metrics)

### Phase 3: Shapes & Themes
- Add CSS classes for: circle, rounded-square, rectangle, widescreen, tall, pill, blob, monitor, folder
- Add theme classes: water (blue ripples), fire (orange flames), nature (green), space (stars), neon (glow), glass (glassmorphism)
- Each pop in `pop-library.ts` references a theme and shape by name
- Renderer applies the corresponding CSS classes

### Phase 4: Features
- Pop-out: maximize any pop to full screen
- Pin/unpin: user can pin pops, pinned pops stay
- Auto-pin: Shiva auto-pins based on `autoPin` flag in library
- Timer: countdown display, auto-dismiss at zero
- Share: export pop config as JSON, import from JSON
- Library panel: browse all pops in library, spawn any pop
- Smart positioning: pops don't overlap

### Phase 5: Cleanup
- Delete `SlashPopover.tsx.new`
- Update `hud-pops.ts` to remove old hardcoded `defaultActionsForKind`
- Update `pop-gather.ts` with real live data sources
- Update `ShivaHudPage.tsx` to wire new features
- Add tests

---

## 5. Design Constraints

- **React + TypeScript + Vite** — match existing stack
- **No new dependencies** unless absolutely necessary (use Web APIs: Audio, Canvas, etc.)
- **CSS in `index.css`** — no CSS modules, no styled-components, no Tailwind for pop styles
- **Data-driven** — everything configurable via `pop-library.ts`
- **Generic renderer** — HudPops.tsx should be < 300 lines, no per-pop code
- **Real-time** — all data updates live (intervals, SSE, or WebSockets)
- **Accessible** — keyboard navigation, ARIA labels, screen reader support
- **Responsive** — works on different screen sizes
- **Themeable** — CSS custom properties for colors, easy to create new themes

---

## 6. Pop Kinds (Current 25)

| # | Kind | Expected Controls | Expected Shape | Expected Theme |
|---|------|-------------------|----------------|----------------|
| 1 | screen | none | monitor | dark |
| 2 | tools | none | grid | cyan |
| 3 | terminal | input, run, clear | tall rectangle | green-on-black |
| 4 | skills | none | list | cyan |
| 5 | plugins | none | grid | cyan |
| 6 | mcp | none | list | cyan |
| 7 | extensions | none | list | cyan |
| 8 | mic | record, toggle | circle/waveform | red |
| 9 | chotu_image | none | square | cyan |
| 10 | image | none | widescreen | cyan |
| 11 | generated | none | square | cyan |
| 12 | audio | play toggle | pill | cyan |
| 13 | video | play toggle | widescreen 16:9 | dark |
| 14 | music | prev, play, next | circle/vinyl | cyan |
| 15 | youtube | open | widescreen 16:9 | red |
| 16 | chrome | input, go | rectangle | cyan |
| 17 | calculator | keypad | square | cyan |
| 18 | weather | refresh | landscape | sky blue |
| 19 | todo | input, add | list | cyan |
| 20 | time | none | circle/clock | cyan |
| 21 | file | none | folder | cyan |
| 22 | memory | confirm | blob | purple |
| 23 | gateway | none | pill | green |
| 24 | search | input, go | rectangle | cyan |
| 25 | system | none | gauges | cyan |
| 26 | core | copy, dismiss | circle hero | cyan + orange energy |
| 27 | starter | copy, dismiss | title banner | cyan |

> Design reference: JARVIS/Iron-Man HUD screens — layered rings, tick marks, corner brackets, hairline dividers, mono numerals. The SHIVA core canvas is the gold standard; every pop is a "baby core": same design language, its own silhouette + one live number.
> Silence rule: no visible buttons or headers on display pops — controls appear on hover only.

---

## 7. Key Interfaces

```typescript
// From pop-library.ts
export interface PopDefinition {
  kind: string;
  label: string;
  icon: string;
  number: string;
  defaultSize: "sm" | "md" | "lg" | "max";
  theme: PopTheme;
  controls: PopControl[];
  pinnable: boolean;
  popout: boolean;
  defaultLifetime: "temp" | "timer" | "permanent";
  defaultTtlMs?: number;
  autoPin: boolean;
  gatherKey: string;
}

export interface PopTheme {
  bg: string;
  border: string;
  glow: string;
  accent: string;
  text: string;
  muted: string;
}

export interface PopControl {
  id: string;
  label: string;
  kind: "button" | "input" | "display" | "toggle" | "slider";
  icon?: string;
  tone?: "primary" | "default" | "danger" | "success";
  action?: string;
  placeholder?: string;
}

// From hud-pops.ts
export interface HudPop {
  id: string;
  kind: PopKind;
  tone: PopTone;
  title: string;
  body: string;
  bodyRows?: string[];
  meta?: Array<{ label: string; value: string }>;
  progress?: number;
  previewUrl?: string;
  previewUrl2?: string;
  lifetime: PopLifetime;
  ttlMs?: number;
  createdAt: number;
  priority: number;
  requested?: boolean;
  detail?: string;
  actions?: HudPopAction[];
  running?: boolean;
  playing?: boolean;
  trackIndex?: number;
  size?: PopSize;
  isTemplate?: boolean;
  templateKey?: string;
  widgetData?: Record<string, unknown>;
}
```

---

## 8. How to Add a New Pop (Example)

**Step 1:** Add to `pop-library.ts`:
```typescript
calendar: {
  kind: "calendar", label: "Calendar", icon: "Calendar", number: "26",
  defaultSize: "lg", pinnable: true, popout: true,
  defaultLifetime: "permanent", autoPin: false, gatherKey: "calendar",
  theme: { bg: "rgba(2,11,21,0.92)", border: "rgba(168,85,247,0.45)", glow: "rgba(168,85,247,0.18)", accent: "#a855f7", text: "#e3fbff", muted: "#8fb4c3" },
  controls: [
    { id: "today", label: "Today", kind: "button", action: "today" },
    { id: "prev", label: "←", kind: "button", action: "prev-month" },
    { id: "next", label: "→", kind: "button", action: "next-month" },
  ],
},
```

**Step 2:** Add data fetcher to `pop-gather.ts`:
```typescript
if (k === "calendar") {
  const now = new Date();
  return { month: now.getMonth(), year: now.getFullYear(), events: [] };
}
```

**Step 3:** Done. The generic renderer handles the rest.

---

## 9. Important Notes

- **NEVER hardcode pop-specific logic in HudPops.tsx.** Always read from the library.
- **NEVER add inline styles.** Always use CSS classes.
- **ALWAYS make pops interactive.** Buttons must do something real.
- **ALWAYS use real data.** No hardcoded "31°F Snow" or "CPU 12%".
- **ALWAYS respect the three lifetimes.** Temp auto-dismisses, timer counts down, permanent stays.
- **ALWAYS make each pop visually unique.** Different shape, different theme, different feel.
- **ALWAYS think "what would this pop actually do in real life?"** Then make it do that.

---

## 10. Testing Checklist

After making changes, verify:
- [ ] `npm run typecheck` passes
- [ ] `npm run build` passes
- [ ] All 25 pops render correctly
- [ ] Each pop has its own unique visual identity
- [ ] Music player actually plays audio
- [ ] Terminal accepts input
- [ ] Calculator calculates
- [ ] Mic records audio
- [ ] Weather shows real data
- [ ] Time shows real time
- [ ] System shows real stats
- [ ] Pop-out works for all pops
- [ ] Pin/unpin works
- [ ] Timer pops auto-dismiss
- [ ] Share export/import works
- [ ] Library panel shows all pops
- [ ] No console errors
- [ ] Responsive on mobile

---

*Last updated: 2026-09-08*
*Maintainer: SHIVA Research*
