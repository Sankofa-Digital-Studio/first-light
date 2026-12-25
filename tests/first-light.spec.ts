import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const screenshotDir = process.env.FL_SCREENSHOT_DIR || ''

async function maybeShot(page: Page, name: string) {
  if (!screenshotDir) return
  fs.mkdirSync(screenshotDir, { recursive: true })
  await page.screenshot({ path: path.join(screenshotDir, name), fullPage: false })
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    overflow.scrollWidth,
    `Horizontal overflow detected on ${label}: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
  ).toBeLessThanOrEqual(overflow.innerWidth)
}

test('desktop user journeys: Home, Archive, Composer, Library, Studio PNG export, Vault, Veil, Owner Lab', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await page.goto('/')
  await expect(page.locator('main h1')).toContainText('Shine your light in his life')
  await assertNoHorizontalOverflow(page, 'Home desktop')
  await maybeShot(page, '01-home-desktop.png')

  // Sunrise slider updates scene filter & stepping changes reflection
  const slider = page.locator('#sunrise-slider')
  await slider.fill('80')
  const heroImgStyle = await page.locator('.scene img').getAttribute('style')
  expect(heroImgStyle).toContain('brightness(1.36)')
  await page.getByRole('button', { name: 'Next reflection' }).click()
  await expect(page.locator('main h1')).not.toContainText('Shine your light in his life')
  await page.getByRole('button', { name: 'Previous reflection' }).click()
  await expect(page.locator('main h1')).toContainText('Shine your light in his life')

  // Privacy Veil toggles via button & Shift+L
  await page.getByRole('button', { name: /Veil screen/ }).click()
  await expect(page.getByRole('heading', { name: 'First Light is veiled' })).toBeVisible()
  await maybeShot(page, '06-privacy-veil.png')
  await page.getByRole('button', { name: 'Return to First Light' }).click()
  await expect(page.getByRole('heading', { name: 'First Light is veiled' })).toHaveCount(0)

  // Archive + Write Memory native dialog + Search + Bookmark + Safe Delete
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Archive' }).click()
  await expect(page.getByRole('heading', { name: 'Archive' })).toBeVisible()
  await assertNoHorizontalOverflow(page, 'Archive desktop')
  await page.getByRole('button', { name: 'Write memory' }).click()
  const composeDialog = page.locator('dialog[open]')
  await expect(composeDialog).toBeVisible()
  await maybeShot(page, '05-compose-dialog.png')
  await page.fill('#compose-body', 'I pray for clear water and calm dawn light.')
  await page.getByRole('button', { name: 'Save memory' }).click()
  await expect(page.locator('.original')).toContainText('clear water and calm dawn light')

  // Go back to Archive, search, bookmark, verify Library Kept tab
  await page.getByRole('button', { name: 'Back to Archive' }).click()
  await page.fill('#archive-search', 'clear water')
  await expect(page.locator('.fl-archive-row')).toHaveCount(1)
  await maybeShot(page, '02-archive-desktop.png')
  await page.locator('.fl-archive-row').first().getByRole('button', { name: 'Bookmark memory' }).click()

  // Delete dialog autofocuses Cancel
  await page.locator('.fl-archive-row').first().getByRole('button', { name: 'Delete memory' }).click()
  const deleteDialog = page.locator('dialog[open]')
  await expect(deleteDialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await deleteDialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.locator('.fl-archive-row')).toHaveCount(0)
  await page.fill('#archive-search', '')

  // Library & category override
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Library' }).click()
  await expect(page.getByRole('heading', { name: 'Library' })).toBeVisible()
  await page.getByRole('button', { name: /Everyday ·/ }).click()
  await expect(page.locator('.fl-library-card').first()).toBeVisible()
  await page.locator('.fl-library-card').first().getByRole('button', { name: 'Use in Studio →' }).click()

  // Card Studio live preview, aspect switch, template save/apply/delete, PNG export
  await expect(page.getByRole('heading', { name: 'Card Studio' })).toBeVisible()
  await assertNoHorizontalOverflow(page, 'Studio desktop')
  await page.getByRole('button', { name: /Square · 1:1/ }).click()
  await page.getByRole('button', { name: 'Golden Hour' }).click()
  await page.getByRole('button', { name: 'Serif' }).click()
  await page.locator('main.body').evaluate((el) => { el.scrollTop = 0 })
  await page.waitForTimeout(150)
  await maybeShot(page, '03-studio-desktop.png')

  await page.fill('#template-name', 'Morning Gold')
  await page.getByRole('button', { name: 'Save template' }).click()
  await expect(page.getByRole('button', { name: /Apply Morning Gold/ })).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PNG' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('First-Light-square.png')

  await page.getByRole('button', { name: 'Delete template Morning Gold' }).click()
  await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('button', { name: /Apply Morning Gold/ })).toHaveCount(0)

  // People & Vault: multi-format WhatsApp import (iOS + Android)
  await page.getByRole('button', { name: /Switch speaker or open vault/ }).click()
  await expect(page.getByRole('heading', { name: 'People & Vault' })).toBeVisible()
  await page.fill(
    '#import-textarea',
    '[12/21, 07:30] Jordan: Thank you for the quiet walk.\n22/12/2026, 08:15 - Jordan: I pray for strength today.',
  )
  await expect(page.getByRole('button', { name: 'Import messages' })).toBeEnabled()
  await page.getByRole('button', { name: 'Import messages' }).click()
  await expect(page.getByRole('heading', { name: 'Archive' })).toBeVisible()
  await expect(page.locator('.fl-archive-row')).toHaveCount(2)

  // Encrypted Backup dialog export & tamper-free UI check
  await page.getByRole('button', { name: /Switch speaker or open vault/ }).click()
  await page.getByRole('button', { name: 'Encrypted backup kit' }).click()
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Encrypted recovery kit' })).toBeVisible()
  await page.locator('dialog[open]').getByRole('button', { name: 'Close dialog' }).click()

  // Owner Lab harmony & contract check
  await page.goto('/owner-lab.html')
  await expect(page.getByRole('heading', { name: 'Command Centre' })).toBeVisible()
  await assertNoHorizontalOverflow(page, 'Owner Lab desktop')
  await page.click('#key')
  await page.click('#pin')
  await page.click('#approve')
  await page.click('#publish')
  await expect(page.locator('#view')).toHaveText('Sample visible')
  await maybeShot(page, '07-owner-lab-desktop.png')
  await page.click('#block')
  await expect(page.locator('#view')).toHaveText('Access denied')

  expect(errors, `Unexpected console/page errors: ${errors.join('\n')}`).toEqual([])
})

test('mobile reflow (390x844 and 320x568) has zero horizontal overflow across all views', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('main h1')).toBeVisible()
  await assertNoHorizontalOverflow(page, 'Home 390px')
  await maybeShot(page, '04-home-mobile.png')

  for (const vp of [
    { width: 390, height: 844 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(vp)
    await page.goto('/')
    await assertNoHorizontalOverflow(page, `Home ${vp.width}px`)
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Archive' }).click()
    await assertNoHorizontalOverflow(page, `Archive ${vp.width}px`)
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Library' }).click()
    await assertNoHorizontalOverflow(page, `Library ${vp.width}px`)
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Studio' }).click()
    await assertNoHorizontalOverflow(page, `Studio ${vp.width}px`)
    await page.getByRole('button', { name: /Switch speaker or open vault/ }).click()
    await assertNoHorizontalOverflow(page, `People ${vp.width}px`)
    await page.goto('/owner-lab.html')
    await assertNoHorizontalOverflow(page, `Owner Lab ${vp.width}px`)
  }
})
