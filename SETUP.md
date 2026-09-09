# SHIVA Setup — install without hitting npm pitfalls

This project is an npm **monorepo** (workspaces) named locally. A few things are
non-obvious to a fresh `npm install`, so use the steps below.

## Why `npm install` alone can fail

1. There is a **pre-existing peer-dependency conflict** in the `ui-tui`
   workspace (`@shiva/ink` needs `ink-text-input@6.0.0`). A plain `npm install`
   aborts with `ERESOLVE`. The project must use **`--legacy-peer-deps`**.
2. The web build toolchain (`vite`, `typescript`, the babel/react plugins) lives
   in the `web` workspace, and a single root `npm install` can skip placing it.
   Use the explicit `install:web` step below.
3. The UI package is **vendored locally** as `@shiva-research/ui` (a workspace in
   `apps/design-language`). It is not on the npm registry (it was rebranded from
   `@nous-research/ui`), so it must resolve as a workspace, not from the registry.

## One-command install

```powershell
# from the repo root
npm install --legacy-peer-deps
npm run install:web   # places the web build toolchain (vite, tsc, three)
```

If the web build tooling is still missing after that, install it all in **one**
command (installing them together stops npm from pruning each other):

```powershell
npm install --no-save --legacy-peer-deps `
  vite@8.2.0 typescript@6.0.3 `
  @vitejs/plugin-react@6.0.3 @rolldown/plugin-babel@0.2.3 `
  @babel/core@8.0.1 babel-plugin-react-compiler@1.0.0 `
  three@0.180.0 @react-three/fiber@9.6.1
```

## Build / serve the dashboard

```powershell
cd web
..\node_modules\.bin\vite build
```

The dashboard serves the built assets from `shiva_cli/web_dist/`. Start it with:

```powershell
.venv\Scripts\python.exe shiva dashboard --port 1919 --no-open --skip-build
```

Then open http://127.0.0.1:1919/chat.

## If the lockfile needs a clean reset

```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm ci --legacy-peer-deps
npm run install:web
```
