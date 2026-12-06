# Changelog

## 0.3.0-preview.2 — AX-WEB-002 Dallas bulletin

- Add bilingual text and category filters, result counts, and saved bulletin language preference.
- Fetch daily bulletin data directly rather than serve stale service-worker cache; provide explicit failure and freshness warnings.
- Add 17 bulletin regression tests to the existing website check command; retain the daily feed, its schema, and the existing homepage.
- Browser and production verification remain required before release.

## 0.3.0-preview.1 — Retire AI chat and focus on the community

- Removed the live AI chat backend and its mocked API tests.
- Removed the obsolete browser chat client, Vercel one-click AI launcher, and chat deployment configuration.
- Kept the working bilingual website, community concept map, and device-local First-Step Studio.
- Reinforced the guiding message: **Human First. Community Focused.**
- Removed active AI-service references from the user-facing planning template and documentation.
- Added regression checks guarding against accidental reintroduction of chatbot code.
- Updated product documentation for a static GitHub Pages community concept preview.
- Rotated the service-worker cache name for a clean asset refresh.

## Previous releases (historical)

The project previously explored and tested a live AI-chat prototype in the 0.2.0-alpha series, and an earlier static guided-planner release (0.1.0-rc.1). Those experimental chat components are **retired** and are no longer part of the current site.
