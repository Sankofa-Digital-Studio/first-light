# First Light

Private offline memory archive, digital keepsake card studio, and synthetic device trust lab. No cloud account or third-party runtime is required.

## Highlights (v1.0.0)

- **Living Dawn Home**: Calm reflection stepping (`←` / `→` keyboard support), Kept bookmarks, compositor-driven sunrise orb glow, and optimized AVIF/WebP hero artwork.
- **Ambient Soundscapes**: Three Web Audio atmospheres (*Dawn Warmth*, *Still Water*, *Night Watch*) with smooth fade-in, click-free fade-out, and volume control.
- **Private Memory Library**: Multi-format WhatsApp import (iOS & Android + `.txt` upload), direct memory composer, instant search, **Kept** favorites, Pin-to-Home, inline category overrides, and safe delete confirmation.
- **Digital Card Studio**: Live proportional preview across four formats (`1080×2340` Wallpaper, `1080×1920` Story, `1080×1350` Postcard, `1080×1080` Square), five light moods, typography & alignment options, attribution toggle, hairline frame, high-res Canvas PNG download, Clipboard copy, Web Share, and reusable text-free templates.
- **Privacy Veil & Encrypted Vault**: One-tap screen veil (`Shift+L`), optional local passphrase lock, and `PBKDF2-SHA256` (600,000 iterations) + `AES-256-GCM` encrypted `.firstlight.json` backup/restore.
- **Owner Lab (`/owner-lab.html`)**: Self-contained synthetic device trust & Web Crypto recovery simulator synced byte-for-byte with `phase1/index.html`.

## Getting Started

Requires **Node.js 22+ (24 recommended)** and `npm`.

```bash
npm ci
npm run check:runtime
npm run dev
```

## Build & Verification Scripts

```bash
npm run check:runtime   # Verifies SHA-256 lock of the 26 protected mobile runtime files
npm run build           # Type-checks, builds dist/client, checks Owner Lab parity, generates sw.js
npm run serve           # Serves dist/client locally on http://127.0.0.1:4173
npm run test:unit       # Runs Node unit tests (messages, vaultCrypto, cardLayout, storage)
npm run lab             # Runs phase1/tests.cjs & phase1/check-release.cjs isolation checks
node phase1/emulate.cjs # Runs 3-viewport layout + virtual CTAP2 WebAuthn verification
npm run test:e2e        # Runs Playwright E2E & responsive suite against dist/client
npm run release:check   # Full release gate: runtime check, build, unit tests, lab, E2E
```

## Database & Security Notes

- The Supabase migration in `supabase/migrations/` describes the isolated database foundation already applied to the dedicated project. Do **not** replay it against an existing schema. No production authentication or live vault sync is wired into the client bundle.
- Private originals and planning history belong in separate encrypted recovery archives. Never deploy personal workspaces or submit real personal data in issues/PRs.
- Report security issues privately—see [SECURITY.md](SECURITY.md).
