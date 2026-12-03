import { expect, test, type Locator, type Page } from '@playwright/test'

const launcher = (page: Page) => page.getByRole('button', { name: 'Ouvrir le mode feedback' })
const exit = (page: Page) => page.getByRole('button', { name: 'Quitter le mode feedback' })
const picker = (page: Page) => page.getByRole('group', { name: /^Sélectionner un élément/ })
const pay = (page: Page) => page.getByRole('button', { name: 'Payer', exact: true })
const editor = (page: Page) => page.getByRole('dialog', { name: 'Nouveau commentaire' })
const draft = (page: Page) => page.getByRole('textbox', { name: 'Ajouter un commentaire' })
const send = (page: Page) => page.getByRole('button', { name: 'Envoyer' })
const reader = (page: Page) => page.getByRole('dialog', { name: 'Commentaires' })
const pin = (page: Page, count: number) => page.getByRole('button', {
  name: count === 1 ? '1 commentaire' : `${count} commentaires`,
  exact: true,
})

async function bounds(element: Locator) {
  const box = await element.boundingBox()
  if (!box) throw new Error('Expected an element with a rendered box')
  return box
}

async function center(element: Locator) {
  const { x, y, width, height } = await bounds(element)
  return { x: x + width / 2, y: y + height / 2 }
}

async function pickByMouse(page: Page, target: Locator) {
  const point = await center(target)
  await page.mouse.click(point.x, point.y)
  await expect(draft(page)).toBeFocused()
}

async function expectInViewport(element: Locator) {
  await expect(element).toBeVisible()
  await expect.poll(() => element.evaluate((node) => {
    const rect = node.getBoundingClientRect()
    return rect.left >= 0 && rect.top >= 0
      && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight
  })).toBe(true)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(launcher(page)).toBeVisible()
})

test('automatically attaches a framed PNG with parent context and redacted fields', async ({ page }) => {
  const expected = await pay(page).evaluate((target) => {
    const region = target.closest<HTMLElement>('[data-feedback-capture]')!
    region.insertAdjacentHTML('beforeend', `
      <div data-feedback-redact style="background:#ff00ff;height:30px">Informations privées</div>
      <input value="Données saisies" style="background:#ff00ff;height:30px;width:100%">
    `)
    const parent = region.getBoundingClientRect()
    const button = target.getBoundingClientRect()
    return {
      width: parent.width,
      height: parent.height,
      outlineX: button.left + button.width / 2 - parent.left,
      outlineY: button.top - parent.top + 1,
    }
  })
  const captures = page.getByRole('region', { name: 'Captures reçues' })
  await launcher(page).click()
  await pickByMouse(page, pay(page))
  await expect(editor(page).getByRole('img')).toHaveCount(0)
  await expect(captures).toHaveCount(0)
  await draft(page).fill('Rendre le paiement plus visible.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(captures.getByText('Rendre le paiement plus visible.')).toBeVisible()

  const result = await captures.getByRole('img').evaluate(async (image: HTMLImageElement, bounds) => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const paint = canvas.getContext('2d')!
    paint.drawImage(image, 0, 0)
    const x = Math.round(bounds.outlineX * canvas.width / bounds.width)
    const y = Math.round(bounds.outlineY * canvas.height / bounds.height)
    const outline = Array.from(paint.getImageData(x, y, 1, 1).data)
    const background = Array.from(paint.getImageData(10, Math.floor(canvas.height / 2), 1, 1).data)
    const pixels = paint.getImageData(0, 0, canvas.width, canvas.height).data
    const exposesPrivateColor = pixels.some((channel, index) => (
      index % 4 === 0 && channel === 255 && pixels[index + 1] === 0 && pixels[index + 2] === 255
    ))
    const type = (await (await fetch(image.src)).blob()).type
    return { width: canvas.width, height: canvas.height, outline, background, exposesPrivateColor, type }
  }, expected)
  expect(Math.abs(result.width - expected.width)).toBeLessThan(1)
  expect(Math.abs(result.height - expected.height)).toBeLessThan(1)
  expect(result).toMatchObject({
    type: 'image/png', outline: [0, 111, 234, 255], background: [255, 252, 247, 255], exposesPrivateColor: false,
  })
})

