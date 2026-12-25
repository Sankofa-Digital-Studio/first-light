# Changelog

All notable changes to **First Light** are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-25

### Added
- **Living Dawn Home**: Reflection stepping (Previous, Random, Next, plus `ArrowLeft` / `ArrowRight` shortcuts), Kept bookmarking, compositor-animated sunrise orb glow, and optimized AVIF/WebP hero artwork (`dawn.avif` 70 KB / `dawn.webp` 79 KB vs. 1.6 MB PNG).
- **Web Audio Soundscapes** (`src/lib/ambientAudio.ts`): Three ambient atmospheres (*Dawn Warmth*, *Still Water*, *Night Watch*) with LFO breathing, volume control, click-free fade-out, and clean unmount teardown.
- **Expanded Memory Library**:
  - Multi-format WhatsApp parser (`src/messages.ts`) supporting iOS bracketed exports, Android dash exports, 12h/24h timestamps, multi-line messages, duplicate detection, and `.txt` file upload.
  - Direct **Write a memory** native `<dialog>` composer.
  - Archive & Library instant search, **Kept** favorites tab, Pin-to-Home, inline passage category overrides, and safe deletion confirmation (`Cancel` autofocused).
- **Elevated Digital Card Studio** (`src/lib/cardLayout.ts`, `src/lib/cardRenderer.ts`, `src/components/StudioPreview.tsx`):
  - Live proportional preview stage matching export geometry.
  - Four export ratios: Wallpaper (`1080×2340`), Story (`1080×1920`), Postcard (`1080×1350`), and Square (`1080×1080`).
  - Five dawn moods (*Sunrise*, *Golden Hour*, *Moonlight*, *Ember*, *Still Mist*), typography options (*Light*, *Regular*, *Serif*), alignment/placement controls, optional attribution line, and optional hairline frame.
  - High-res Canvas PNG rendering awaiting `document.fonts.ready` with radial sunrise orb, atmospheric gradient scrim, Clipboard image copy, and Web Share Files progressive enhancement.
  - Full template lifecycle (save without message text, apply, and delete).
- **Privacy Veil & Encrypted Vault** (`src/lib/vaultCrypto.ts`, `src/components/PrivacyVeil.tsx`, `src/components/VaultDialogs.tsx`):
  - Instant Privacy Veil (`Shift+L`) concealing screen contents.
  - Optional local Privacy Lock passphrase verifier (`PBKDF2-SHA256`, 600,000 iterations).
  - Encrypted `.firstlight.json` recovery kit export and restore (`PBKDF2-SHA256` + `AES-256-GCM` key wrapping) with Merge/Replace modes and tamper/wrong-passphrase rejection.
- **Modern Web Standards & Accessibility**:
  - Native modal `<dialog>` with `closedby="any"`, Safari pointer light-dismiss fallback, `overscroll-behavior: contain` on `:modal`/`::backdrop`, `@starting-style` + `transition-behavior: allow-discrete` + `data-closing` exit fallback.
  - Same-Document View Transitions with programmatic heading focus routing.
  - Accessible `popover="manual"` toast notifications with `ariaNotify()` + polite ARIA live-region fallback.
  - Tokenized CSS design system (`src/prototype.css`), cross-browser range thumbs, `accent-color` + fallback checkboxes, `@media (forced-colors: active)`, `content-visibility: auto`, and full `320px`–desktop reflow.
- **Release Engineering**:
  - Versioned local storage (`src/lib/storage.ts`) with non-destructive migration from legacy `light-import` / `light-design` keys.
  - Automated unit test suite (`tests/unit/*.test.mjs`), Playwright E2E release suite (`tests/first-light.spec.ts`), and `.github/workflows/ci.yml`.
  - Production HTTP security headers and route-scoped CSP in `vercel.json`, PWA manifest shortcuts, and controlled Service Worker update flow (`SKIP_WAITING`).
  - `SECURITY.md` and refreshed `README.md`.

### Changed
- Package renamed to `first-light` and bumped to `1.0.0`.
- Harmonized Owner Lab (`phase1/index.html` and `public/owner-lab.html`) to First Light's nocturnal teal & dawn gold palette with improved reflow, focus rings, and label semantics while preserving strict CSP and all DOM/test contracts.
- Updated `scripts/pwa.mjs` to enforce byte-for-byte parity between `phase1/index.html` and `public/owner-lab.html`.
- Updated `phase1/emulate.cjs` to fall back cleanly to Chrome/Chromium when Microsoft Edge is unavailable.

### Fixed
- Resolved `predev` / `prebuild` lockfile failures by removing two deleted template entries (`scripts/prepare-sites-build.mjs`, `worker/index.js`) from `mobile-runtime.lock.json` and `scripts/update-mobile-runtime-lock.mjs` while keeping all 26 existing protected mobile runtime files untouched and hash-verified.
- Replaced hardcoded `all.slice(7)` persistence slicing with stable ID-tracked vault storage.

## [0.1.0] - 2026-12-24
- Initial standalone First Light PWA import, synthetic Owner Lab (`phase1/`), and isolated Supabase foundation migration.
