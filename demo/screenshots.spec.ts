import { expect, test, type Locator, type Page } from '@playwright/test'

async function commentOn(page: Page, target: Locator, message: string) {
  await target.scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Ouvrir le mode feedback' }).click()
  // The inspector intercepts the pointer at the host element's location.
  await target.click({ force: true })
  const composer = page.getByRole('textbox', { name: 'Ajouter un commentaire' })
  await composer.fill(message)
  await composer.press('Enter')
  const entry = page.getByRole('listitem').filter({ has: page.getByText(message, { exact: true }) })
  await expect(entry).toBeAttached()
  await page.getByRole('button', { name: 'Quitter le mode feedback' }).click()
  return entry
}

test.use({ reducedMotion: 'reduce' })

test('exports the section background behind the integration paragraph', async ({ page }) => {
  await page.goto('./')
  const section = page.getByRole('region', { name: 'Intégration React' })
  const entry = await commentOn(page, section.getByText(/^Montez le widget/), 'Préciser le branchement.')
  const color = await section.evaluate(el => getComputedStyle(el).backgroundColor)
  const pixel = await entry.getByRole('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.drawImage(img, img.naturalWidth - 1, img.naturalHeight - 1, 1, 1, 0, 0, 1, 1)
    return Array.from(ctx.getImageData(0, 0, 1, 1).data)
  })
  expect(pixel[3]).toBe(255)
  expect(`rgb(${pixel.slice(0, 3).join(', ')})`).toBe(color)
})

test('captures the feedback instructions while protecting existing comments and their images', async ({ page }) => {
  await page.goto('./')
  const help = page.getByText(/^Appuyez sur Entrée/)
  const first = await commentOn(page, help, 'Préciser le raccourci.')
  const image = first.getByRole('img')
  await expect(image).toBeVisible()
  const second = await commentOn(page, first.getByText('Préciser le raccourci.', { exact: true }), 'Sur un commentaire.')
  await expect(second.getByRole('img')).toHaveCount(0)
  const third = await commentOn(page, image, 'Sur une capture.')
  await expect(third.getByRole('img')).toHaveCount(0)
})