test('selects separate table cells and only attaches PNGs inside marked regions when requested', async ({ page }) => {
  await page.getByLabel('Capturer uniquement les zones marquées').check()
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('afterbegin', `
      <div tabindex="0" style="position:fixed;top:8px;left:8px;z-index:5;overflow:auto;background-image:linear-gradient(magenta,magenta)">
        <table style="border-spacing:0">
          <thead data-feedback-capture><tr><th style="padding:12px">Produit</th><th style="padding:12px">Quantité</th></tr></thead>
          <tbody><tr><td>Article</td><td>Deux</td></tr></tbody>
        </table>
      </div>
    `)
  })
  const image = page.getByRole('region', { name: 'Captures reçues' }).getByRole('img')
  const lastDraft = page.getByTestId('last-draft')
  await launcher(page).click()
  await pickByMouse(page, page.getByRole('columnheader', { name: 'Quantité' }))
  await draft(page).fill('Commentaire sur la colonne')
  await draft(page).press('Enter')
  await expect(image).toHaveCount(1)
  expect(JSON.parse((await lastDraft.textContent())!).target.steps.at(-1)).toEqual({ tag: 'th', index: 2 })
  const hasOutsideImage = await image.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return data.some((value, i) => i % 4 === 0 && value === 255 && data[i + 1] === 0 && data[i + 2] === 255)
  })
  expect(hasOutsideImage).toBe(false)

  await picker(page).focus()
  const status = page.locator('.rfw-root [role="status"]')
  for (let i = 0; i < 20; i++) {
    const previous = await status.innerText()
    await picker(page).press('ArrowDown')
    await expect(status).not.toHaveText(previous)
    if ((await status.innerText()).endsWith(', Deux')) break
  }
  await expect(status).toHaveText(/, Deux$/)
  await picker(page).press('Enter')
  await draft(page).fill('Commentaire sur la cellule')
  await draft(page).press('Enter')
  await expect(page.getByTestId('submit-count')).toHaveText('2')
  expect(JSON.parse((await lastDraft.textContent())!).target.steps.at(-1)).toEqual({ tag: 'td', index: 2 })
  await expect(image).toHaveCount(1)
})

test('frames only the target when the surrounding layout contains private media', async ({ page }) => {
  const size = await pay(page).evaluate((target) => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('data-feedback-redact', '')
    canvas.width = 120
    canvas.height = 90
    canvas.style.display = 'block'
    const paint = canvas.getContext('2d')!
    paint.fillStyle = '#ff00ff'
    paint.fillRect(0, 0, canvas.width, canvas.height)
    target.before(canvas)
    const { width, height } = target.getBoundingClientRect()
    return { width, height }
  })

  await launcher(page).click()
  await pickByMouse(page, pay(page))
  await draft(page).fill('Commentaire sur le bouton.')
  await draft(page).press('Enter')
  const capture = page.getByRole('region', { name: 'Captures reçues' }).getByRole('img')
  const result = await capture.evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const paint = canvas.getContext('2d')!
    paint.drawImage(image, 0, 0)
    const x = Math.round(canvas.width / 2)
    const outline = Array.from(paint.getImageData(x, 1, 1, 1).data)
    const interior = Array.from(paint.getImageData(x, 4, 1, 1).data)
    return { width: canvas.width, height: canvas.height, outline, interior }
  })
  expect(Math.abs(result.width - size.width)).toBeLessThan(1)
  expect(Math.abs(result.height - size.height)).toBeLessThan(1)
  expect(result.outline).toEqual([0, 111, 234, 255])
  expect(result.interior).toEqual([116, 60, 44, 255])
})

