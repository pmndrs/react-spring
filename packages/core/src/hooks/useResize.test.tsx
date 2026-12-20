import * as React from 'react'
import { render } from 'vitest-browser-react'

import { SpringValue } from '../SpringValue'
import { useResize } from './useResize'

// With a container, `useResize` reports size via `ResizeObserver`, whose
// callbacks fire on the browser's own schedule (real timers) and so cannot be
// driven deterministically alongside mock-raf spring stepping. Without one it
// measures the window, which these tests can stub.
describe('useResize', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns width and height springs set to the window size on mount', async () => {
    vi.stubGlobal('innerWidth', 320)
    vi.stubGlobal('innerHeight', 480)

    let values: any
    const Comp = () => {
      values = useResize({})
      return null
    }
    await render(<Comp />)
    await global.advance()

    expect(values.width).toBeInstanceOf(SpringValue)
    expect(values.height).toBeInstanceOf(SpringValue)
    expect(values.width.get()).toBe(320)
    expect(values.height.get()).toBe(480)
  })

  it('stops its springs on unmount', async () => {
    let values: any
    const Comp = () => {
      values = useResize({})
      return null
    }
    const screen = await render(<Comp />)

    // Unmount runs the cleanup, which stops every spring it owns.
    screen.unmount()
    expect(values.width.idle).toBe(true)
    expect(values.height.idle).toBe(true)
  })
})
