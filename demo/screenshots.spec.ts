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

for (const attachment of ['scroll', 'fixed']) {
  test(`keeps an ancestor's gradient aligned over a ${attachment} background photo`, async ({ page }) => {
    await page.goto('./')
    const photo = await page.locator('.stage-image').evaluate((img: HTMLImageElement) => img.currentSrc)
    // Place the capture off-centre so painting either background at the crop's size is observable.
    await page.addStyleTag({ content: `
      #integration { background: url("${photo}") 63% 70% / cover no-repeat ${attachment} #303030; }
      .integration-grid { background: linear-gradient(110deg, #ea4065cc, transparent 80%); }
      .integration-grid > div:first-child { padding: 18px; }
    ` })
    const scope = page.locator('.integration-grid > div').first()
    const reference = await scope.screenshot({ scale: 'css' })
    const entry = await commentOn(page, scope.getByText(/^Montez le widget/), 'Vérifier le décor.')
    const differences = await entry.getByRole('img').evaluate(async (img: HTMLImageElement, reference) => {
      const original = new Image()
      original.src = 'data:image/png;base64,' + reference
      await Promise.all([img.decode(), original.decode()])
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      function sample(image: HTMLImageElement) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(image, 0, 0)
        const channels = []
        // Average small patches to tolerate subpixel rasterization of the photo texture.
        for (const x of [8, canvas.width - 8]) {
          for (const y of [8, Math.floor(canvas.height / 2), canvas.height - 8]) {
            const { data } = ctx.getImageData(x - 4, y - 4, 9, 9)
            const sums = [0, 0, 0, 0]
            data.forEach((value, i) => { sums[i % 4] += value })
            channels.push(...sums.map(sum => sum / 81))
          }
        }
        return channels
      }
      const expected = sample(original)
      return sample(img).map((value, i) => Math.abs(value - expected[i]))
    }, reference.toString('base64'))
    expect(Math.max(...differences)).toBeLessThanOrEqual(5)
  })
}