test('submits without a capture when the selected scope inherits contenteditable', async ({ page }) => {
  await pay(page).evaluate((target) => {
    target.closest('[data-feedback-capture]')!.insertAdjacentHTML('beforebegin', `
      <div contenteditable="true"><div><span data-feedback-id="editable-child">Texte privé</span></div></div>
    `)
  })
  await launcher(page).click()
  await pickByMouse(page, page.getByText('Texte privé', { exact: true }))
  await draft(page).fill('Commentaire sur le texte.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await expect(page.getByRole('region', { name: 'Captures reçues' })).toHaveCount(0)
})

test('submits the comment when PNG encoding fails', async ({ page }) => {
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null)
  })
  await launcher(page).click()
  await pickByMouse(page, pay(page))
  await draft(page).fill('Un retour utilisable sans capture.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await expect(page.getByRole('region', { name: 'Captures reçues' })).toHaveCount(0)
})

test('C2/C3 selects the SVG’s button and intercepts both payment and link navigation', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Consulter les modalités de livraison' })
  const initialUrl = page.url()
  await expect(launcher(page)).toHaveCSS('width', '44px')
  await expect(launcher(page)).toHaveCSS('height', '44px')
  await launcher(page).click()

  const original = await bounds(pay(page))
  const icon = await center(pay(page).locator('svg rect'))
  await page.mouse.move(icon.x, icon.y)
  // The outline is deliberately hidden from assistive technology.
  await expect.poll(() => page.locator('.rfw-inspector-outline').boundingBox()).toEqual(original)
  await page.mouse.click(icon.x, icon.y)
  await expect(draft(page)).toBeFocused()
  await expect(page.getByTestId('payment-count')).toHaveText('0')
  await draft(page).fill('  Rendre le bouton plus explicite.')
  await draft(page).press('End')
  await draft(page).press('Shift+Enter')
  await page.keyboard.insertText('Ajouter le montant.  ')
  await expect(page.getByTestId('submit-count')).toHaveText('0')
  await draft(page).press('Enter')
  await expect(editor(page)).toHaveCount(0)
  await expect(pin(page, 1)).toBeVisible()
  expect(JSON.parse(await page.getByTestId('last-draft').textContent() ?? '')).toEqual({
    message: 'Rendre le bouton plus explicite.\nAjouter le montant.',
    pageKey: '/commande',
    target: { kind: 'feedback-id', value: 'checkout.pay' },
    bounds: original,
  })

  await pickByMouse(page, link)
  await expect(page).toHaveURL(initialUrl)
  await draft(page).press('Escape')
  await expect(editor(page)).toHaveCount(0)
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(launcher(page)).toBeFocused()
  await pay(page).click()
  await expect(page.getByTestId('payment-count')).toHaveText('1')
  await link.click()
  await expect(page).toHaveURL(/#livraison$/)

  const enabled = page.getByRole('checkbox', { name: 'Widget actif' })
  await enabled.uncheck()
  await expect(launcher(page)).toHaveCount(0)
  await pay(page).click()
  await expect(page.getByTestId('payment-count')).toHaveText('2')
  await enabled.check()
  await expect(launcher(page)).toBeVisible()
})

test('C4 preserves a failed draft, retries once, and ignores a late result after navigation', async ({ page }) => {
  const mode = page.getByLabel('Prochain envoi')
  const pageKey = page.getByLabel('Page du widget')
  const count = page.getByTestId('submit-count')
  const resolve = page.getByRole('button', { name: 'Résoudre l’envoi en attente' })
  await mode.selectOption('fail')
  await launcher(page).click()
  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('Le moyen de paiement manque.')
  await send(page).click()
  await expect(page.getByRole('alert')).toHaveText('L’envoi a échoué. Réessayez.')
  await expect(draft(page)).toHaveValue('Le moyen de paiement manque.')
  await expect(count).toHaveText('1')

  await mode.selectOption('hold')
  const sendPoint = await center(send(page))
  await page.mouse.dblclick(sendPoint.x, sendPoint.y)
  await expect(count).toHaveText('2')
  await expect(editor(page).getByRole('button', { name: 'Envoi en cours…' })).toBeDisabled()
  await resolve.click()
  await expect(pin(page, 1)).toBeVisible()

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('Ce retour appartient à la commande.')
  await send(page).click()
  await expect(count).toHaveText('3')
  await pageKey.selectOption('/confirmation')
  await expect(editor(page)).toHaveCount(0)
  await launcher(page).click()
  await expect(pin(page, 1)).toHaveCount(0)
  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('Nouveau brouillon sur la confirmation.')
  await resolve.click()
  await expect(draft(page)).toHaveValue('Nouveau brouillon sur la confirmation.')
  await expect(send(page)).toBeEnabled()
  await pageKey.selectOption('/commande')
  await launcher(page).click()
  await pin(page, 2).click()
  await expect(reader(page).getByRole('heading', { name: '2 commentaires' })).toBeVisible()
  await expect(reader(page).getByRole('listitem')).toHaveText([
    'Le moyen de paiement manque.',
    'Ce retour appartient à la commande.',
  ])
})

