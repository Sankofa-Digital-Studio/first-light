# Security Policy

## Reporting a Vulnerability

Please report security issues privately to the **Sankofa Digital Studio** organisation administrator. Do **not** open public GitHub issues containing exploits, personal data, private message exports, or cryptographic keys.

## Architecture & Privacy Boundaries

- **Local-First Runtime**: First Light operates offline in the browser with zero external analytics, zero CDNs, and zero runtime network calls. Fonts (`@fontsource/inter`) and artwork are self-hosted.
- **Browser Storage Notice**: Imported messages, composed memories, bookmarks, and card templates are stored locally in the browser profile (`fl-vault-v1`). Anyone with access to that unlocked OS/browser profile can read them.
- **Encrypted Recovery Kits**: Exported `.firstlight.json` kits use standard Web Crypto APIs (`PBKDF2` with `SHA-256`, `600,000` iterations, 16-byte salt, and `AES-256-GCM` 256-bit authenticated encryption with key wrapping). Wrong passphrases and tampered ciphertexts are rejected with `OperationError`.
- **Privacy Veil & Local Lock**: The Privacy Veil (`Shift+L`) and optional passphrase lock protect shoulder-surfing visibility inside the app. The lock verifier stores only a salted PBKDF2-SHA256 hash—never the plaintext passphrase.
- **Owner Lab Isolation**: `phase1/index.html` and `public/owner-lab.html` enforce a strict `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'` CSP and contain synthetic simulation data only. Byte-for-byte parity and regex isolation checks run on every build (`scripts/pwa.mjs` and `phase1/check-release.cjs`).
- **Database Foundation**: `supabase/migrations/20261224210539_first_light_private_foundation.sql` defines an isolated schema with Row Level Security enabled and privileges revoked from `public`, `anon`, and `authenticated`. It is not connected to the browser build and must not be replayed against an existing schema.
- **No Real Personal Data**: Keep all commits, fixtures, screenshots, and QA runs strictly synthetic.
