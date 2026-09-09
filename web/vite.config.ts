import { defineConfig, type Plugin } from "vite";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";

/** React Compiler preset scoped to modules that can actually contain
 *  components/hooks (JSX syntax or a react-ish import). The preset's default
 *  code filter matches any PascalCase/use* declaration — effectively every TS
 *  module — which made the babel pass parse the whole codebase. */
function compilerPreset() {
  const preset = reactCompilerPreset();
  if (preset.rolldown?.filter) preset.rolldown.filter.code = /\/>|<\/|from\s*['"][^'"]*react/;
  return preset;
}
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BACKEND = process.env.SHIVA_DASHBOARD_URL ?? "http://127.0.0.1:9119";

/**
 * In production the Python `shiva dashboard` server injects a one-shot
 * session token into `index.html` (see `shiva_cli/web_server.py`). The
 * Vite dev server serves its own `index.html`, so unless we forward that
 * token, every protected `/api/*` call 401s.
 *
 * This plugin fetches the running dashboard's `index.html` on each dev page
 * load, scrapes the `window.__SHIVA_SESSION_TOKEN__` assignment, and
 * re-injects it into the dev HTML. No-op in production builds.
 */
/**
 * Inject Fast Refresh globals into the dev HTML. @vitejs/plugin-react v6
 * normally injects `window.$RefreshReg$`/`window.$RefreshSig$` via its own
 * transformIndexHtml, but in this setup that injection is not happening, so
 * every transformed module's `$RefreshSig$(...)`/`$RefreshReg$(...)` calls hit
 * undefined globals and the app renders a blank page. This runs before the
 * module graph, so the globals exist by the time any module executes.
 * No-op in production builds.
 */
function shivaRefreshPreamble(): Plugin {
  return {
    name: "shiva:dev-refresh-preamble",
    apply: "serve",
    transformIndexHtml() {
      return [
        {
          tag: "script",
          injectTo: "head-prepend",
          children:
            "window.$RefreshReg$=window.$RefreshReg$||(()=>{});" +
            "window.$RefreshSig$=window.$RefreshSig$||(()=>(t)=>t);",
        },
      ];
    },
  };
}

function shivaDevToken(): Plugin {
  const TOKEN_RE = /window\.__SHIVA_SESSION_TOKEN__\s*=\s*"([^"]+)"/;
  const EMBEDDED_RE =
    /window\.__SHIVA_DASHBOARD_EMBEDDED_CHAT__\s*=\s*(true|false)/;

  return {
    name: "shiva:dev-session-token",
    apply: "serve",
    async transformIndexHtml() {
      try {
        const res = await fetch(BACKEND, { headers: { accept: "text/html" } });
        const html = await res.text();
        const match = html.match(TOKEN_RE);
        if (!match) {
          console.warn(
            `[shiva] Could not find session token in ${BACKEND} — ` +
              `is \`shiva dashboard\` running? /api calls will 401.`,
          );
          return;
        }
        const embeddedMatch = html.match(EMBEDDED_RE);
        const embeddedJs = embeddedMatch ? embeddedMatch[1] : "true";
        return [
          {
            tag: "script",
            injectTo: "head",
            children:
              `window.__SHIVA_SESSION_TOKEN__="${match[1]}";` +
              `window.__SHIVA_DASHBOARD_EMBEDDED_CHAT__=${embeddedJs};`,
          },
        ];
      } catch (err) {
        console.warn(
          `[shiva] Dashboard at ${BACKEND} unreachable — ` +
            `start it with \`shiva dashboard\` or set SHIVA_DASHBOARD_URL. ` +
            `(${(err as Error).message})`,
        );
      }
    },
  };
}

export default defineConfig(({ command }) => {
  const compilerBabel = babel({ presets: [compilerPreset()] });
  return {
  plugins: [
    // Exclude the file-linked design-language package (served via /@fs/ from
    // apps/design-language/dist) from the React transform. plugin-react injects
    // $RefreshReg$ into those out-of-root dist files without defining the
    // runtime, which crashes the app on load with
    // "ReferenceError: $RefreshReg$ is not defined".
    react({ exclude: [/apps[\\/]design-language[\\/]dist/, /node_modules[\\/]@shiva-research[\\/]/] }),
    // The React Compiler babel pass conflicts with plugin-react's Fast Refresh
    // transform in dev (it re-emits $RefreshSig$/$RefreshReg$ without the
    // runtime, crashing the app on load). Only run the compiler for production
    // builds, where there is no HMR refresh transform to fight. Dev HMR works —
    // just without the compiler optimization.
    ...(command === "build" ? [compilerBabel] : []),
    tailwindcss(),
    shivaDevToken(),
    shivaRefreshPreamble(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shiva/shared": path.resolve(__dirname, "../apps/shared/src"),
    },
    // When @shiva-research/ui is symlinked via `file:../../design-language`,
    // Node's module resolution would pick up shared deps from
    // design-language/node_modules/*, giving us two copies + breaking
    // hooks (useRef-of-null), webgl contexts, etc. Force everything that
    // exists in BOTH places to use the dashboard's copy.
    //
    // Don't list packages here that only exist in the DS (nanostores,
    // @nanostores/react) — Vite dedupe errors out when it can't find
    // them at the project root.
    dedupe: [
      "react",
      "react-dom",
      "@react-three/fiber",
      "@observablehq/plot",
      "three",
      "leva",
      "gsap",
    ],
  },
  build: {
    outDir: "../shiva_cli/web_dist",
    emptyOutDir: true,
    // Shell stays a bit over Vite's 500 kB default after vendor splits;
    // page/xterm chunks load on demand. Keep a modest ceiling so a true
    // regression still warns.
    chunkSizeWarningLimit: 600,
    // Split heavy vendors so the first dashboard paint does not download
    // xterm/three/plot/etc. until a route actually needs them. Lazy page
    // imports in App.tsx create the route boundaries; these groups keep
    // shared node_modules out of every page chunk.
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 20_000,
          groups: [
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router)([\\/]|$)/,
            },
            {
              name: "xterm",
              test: /node_modules[\\/]@xterm[\\/]/,
            },
            {
              name: "three",
              test: /node_modules[\\/](three|@react-three)([\\/]|$)/,
            },
            {
              name: "plot",
              test: /node_modules[\\/]@observablehq[\\/]plot([\\/]|$)/,
            },
            {
              name: "motion",
              test: /node_modules[\\/](motion|framer-motion)([\\/]|$)/,
            },
            {
              name: "ui",
              test: /node_modules[\\/]@shiva-research[\\/]ui([\\/]|$)/,
            },
            {
              name: "vendor",
              test: /node_modules[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: BACKEND,
        ws: true,
      },
      // Same host as `shiva dashboard` must serve these; Vite has no
      // dashboard-plugins/* files, so without this, plugin scripts 404
      // or receive index.html in dev.
      "/dashboard-plugins": BACKEND,
    },
  },
  };
});