test('C5 groups live prop updates and tracks the unique payment key through DOM changes', async ({ page }) => {
  await page.getByRole('button', { name: 'Charger deux retours sur Payer' }).click()
  await launcher(page).click()
  await expect(pin(page, 2)).toHaveCount(1)
  await pin(page, 2).click()
  await expect(reader(page).getByRole('listitem')).toHaveText([
    'Le total est bien visible.',
    'Préciser les moyens de paiement acceptés.',
  ])

  // Mutate the host behind the active picker, just as an incoming update would.
  const remove = page.getByRole('button', { name: 'Retirer le premier retour' })
  await remove.evaluate((button: HTMLButtonElement) => button.click())
  await expect(reader(page).getByRole('listitem')).toHaveText(['Préciser les moyens de paiement acceptés.'])
  await page.getByRole('button', { name: 'Fermer les commentaires' }).press('Escape')
  await expect(pin(page, 1)).toBeFocused()

  const position = page.getByLabel('Position de Payer')
  const original = await bounds(pin(page, 1))
  await position.selectOption('moved')
  await expect.poll(async () => {
    const moved = await pin(page, 1).boundingBox()
    return moved !== null && moved.y < original.y
  }).toBe(true)
  await pin(page, 1).click()
  await expect(reader(page).getByRole('listitem')).toHaveText(['Préciser les moyens de paiement acceptés.'])
  await position.selectOption('absent')
  await expect(pin(page, 1)).toHaveCount(0)
  await expect(reader(page)).toHaveCount(0)
  await position.selectOption('original')
  await expect(pin(page, 1)).toBeVisible()
  await position.selectOption('duplicate')
  await expect(pin(page, 1)).toHaveCount(0)
  await position.selectOption('original')
  await expect(pin(page, 1)).toBeVisible()

  const pageKey = page.getByLabel('Page du widget')
  await pageKey.selectOption('/confirmation')
  await launcher(page).click()
  await expect(pin(page, 1)).toHaveCount(0)
  await pageKey.selectOption('/commande')
  await launcher(page).click()
  await expect(pin(page, 1)).toBeVisible()
  await remove.evaluate((button: HTMLButtonElement) => button.click())
  await expect(pin(page, 1)).toHaveCount(0)
})

