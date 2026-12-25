const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')

const path = require('node:path')
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')

async function launchBrowser() {
  for (const options of [
    { channel: 'msedge', headless: true },
    { channel: 'chrome', headless: true },
    { headless: true },
  ]) {
    try {
      return await chromium.launch(options)
    } catch {
      // Try next browser binary
    }
  }
  throw new Error('No Chromium, Chrome, or Edge browser binary is available for emulate.cjs.')
}

;(async () => {
  const browser = await launchBrowser()
  try {
    for (const [name, width, height] of [
      ['Android', 360, 800],
      ['iPhone', 390, 844],
      ['Windows', 1440, 900],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width, height },
        isMobile: width < 500,
        hasTouch: width < 500,
      })
      await ctx.route('**/*', (r) =>
        r.request().url() === 'https://localhost/'
          ? r.fulfill({ contentType: 'text/html', body: html })
          : r.abort(),
      )
      const p = await ctx.newPage()
      p.setDefaultTimeout(3500)
      await p.goto('https://localhost/')
      await p.selectOption('#platform', name)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const click = (id) => p.click('#' + id)
      const visible = async (v) =>
        assert.equal(await p.innerText('#view'), v ? 'Sample visible' : 'Access denied')
      for (const id of ['key', 'pin', 'approve']) await click(id)
      await visible(false)
      await click('publish')
      await visible(true)
      await p.screenshot({ path: path.join(__dirname, name + '.png'), fullPage: true })
      await click('offline')
      await visible(true)
      await click('advance')
      await visible(false)
      await click('offline')
      await visible(true)
      await click('block')
      await visible(false)
      await p.reload()
      await p.selectOption('#platform', name)
      assert(await p.isDisabled('#key'))
      await click('reset')
      const c = await ctx.newCDPSession(p)
      await c.send('WebAuthn.enable')
      await c.send('WebAuthn.addVirtualAuthenticator', {
        options: {
          protocol: 'ctap2',
          transport: 'internal',
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      })
      assert(
        await p.evaluate(async () => {
          const rand = () => crypto.getRandomValues(new Uint8Array(32))
          const cred = await navigator.credentials.create({
            publicKey: {
              challenge: rand(),
              rp: { name: 'Lab' },
              user: { id: rand(), name: 'demo', displayName: 'Demo' },
              pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
              authenticatorSelection: { userVerification: 'required' },
            },
          })
          const response = await navigator.credentials.get({
            publicKey: {
              challenge: rand(),
              allowCredentials: [{ type: 'public-key', id: cred.rawId }],
              userVerification: 'required',
            },
          })
          return response.id === cred.id && response.response.signature.byteLength > 0
        }),
      )
      console.log(name, 'PASS layout, publish, expiry, revoke, reload, virtual WebAuthn')
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
