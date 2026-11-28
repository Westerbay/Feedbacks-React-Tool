// @vitest-environment node

import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { FeedbackWidget } from '../../src/index.js'

it.each([true, false])('renders no server markup with enabled=%s', (enabled) => {
  expect(renderToString(
    <FeedbackWidget enabled={enabled} feedbacks={[]} onSubmit={vi.fn()} />,
  )).toBe('')
})