test('edits with the keyboard and updates the marker count after each confirmed deletion', async ({ page }) => {
  await page.getByRole('button', { name: 'Charger deux retours sur Payer' }).click()
  await launcher(page).click()
  await pin(page, 2).click()

  const firstComment = reader(page).getByRole('listitem').filter({ hasText: 'Le total est bien visible.' })
  await firstComment.getByRole('button', { name: 'Modifier le commentaire' }).click()
  const editField = reader(page).getByRole('textbox', { name: 'Modifier le commentaire' })
  await expect(editField).toBeFocused()
  await expect(editField).toHaveValue('Le total est bien visible.')
  await editField.fill('Le total est clair.')
  await editField.press('End')
  await editField.press('Shift+Enter')
  await page.keyboard.insertText('Ajouter le détail de la TVA.')
  await expect(editField).toHaveValue('Le total est clair.\nAjouter le détail de la TVA.')
  await editField.press('Enter')
  await expect(editField).toHaveCount(0)
  await expect(reader(page).getByText('Ajouter le détail de la TVA.', { exact: false })).toBeVisible()

  const updatedComment = reader(page).getByRole('listitem').filter({ hasText: 'Le total est clair.' })
  await updatedComment.getByRole('button', { name: 'Supprimer le commentaire' }).click()
  await expect(updatedComment.getByRole('button', { name: 'Annuler' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(pin(page, 2)).toBeVisible()
  await expect(updatedComment.getByRole('button', { name: 'Supprimer le commentaire' })).toBeFocused()
  await updatedComment.getByRole('button', { name: 'Supprimer le commentaire' }).click()
  await updatedComment.getByRole('button', { name: 'Confirmer la suppression' }).click()
  await expect(pin(page, 1)).toBeVisible()
  await expect(reader(page).getByRole('listitem')).toHaveCount(1)

  await reader(page).getByRole('button', { name: 'Supprimer le commentaire' }).click()
  await reader(page).getByRole('button', { name: 'Confirmer la suppression' }).click()
  await expect(reader(page)).toHaveCount(0)
  await expect(pin(page, 1)).toHaveCount(0)
  await expect(exit(page)).toBeFocused()
})

test('C3 supports keyboard selection and restores launcher focus', async ({ page }) => {
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeFocused()
  const announcement = page.getByRole('status').filter({ hasText: /^Cible \d+ sur \d+, / })
  for (let index = 1; index <= 35; index++) {
    await page.keyboard.press('ArrowDown')
    await expect(announcement).toHaveText(new RegExp(`^Cible ${index} sur [0-9]+, `))
    if ((await announcement.textContent())?.endsWith(', Payer')) break
  }
  await expect(announcement).toHaveText(/^Cible \d+ sur \d+, Payer$/)
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
  await draft(page).fill('Retour saisi au clavier.')
  await page.keyboard.press('Escape')
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(launcher(page)).toBeFocused()
  await expect(launcher(page)).toHaveCSS('outline-style', 'solid')
  await expect(page.getByTestId('submit-count')).toHaveText('0')
})

test('keyboard selection skips the inert background behind an active surface', async ({ page }) => {
  await page.evaluate(() => {
    document.getElementById('root')!.inert = true
    document.body.insertAdjacentHTML('beforeend', `
      <section inert><button type="button">Action indisponible</button></section>
      <button type="button" style="position: fixed; top: 20px; left: 20px">Action disponible</button>
    `)
  })
  await launcher(page).click()
  await expect(picker(page)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const announcement = page.getByRole('status').filter({ hasText: /^Cible \d+ sur \d+, / })
  await expect(announcement).toHaveText('Cible 1 sur 1, Action disponible')
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
})

test.describe('375 px touch viewport', () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })

  test('C3/C6 keeps the clipped nested marker and edge panels usable during touch and keyboard input', async ({ page, context }) => {
    await page.getByRole('button', { name: 'Charger un retour sur Colissimo' }).click()
    await page.evaluate(() => window.scrollTo(0, 0))
    await launcher(page).tap()
    const scrollArea = page.getByLabel('Options de livraison')
    const marker = pin(page, 1)
    await expectInViewport(marker)

    // CDP generates real touch pointer events for a drag in Chromium.
    const session = await context.newCDPSession(page)
    const region = await bounds(scrollArea)
    const x = Math.round(region.x + 35)
    const y = Math.round(region.y + 110)
    const initial = await bounds(marker)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 18 }] })
    await expect.poll(() => scrollArea.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
    await expect.poll(async () => (await bounds(marker)).y).toBeLessThan(initial.y)
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 125 }] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
    await expect(editor(page)).toHaveCount(0)
    await expect(marker).toHaveCount(0)

    await scrollArea.evaluate((node) => { node.scrollTop = 0 })
    await expectInViewport(marker)
    await expect(picker(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(marker).toBeFocused()
    await page.keyboard.press('Enter')
    await expectInViewport(reader(page))
    await expect(reader(page).getByRole('listitem')).toHaveText('Ajouter une estimation de livraison pour les zones rurales.')
    await expect(page.getByRole('button', { name: 'Fermer les commentaires' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(marker).toBeFocused()

    const target = await center(pay(page).locator('svg'))
    await page.touchscreen.tap(target.x, target.y)
    await expect(draft(page)).toBeFocused()
    await draft(page).fill('Ce contrôle reste lisible sur mobile.')
    await expectInViewport(editor(page))
    await expectInViewport(send(page))
    await expectInViewport(page.getByRole('button', { name: 'Annuler' }))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
    await send(page).tap()
    await expect(editor(page)).toHaveCount(0)
    await expect(pin(page, 1)).toHaveCount(2)
    await expect(page.getByTestId('payment-count')).toHaveText('0')
  })
})

test('keyboard focus is visible and Escape respects host focus and pending drafts', async ({ page }) => {
  const host = pay(page)
  await host.evaluate((button) => {
    let escapes = 0
    button.addEventListener('keydown', (event) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape' && !event.defaultPrevented) {
        button.setAttribute('data-host-escapes', String(++escapes))
      }
    })
  })
  await page.getByLabel('Prochain envoi').selectOption('hold')
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeFocused()
  await expect.poll(() => picker(page).evaluate((node) => {
    const style = getComputedStyle(node)
    return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      && parseFloat(style.outlineOffset) < 0) || style.boxShadow.includes('inset')
  })).toBe(true)

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('Un commentaire à abandonner.')
  await host.focus()
  await expect(host).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(host).toHaveAttribute('data-host-escapes', '1')
  await expect(draft(page)).toHaveValue('Un commentaire à abandonner.')
  await draft(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor(page)).toHaveCount(0)
  await expect(exit(page)).toBeFocused()
  await expect(page.getByTestId('submit-count')).toHaveText('0')

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('Un commentaire en attente.')
  await send(page).click()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await host.focus()
  await expect(host).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(host).toHaveAttribute('data-host-escapes', '2')
  await expect(draft(page)).toHaveValue('Un commentaire en attente.')
  await expect(editor(page).getByRole('button', { name: 'Envoi en cours…' })).toBeDisabled()
  await draft(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(draft(page)).toHaveValue('Un commentaire en attente.')
  await expect(editor(page).getByRole('button', { name: 'Envoi en cours…' })).toBeDisabled()
  await host.focus()
  await page.getByRole('button', { name: 'Résoudre l’envoi en attente' }).dispatchEvent('click')
  await expect(editor(page)).toHaveCount(0)
  await expect(host).toBeFocused()
  await expect(pin(page, 1)).toBeVisible()
})

