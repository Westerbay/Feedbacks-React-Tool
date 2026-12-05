// @vitest-environment node

import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { FeedbackWidget } from '../../src/index.js'

it('can render an enabled widget without a browser or server markup', () => {
  expect(renderToString(
    <FeedbackWidget enabled feedbacks={[]} onSubmit={vi.fn()} />,
  )).toBe('')
})
