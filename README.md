# VibeChat configurator

A static page that builds an `edition.json` for VibeChat (ADR 0003 "Editions" in
[buildytech/vibechat-desktop](https://github.com/buildytech/vibechat-desktop/blob/main/docs/adr/0003-editions.md)) and
the install command. Live: https://buildytech.github.io/configurator/

- Profiles: `saas-ru`, `saas-eu`, `private-server`, `private-browser`.
- Providers by contour: RU (Cloud.ru GigaChat-4 by default, Yandex Cloud Foundation Models, OpenAI-compatible RU
  providers); EU/global (OpenRouter, xAI). Cursor SDK only in the private profiles (BYOK).
- Templates: svelte, react, templ (Go + PocketBase), empty.
- Plans, credit packs and limits are data in the manifest (limits are set after cost measurement).
- `edition.json` holds parameters only, never secrets. Keys are asked for by the installer on the operator's machine.

## The schema

`schema/edition.schema.json` (JSON Schema 2020-12) is the one source of the manifest format. `buildytech/control-plane`
vendors it at a pinned commit and checks the copy in its tests.

## Legal templates

`src/legal.ts` produces the offer, the personal-data policy (RU) and the terms, privacy, cookie and DPA notes (EU)
from the manifest. They are clearly marked TEMPLATES, not legal advice; the operator reviews them with a lawyer.

## Commands

```bash
npm ci
npm run dev      # http://localhost:5173/configurator/
npm run verify   # schema tests + typecheck + build
```

Deployed to GitHub Pages by `.github/workflows/pages.yml` on every push to `main`.