test('keyboard and pointer both select a visible fixed target outside a clipping ancestor', async ({ page }) => {
  await page.evaluate(() => {
    const wrapper = document.createElement('div')
    wrapper.setAttribute('aria-label', 'Zone rognée')
    wrapper.style.cssText = 'overflow:hidden;width:140px;height:14px'
    const clipped = document.createElement('button')
    clipped.textContent = 'Bouton rogné'
    clipped.style.marginTop = '24px'
    const fixed = document.createElement('button')
    fixed.textContent = 'Bouton fixe visible'
    fixed.setAttribute('data-feedback-id', 'visible-fixed')
    fixed.style.cssText = 'position:fixed;left:20px;top:104px;z-index:1000'
    wrapper.append(clipped, fixed)
    document.body.prepend(wrapper)
  })
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Cible 1 sur \d+, Zone rognée$/)).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Cible 2 sur \d+, Bouton fixe visible$/)).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
  await draft(page).fill('Cible fixe choisie au clavier.')
  await send(page).click()
  await expect(pin(page, 1)).toBeVisible()
  expect(JSON.parse(await page.getByTestId('last-draft').textContent() ?? '').target).toEqual({
    kind: 'feedback-id', value: 'visible-fixed',
  })
  // The pin covers this narrow target until the picker closes and the comment is removed.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Retirer le premier retour' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await launcher(page).click()
  await pickByMouse(page, page.getByRole('button', { name: 'Bouton fixe visible' }))
  await draft(page).fill('Même cible choisie à la souris.')
  await send(page).click()
  await expect(pin(page, 1)).toBeVisible()
  expect(JSON.parse(await page.getByTestId('last-draft').textContent() ?? '').target).toEqual({
    kind: 'feedback-id', value: 'visible-fixed',
  })
})

