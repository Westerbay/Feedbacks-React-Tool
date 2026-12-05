import { expect, test, type Locator, type Page } from '@playwright/test'

const launcher = (page: Page) => page.getByRole('button', { name: 'Open feedback mode' })
const exit = (page: Page) => page.getByRole('button', { name: 'Exit feedback mode' })
const picker = (page: Page) => page.getByRole('group', { name: /^Select an element/ })
const pay = (page: Page) => page.getByRole('button', { name: 'Pay', exact: true })
const editor = (page: Page) => page.getByRole('dialog', { name: 'New comment' })
const draft = (page: Page) => page.getByRole('textbox', { name: 'Add a comment' })
const send = (page: Page) => page.getByRole('button', { name: 'Send' })
const reader = (page: Page) => page.getByRole('dialog', { name: 'Comments' })
const pin = (page: Page, count: number) => page.getByRole('button', {
  name: count === 1 ? '1 comment' : `${count} comments`,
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
      <div data-feedback-redact style="background:#ff00ff;height:30px">Private information</div>
      <input value="Entered data" style="background:#ff00ff;height:30px;width:100%">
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
  const captures = page.getByRole('region', { name: 'Received screenshots' })
  await launcher(page).click()
  await pickByMouse(page, pay(page))
  await expect(editor(page).getByRole('img')).toHaveCount(0)
  await expect(captures).toHaveCount(0)
  await draft(page).fill('Make the payment more visible.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(captures.getByText('Make the payment more visible.')).toBeVisible()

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
  await draft(page).fill('Comment on the button.')
  await draft(page).press('Enter')
  const capture = page.getByRole('region', { name: 'Received screenshots' }).getByRole('img')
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
      <div contenteditable="true"><div><span data-feedback-id="editable-child">Private text</span></div></div>
    `)
  })
  await launcher(page).click()
  await pickByMouse(page, page.getByText('Private text', { exact: true }))
  await draft(page).fill('Comment on the text.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await expect(page.getByRole('region', { name: 'Received screenshots' })).toHaveCount(0)
})

test('submits the comment when PNG encoding fails', async ({ page }) => {
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null)
  })
  await launcher(page).click()
  await pickByMouse(page, pay(page))
  await draft(page).fill('Feedback that works without a screenshot.')
  await draft(page).press('Enter')
  await expect(pin(page, 1)).toBeVisible()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await expect(page.getByRole('region', { name: 'Received screenshots' })).toHaveCount(0)
})

test('C2/C3 selects the SVG’s button and intercepts both payment and link navigation', async ({ page }) => {
  const link = page.getByRole('link', { name: 'View delivery details' })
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
  await draft(page).fill('  Make the button clearer.')
  await draft(page).press('End')
  await draft(page).press('Shift+Enter')
  await page.keyboard.insertText('Add the amount.  ')
  await expect(page.getByTestId('submit-count')).toHaveText('0')
  await draft(page).press('Enter')
  await expect(editor(page)).toHaveCount(0)
  await expect(pin(page, 1)).toBeVisible()
  expect(JSON.parse(await page.getByTestId('last-draft').textContent() ?? '')).toEqual({
    message: 'Make the button clearer.\nAdd the amount.',
    pageKey: '/checkout',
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
  await expect(page).toHaveURL(/#delivery$/)

  const enabled = page.getByRole('checkbox', { name: 'Widget enabled' })
  await enabled.uncheck()
  await expect(launcher(page)).toHaveCount(0)
  await pay(page).click()
  await expect(page.getByTestId('payment-count')).toHaveText('2')
  await enabled.check()
  await expect(launcher(page)).toBeVisible()
})

test('C4 preserves a failed draft, retries once, and ignores a late result after navigation', async ({ page }) => {
  const mode = page.getByLabel('Next submission')
  const pageKey = page.getByLabel('Widget page')
  const count = page.getByTestId('submit-count')
  const resolve = page.getByRole('button', { name: 'Resolve pending submission' })
  await mode.selectOption('fail')
  await launcher(page).click()
  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('The payment method is missing.')
  await send(page).click()
  await expect(page.getByRole('alert')).toHaveText('Could not send the comment. Try again.')
  await expect(draft(page)).toHaveValue('The payment method is missing.')
  await expect(count).toHaveText('1')

  await mode.selectOption('hold')
  const sendPoint = await center(send(page))
  await page.mouse.dblclick(sendPoint.x, sendPoint.y)
  await expect(count).toHaveText('2')
  await expect(editor(page).getByRole('button', { name: 'Sending…' })).toBeDisabled()
  await resolve.click()
  await expect(pin(page, 1)).toBeVisible()

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('This feedback belongs to the checkout.')
  await send(page).click()
  await expect(count).toHaveText('3')
  await pageKey.selectOption('/confirmation')
  await expect(editor(page)).toHaveCount(0)
  await launcher(page).click()
  await expect(pin(page, 1)).toHaveCount(0)
  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('New draft on the confirmation page.')
  await resolve.click()
  await expect(draft(page)).toHaveValue('New draft on the confirmation page.')
  await expect(send(page)).toBeEnabled()
  await pageKey.selectOption('/checkout')
  await launcher(page).click()
  await pin(page, 2).click()
  await expect(reader(page).getByRole('heading', { name: '2 comments' })).toBeVisible()
  await expect(reader(page).getByRole('listitem')).toHaveText([
    'The payment method is missing.',
    'This feedback belongs to the checkout.',
  ])
})

test('C5 groups live prop updates and tracks the unique payment key through DOM changes', async ({ page }) => {
  await page.getByRole('button', { name: 'Load two comments on Pay' }).click()
  await launcher(page).click()
  await expect(pin(page, 2)).toHaveCount(1)
  await pin(page, 2).click()
  await expect(reader(page).getByRole('listitem')).toHaveText([
    'The total is clearly visible.',
    'Clarify the accepted payment methods.',
  ])

  // Mutate the host behind the active picker, just as an incoming update would.
  const remove = page.getByRole('button', { name: 'Remove the first comment' })
  await remove.evaluate((button: HTMLButtonElement) => button.click())
  await expect(reader(page).getByRole('listitem')).toHaveText(['Clarify the accepted payment methods.'])
  await page.getByRole('button', { name: 'Close comments' }).press('Escape')
  await expect(pin(page, 1)).toBeFocused()

  const position = page.getByLabel('Pay button position')
  const original = await bounds(pin(page, 1))
  await position.selectOption('moved')
  await expect.poll(async () => {
    const moved = await pin(page, 1).boundingBox()
    return moved !== null && moved.y < original.y
  }).toBe(true)
  await pin(page, 1).click()
  await expect(reader(page).getByRole('listitem')).toHaveText(['Clarify the accepted payment methods.'])
  await position.selectOption('absent')
  await expect(pin(page, 1)).toHaveCount(0)
  await expect(reader(page)).toHaveCount(0)
  await position.selectOption('original')
  await expect(pin(page, 1)).toBeVisible()
  await position.selectOption('duplicate')
  await expect(pin(page, 1)).toHaveCount(0)
  await position.selectOption('original')
  await expect(pin(page, 1)).toBeVisible()

  const pageKey = page.getByLabel('Widget page')
  await pageKey.selectOption('/confirmation')
  await launcher(page).click()
  await expect(pin(page, 1)).toHaveCount(0)
  await pageKey.selectOption('/checkout')
  await launcher(page).click()
  await expect(pin(page, 1)).toBeVisible()
  await remove.evaluate((button: HTMLButtonElement) => button.click())
  await expect(pin(page, 1)).toHaveCount(0)
})

test('edits with the keyboard and updates the marker count after each confirmed deletion', async ({ page }) => {
  await page.getByRole('button', { name: 'Load two comments on Pay' }).click()
  await launcher(page).click()
  await pin(page, 2).click()

  const firstComment = reader(page).getByRole('listitem').filter({ hasText: 'The total is clearly visible.' })
  await firstComment.getByRole('button', { name: 'Edit comment' }).click()
  const editField = reader(page).getByRole('textbox', { name: 'Edit comment' })
  await expect(editField).toBeFocused()
  await expect(editField).toHaveValue('The total is clearly visible.')
  await editField.fill('The total is clear.')
  await editField.press('End')
  await editField.press('Shift+Enter')
  await page.keyboard.insertText('Add a tax breakdown.')
  await expect(editField).toHaveValue('The total is clear.\nAdd a tax breakdown.')
  await editField.press('Enter')
  await expect(editField).toHaveCount(0)
  await expect(reader(page).getByText('Add a tax breakdown.', { exact: false })).toBeVisible()

  const updatedComment = reader(page).getByRole('listitem').filter({ hasText: 'The total is clear.' })
  await updatedComment.getByRole('button', { name: 'Delete comment' }).click()
  await expect(updatedComment.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(pin(page, 2)).toBeVisible()
  await expect(updatedComment.getByRole('button', { name: 'Delete comment' })).toBeFocused()
  await updatedComment.getByRole('button', { name: 'Delete comment' }).click()
  await updatedComment.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(pin(page, 1)).toBeVisible()
  await expect(reader(page).getByRole('listitem')).toHaveCount(1)

  await reader(page).getByRole('button', { name: 'Delete comment' }).click()
  await reader(page).getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(reader(page)).toHaveCount(0)
  await expect(pin(page, 1)).toHaveCount(0)
  await expect(exit(page)).toBeFocused()
})

test('C3 supports keyboard selection and restores launcher focus', async ({ page }) => {
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeFocused()
  const announcement = page.getByRole('status').filter({ hasText: /^Target \d+ of \d+, / })
  for (let index = 1; index <= 35; index++) {
    await page.keyboard.press('ArrowDown')
    await expect(announcement).toHaveText(new RegExp(`^Target ${index} of [0-9]+, `))
    if ((await announcement.textContent())?.endsWith(', Pay')) break
  }
  await expect(announcement).toHaveText(/^Target \d+ of \d+, Pay$/)
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
  await draft(page).fill('Feedback entered with the keyboard.')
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
      <button type="button" style="position: fixed; top: 20px; left: 20px">Available action</button>
    `)
  })
  await launcher(page).click()
  await expect(picker(page)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const announcement = page.getByRole('status').filter({ hasText: /^Target \d+ of \d+, / })
  await expect(announcement).toHaveText('Target 1 of 1, Available action')
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
})

