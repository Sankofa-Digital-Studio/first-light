# First Light owner lab

Open index.html locally in Edge. Use only synthetic data. Select a profile, simulate the two checks, approve and publish. Disconnect and advance the clock. Reconnect, block the device and reload. Reset clears the demo. Device decisions use browser local storage keyed by simulated profile. Session evidence and publication are deliberately transient. Do not treat this as authorisation.

## Verification

Run node tests.cjs and node emulate.cjs from phase1. The existing workspace provides jsdom in .checks and Playwright in light. Edge runs against intercepted synthetic HTML with a virtual CTAP2 authenticator. The browser ceremony is independent of the UI simulation. The app still needs trusted server verification, installation keys, authenticator pairing and persistent audit infrastructure. No real biometric, hardware, camera or native capture claim is made.

## Release isolation

Run node check-release.cjs before packaging. The release candidate contains only index.html. Never package the workspace. The legacy responsive-release build embeds private excerpts and reader.html. Do not publish it. Review old aliases, caches and unauthenticated access separately. Test protection on actual devices before releasing sensitive media. Keep Intimate and Sacred disabled until those tests pass.

## Contributions

Use fictional records. Never submit private excerpts, keys, audit records or personal media. Report security concerns privately to the project owner. Include reproducible test commands and redacted results. No remote has been verified for this folder.