test.describe('pointer regression cases', () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })

  test('taps can read adjacent narrow targets and a launcher-aligned target independently', async ({ page }) => {
    await page.evaluate(() => {
      for (let index = 0; index < 3; index++) {
        const button = document.createElement('button')
        button.setAttribute('aria-label', `Cible de recette ${index + 1}`)
        button.setAttribute('data-feedback-id', `collision-${index + 1}`)
        button.style.cssText = `position:fixed;z-index:1000;top:24px;left:${24 + 86 * index}px;width:12px;height:24px;padding:0`
        document.body.append(button)
      }
    })
    await launcher(page).tap()
    for (let index = 1; index <= 3; index++) {
      const target = page.getByRole('button', { name: `Cible de recette ${index}` })
      const { x, y } = await center(target)
      await page.touchscreen.tap(x, y)
      await expect(draft(page)).toBeFocused()
      await draft(page).fill(`Commentaire de la cible ${index}`)
      await send(page).tap()
      await expect(editor(page)).toHaveCount(0)
      await expect(pin(page, 1)).toHaveCount(index)
    }

    const markers = pin(page, 1)
    const formerLastBox = await bounds(markers.nth(2))
    const launcherBox = await bounds(exit(page))
    await page.evaluate(({ x, y, width, height }) => {
      const targets = document.querySelectorAll<HTMLButtonElement>('[data-feedback-id^="collision-"]')
      targets[0].style.left = '0'
      targets[1].style.left = '12px'
      Object.assign(targets[2].style, {
        left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`,
      })
    }, launcherBox)

    await expect.poll(() => markers.nth(2).boundingBox()).not.toEqual(formerLastBox)
    await expect(markers).toHaveCount(3)
    const read = new Set<string>()
    for (let index = 0; index < 3; index++) {
      await markers.nth(index).tap()
      const message = reader(page).getByRole('listitem')
      await expect(message).toBeVisible()
      read.add(await message.innerText())
      await reader(page).getByRole('button', { name: 'Fermer les commentaires' }).tap()
    }
    expect([...read].sort()).toEqual([
      'Commentaire de la cible 1',
      'Commentaire de la cible 2',
      'Commentaire de la cible 3',
    ])
    await exit(page).tap()
    await expect(launcher(page)).toBeVisible()
  })

  test('smooth nested containers consume wheel and touch deltas before forwarding the remainder', async ({ page, context }) => {
    await page.evaluate(() => {
      const outer = document.createElement('div')
      outer.id = 'smooth-outer'
      outer.style.cssText = 'position:fixed;z-index:1000;top:96px;left:24px;width:240px;height:220px;overflow:auto;scroll-behavior:smooth;background:white'
      const inner = document.createElement('div')
      inner.id = 'smooth-inner'
      inner.style.cssText = 'height:150px;overflow:auto;scroll-behavior:smooth;background:linen'
      const content = document.createElement('div')
      content.style.height = '250px'
      const tail = document.createElement('div')
      tail.style.height = '300px'
      inner.append(content)
      outer.append(inner, tail)
      document.body.append(outer)
    })
    await launcher(page).tap()

    const scrolls = () => page.evaluate(() => ({
      inner: document.getElementById('smooth-inner')?.scrollTop,
      outer: document.getElementById('smooth-outer')?.scrollTop,
    }))
    const { x, y } = await center(page.locator('#smooth-inner'))
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, 35)
    await expect.poll(scrolls).toEqual({ inner: 35, outer: 0 })
    await page.mouse.wheel(0, 80)
    await expect.poll(scrolls).toEqual({ inner: 100, outer: 15 })

    await page.evaluate(() => {
      for (const id of ['smooth-inner', 'smooth-outer']) {
        document.getElementById(id)?.scrollTo({ top: 0, behavior: 'instant' })
      }
    })
    const session = await context.newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 35 }] })
    await expect.poll(scrolls).toEqual({ inner: 35, outer: 0 })
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 115 }] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
    await expect.poll(scrolls).toEqual({ inner: 100, outer: 15 })
    await expect(editor(page)).toHaveCount(0)
  })
})