test.describe('375 px touch viewport', () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true })

  test('C3/C6 keeps the clipped nested marker and edge panels usable during touch and keyboard input', async ({ page, context }) => {
    await page.getByRole('button', { name: 'Load one comment on standard delivery' }).click()
    await page.evaluate(() => window.scrollTo(0, 0))
    await launcher(page).tap()
    const scrollArea = page.getByLabel('Delivery options')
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
    await expect(reader(page).getByRole('listitem')).toHaveText('Add a delivery estimate for rural areas.')
    await expect(page.getByRole('button', { name: 'Close comments' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(marker).toBeFocused()

    const target = await center(pay(page).locator('svg'))
    await page.touchscreen.tap(target.x, target.y)
    await expect(draft(page)).toBeFocused()
    await draft(page).fill('This control remains readable on mobile.')
    await expectInViewport(editor(page))
    await expectInViewport(send(page))
    await expectInViewport(page.getByRole('button', { name: 'Cancel' }))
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
  await page.getByLabel('Next submission').selectOption('hold')
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeFocused()
  await expect.poll(() => picker(page).evaluate((node) => {
    const style = getComputedStyle(node)
    return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      && parseFloat(style.outlineOffset) < 0) || style.boxShadow.includes('inset')
  })).toBe(true)

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('A comment to discard.')
  await host.focus()
  await expect(host).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(host).toHaveAttribute('data-host-escapes', '1')
  await expect(draft(page)).toHaveValue('A comment to discard.')
  await draft(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(editor(page)).toHaveCount(0)
  await expect(exit(page)).toBeFocused()
  await expect(page.getByTestId('submit-count')).toHaveText('0')

  await pickByMouse(page, pay(page).locator('svg'))
  await draft(page).fill('A pending comment.')
  await send(page).click()
  await expect(page.getByTestId('submit-count')).toHaveText('1')
  await host.focus()
  await expect(host).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(host).toHaveAttribute('data-host-escapes', '2')
  await expect(draft(page)).toHaveValue('A pending comment.')
  await expect(editor(page).getByRole('button', { name: 'Sending…' })).toBeDisabled()
  await draft(page).focus()
  await page.keyboard.press('Shift+Tab')
  await expect(exit(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(draft(page)).toHaveValue('A pending comment.')
  await expect(editor(page).getByRole('button', { name: 'Sending…' })).toBeDisabled()
  await host.focus()
  await page.getByRole('button', { name: 'Resolve pending submission' }).dispatchEvent('click')
  await expect(editor(page)).toHaveCount(0)
  await expect(host).toBeFocused()
  await expect(pin(page, 1)).toBeVisible()
})

test('keyboard and pointer both select a visible fixed target outside a clipping ancestor', async ({ page }) => {
  await page.evaluate(() => {
    const wrapper = document.createElement('div')
    wrapper.setAttribute('aria-label', 'Clipped area')
    wrapper.style.cssText = 'overflow:hidden;width:140px;height:14px'
    const clipped = document.createElement('button')
    clipped.textContent = 'Clipped button'
    clipped.style.marginTop = '24px'
    const fixed = document.createElement('button')
    fixed.textContent = 'Visible fixed button'
    fixed.setAttribute('data-feedback-id', 'visible-fixed')
    fixed.style.cssText = 'position:fixed;left:20px;top:104px;z-index:1000'
    wrapper.append(clipped, fixed)
    document.body.prepend(wrapper)
  })
  await launcher(page).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Target 1 of \d+, Clipped area$/)).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Target 2 of \d+, Visible fixed button$/)).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(draft(page)).toBeFocused()
  await draft(page).fill('Fixed target selected with the keyboard.')
  await send(page).click()
  await expect(pin(page, 1)).toBeVisible()
  expect(JSON.parse(await page.getByTestId('last-draft').textContent() ?? '').target).toEqual({
    kind: 'feedback-id', value: 'visible-fixed',
  })
  // The pin covers this narrow target until the picker closes and the comment is removed.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Remove the first comment' }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await launcher(page).click()
  await pickByMouse(page, page.getByRole('button', { name: 'Visible fixed button' }))
  await draft(page).fill('Same target selected with the mouse.')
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
        button.setAttribute('aria-label', `QA target ${index + 1}`)
        button.setAttribute('data-feedback-id', `collision-${index + 1}`)
        button.style.cssText = `position:fixed;z-index:1000;top:24px;left:${24 + 86 * index}px;width:12px;height:24px;padding:0`
        document.body.append(button)
      }
    })
    await launcher(page).tap()
    for (let index = 1; index <= 3; index++) {
      const target = page.getByRole('button', { name: `QA target ${index}` })
      const { x, y } = await center(target)
      await page.touchscreen.tap(x, y)
      await expect(draft(page)).toBeFocused()
      await draft(page).fill(`Comment on target ${index}`)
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
      await reader(page).getByRole('button', { name: 'Close comments' }).tap()
    }
    expect([...read].sort()).toEqual([
      'Comment on target 1',
      'Comment on target 2',
      'Comment on target 3',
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
