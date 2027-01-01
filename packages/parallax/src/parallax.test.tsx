import * as React from 'react'
import { render } from 'vitest-browser-react'

import { Parallax, ParallaxLayer, IParallax } from './index'

// Parallax derives everything from the container's clientHeight, so each test
// renders inside a positioned, fixed-size wrapper to pin `space` deterministically.
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <div style={{ position: 'relative', width: 400, height: 500 }}>
    {children}
  </div>
)

describe('Parallax', () => {
  it('exposes the documented IParallax imperative handle', async () => {
    const ref = React.createRef<IParallax>()
    await render(
      <Wrapper>
        <Parallax pages={3} ref={ref}>
          <ParallaxLayer offset={0} />
        </Parallax>
      </Wrapper>
    )

    const api = ref.current!
    expect(typeof api.scrollTo).toBe('function')
    expect(typeof api.update).toBe('function')
    expect(typeof api.stop).toBe('function')
    expect(api.layers).toBeInstanceOf(Set)
    expect(api.controller).toBeTruthy()
    expect(api.container.current).toBeTruthy()
    expect(api.content.current).toBeTruthy()
    expect(api.horizontal).toBe(false)
  })

  it('scrollTo() animates the container to the given page offset', async () => {
    const ref = React.createRef<IParallax>()
    const { getByTestId } = await render(
      <Wrapper>
        <Parallax pages={3} ref={ref} data-testid="container">
          <ParallaxLayer offset={0} />
        </Parallax>
      </Wrapper>
    )
    const container = getByTestId('container').element() as HTMLElement

    // space == clientHeight == 500, so page 1 sits at scrollTop 500.
    expect(ref.current!.space).toBe(500)
    ref.current!.scrollTo(1)
    await global.advanceUntilIdle()

    expect(container.scrollTop).toBeCloseTo(500, 0)
  })

  it.each([false, true])(
    'snaps to pages independently of moving layers (horizontal: %s)',
    async horizontal => {
      const ref = React.createRef<IParallax>()
      await render(
        <Wrapper>
          <Parallax
            pages={2.5}
            ref={ref}
            horizontal={horizontal}
            scrollSnapType="mandatory"
          >
            <ParallaxLayer offset={1} speed={0.75} />
          </Parallax>
        </Wrapper>
      )
      const el = ref.current!.container.current as HTMLElement
      const axis = horizontal ? 'scrollLeft' : 'scrollTop'
      const size = horizontal ? el.clientWidth : el.clientHeight

      el[axis] = size * 0.7
      expect(el[axis]).toBe(size)
      el[axis] = size * 2
      expect(el[axis]).toBe(size * 1.5)
      el[axis] = size * 0.2
      expect(el[axis]).toBe(0)
    }
  )

  it('lets scrollTo animate between pages, then resumes snapping', async () => {
    const ref = React.createRef<IParallax>()
    await render(
      <Wrapper>
        <Parallax pages={3} ref={ref} scrollSnapType="mandatory">
          <ParallaxLayer />
        </Parallax>
      </Wrapper>
    )
    const el = ref.current!.container.current as HTMLElement

    ref.current!.scrollTo(2)
    await global.advance(3)
    expect(el.scrollTop).toBeGreaterThan(0)
    expect(el.scrollTop).toBeLessThan(500)
    await global.advanceUntilIdle()
    expect(el.scrollTop).toBe(1000)

    el.scrollTop = 350
    expect(el.scrollTop).toBe(500)
  })

  it('restores snapping when a second scroll is interrupted', async () => {
    const ref = React.createRef<IParallax>()
    await render(
      <Wrapper>
        <Parallax pages={3} ref={ref} scrollSnapType="mandatory">
          <ParallaxLayer />
        </Parallax>
      </Wrapper>
    )
    const api = ref.current!
    const el = api.container.current as HTMLElement
    api.scrollTo(1)
    await global.advance(3)
    api.scrollTo(2)
    await global.advance(3)
    expect(el.scrollTop).toBeGreaterThan(0)
    expect(el.scrollTop).toBeLessThan(500)

    api.stop()
    await global.advanceUntilIdle()
    el.scrollTop = 350
    expect(el.scrollTop).toBe(500)
  })

  it('only snaps when requested and scrolling is enabled', async () => {
    const ref = React.createRef<IParallax>()
    const view = (snap?: 'proximity', enabled = true) => (
      <Wrapper>
        <Parallax pages={3} ref={ref} scrollSnapType={snap} enabled={enabled}>
          <ParallaxLayer offset={1} />
        </Parallax>
      </Wrapper>
    )
    const { rerender } = await render(view())
    const el = ref.current!.container.current as HTMLElement
    el.scrollTop = 490
    expect(el.scrollTop).toBe(490)

    await rerender(view('proximity'))
    el.scrollTop = 490
    expect(el.scrollTop).toBe(500)

    await rerender(view('proximity', false))
    el.scrollTop = 490
    expect(el.scrollTop).toBe(490)
  })

  it('sizes a layer by its `factor`', async () => {
    const { getByTestId } = await render(
      <Wrapper>
        <Parallax pages={3}>
          <ParallaxLayer offset={0} factor={2} data-testid="layer" />
        </Parallax>
      </Wrapper>
    )

    // A frame applies the immediate setHeight(space * factor) from update().
    await global.advance(2)

    const layer = getByTestId('layer').element() as HTMLElement
    // space (500) * factor (2) = 1000px tall.
    expect(layer.style.height).toBe('1000px')
  })
})
