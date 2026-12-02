# VibeChat configurator

A static page that builds an `edition.json` for VibeChat (ADR 0003 "Editions" and ADR 0004 "Licenses" in
[buildytech/vibechat-desktop](https://github.com/buildytech/vibechat-desktop/blob/main/docs/adr/0003-editions.md)) and
the install command. Live: https://buildytech.github.io/configurator/

- Profiles: `saas-ru`, `saas-eu`, `private-server`, `private-browser`.
- Providers by contour: RU (Cloud.ru GigaChat-4 by default, Yandex Cloud Foundation Models, OpenAI-compatible RU
  providers); EU/global (OpenRouter, xAI). Cursor SDK only in the private profiles (BYOK).
- Templates: svelte, react, templ (Go + PocketBase), empty.
- Plans, credit packs and limits are data in the manifest (limits are set after cost measurement).
- `edition.json` holds parameters only, never secrets. Keys are asked for by the installer on the operator's machine.

- Agent step: Pi, Cursor SDK, or Both. Cursor SDK is a standalone agent (its key is CURSOR_API_KEY), not a model provider, and is disabled on SaaS profiles (the operator's Cursor key may not be resold; per-tenant BYOK is planned).
- License tier first (ADR 0004): `regular` (private profiles, one user) or `extended` (SaaS, unlimited users); written
  to `license` in the manifest. Every edition ends with **Deploy via GitHub** (private editions: no CP_* secrets, the server preparation for Debian 13 and the first sign-in step): the
  [buildytech/saas-template](https://github.com/buildytech/saas-template) "Use this template" link and the repository
  Secrets the deploy workflow reads.
- Security level (`security`: basic, hardware, max) for SaaS editions.

## The schema

The one source of the manifest format is `schemas/edition.schema.json` in
[buildytech/control-plane](https://github.com/buildytech/control-plane/tree/main/schemas) (with the license schema and
the compatibility table behind `control-plane edition check`). This repository vendors a copy in
`schema/edition.schema.json`, pinned by commit and sha256 in `schema/SOURCE.json` and checked in the tests.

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
