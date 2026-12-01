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

async function expectSameBackground(image: Locator, reference: Buffer) {
  const differences = await image.evaluate(async (img: HTMLImageElement, reference) => {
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
}

const backgrounds = [
  { attachment: 'scroll', surface: '#integration' },
  { attachment: 'fixed', surface: '#integration' },
  { attachment: 'scroll, fixed', surface: '#integration' },
  { attachment: 'fixed, scroll', surface: '.integration-grid > div:first-child' },
]

for (const { attachment, surface } of backgrounds) {
  test(`matches native backgrounds for ${attachment} on ${surface}`, async ({ page }) => {
    await page.goto('./')
    const mixed = attachment.includes(',')
    const photo = await page.locator('.stage-image').evaluate((img: HTMLImageElement) => img.currentSrc)
    // A continuous color ramp makes shifts measurable without photo texture or antialiasing noise.
    const ramp = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220">
      <linearGradient id="ramp" x2="0.85" y2="0.7"><stop stop-color="#ffe080"/>
        <stop offset=".45" stop-color="#7834b8"/><stop offset="1" stop-color="#00b8a0"/></linearGradient>
      <rect width="360" height="220" fill="url(#ramp)"/></svg>`
    const image = mixed ? 'data:image/svg+xml,' + encodeURIComponent(ramp) : photo
    await page.addStyleTag({ content: `
      .integration-grid { width: 1024px; gap: 64px; }
      .integration-grid > div:first-child { padding: 18px; height: 300px; }
      ${surface} {
        background: linear-gradient(110deg, #00a0aa99, transparent 70%),
          url("${image}") 63% 70% / cover no-repeat #303030;
        background-attachment: ${attachment};
      }
    ` })
    const scope = page.locator('.integration-grid > div').first()
    const target = scope.getByText(/^Montez le widget/)
    // Keep the entire crop visible at two distinct viewport positions.
    for (const top of mixed ? [50, 180] : [100]) {
      await scope.evaluate((el, y) => window.scrollBy(0, el.getBoundingClientRect().top - y), top)
      const clip = await scope.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return { x: Math.round(x), y: Math.round(y), width: Math.floor(width), height: Math.floor(height) }
      })
      const reference = await page.screenshot({ clip, scale: 'css' })
      const entry = await commentOn(page, target, `Vérifier le décor à ${top}.`)
      await expectSameBackground(entry.getByRole('img'), reference)
    }
  })
}

test('keeps the heading and selected paragraph on their native text rows', async ({ page }) => {
  await page.goto('./')
  // Use two ink colors to measure actual text in the PNG independently of the blue outline.
  await page.addStyleTag({ content: `
    .integration-grid > div:first-child { padding: 18px; background: white; }
    #integration-title { color: red; }
    #integration-title + p { color: green; }
  ` })
  const scope = page.locator('.integration-grid > div').first()
  const reference = await scope.screenshot({ scale: 'css' })
  const entry = await commentOn(page, scope.getByText(/^Montez le widget/), 'Vérifier le texte.')
  const offsets = await entry.getByRole('img').evaluate(async (img: HTMLImageElement, reference) => {
    const native = new Image()
    native.src = 'data:image/png;base64,' + reference
    await Promise.all([img.decode(), native.decode()])
    function textRows(image: HTMLImageElement) {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const bounds = { headingTop: Infinity, headingBottom: -1, paragraphTop: Infinity, paragraphBottom: -1 }
      for (let i = 0; i < data.length; i += 4) {
        const y = Math.floor(i / 4 / canvas.width)
        const r = data[i], g = data[i + 1], b = data[i + 2]
        if (r > g + 100 && r > b + 100) {
          bounds.headingTop = Math.min(bounds.headingTop, y)
          bounds.headingBottom = y
        }
        if (g > r + 60 && g > b + 60) {
          bounds.paragraphTop = Math.min(bounds.paragraphTop, y)
          bounds.paragraphBottom = y
        }
      }
      return Object.values(bounds)
    }
    const expected = textRows(native)
    return textRows(img).map((actual, i) => Math.abs(actual - expected[i]))
  }, reference.toString('base64'))
  expect(Math.max(...offsets)).toBeLessThanOrEqual(2)
})
