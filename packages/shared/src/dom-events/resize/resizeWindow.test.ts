import { resizeWindow } from './resizeWindow'

describe('resizeWindow', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports the current window size as soon as a callback subscribes', () => {
    vi.stubGlobal('innerWidth', 320)
    vi.stubGlobal('innerHeight', 480)

    const callback = vi.fn()
    const cleanup = resizeWindow(callback)

    try {
      expect(callback).toHaveBeenCalledTimes(1)
      expect(callback).toHaveBeenCalledWith({ width: 320, height: 480 })
    } finally {
      cleanup()
    }
  })

  it('keeps reporting window resizes until cleanup', () => {
    vi.stubGlobal('innerWidth', 320)
    vi.stubGlobal('innerHeight', 480)

    const callback = vi.fn()
    const cleanup = resizeWindow(callback)
    callback.mockClear()

    vi.stubGlobal('innerWidth', 640)
    window.dispatchEvent(new Event('resize'))
    expect(callback).toHaveBeenCalledWith({ width: 640, height: 480 })

    cleanup()
    callback.mockClear()
    window.dispatchEvent(new Event('resize'))
    expect(callback).not.toHaveBeenCalled()
  })
})
