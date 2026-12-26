import * as React from 'react'
import { forwardRef } from 'react'
import { render } from 'vitest-browser-react'
import createMockRaf, { MockRaf } from '@react-spring/mock-raf'
import {
  FluidValue,
  Globals,
  callFluidObservers,
  getFluidObservers,
} from '@react-spring/shared'
import { SpringValue, Animatable, useSpring } from '@react-spring/core'

import { a } from './index'

let mockRaf: MockRaf
beforeEach(() => {
  mockRaf = createMockRaf()
  Globals.assign({
    now: mockRaf.now,
    requestAnimationFrame: mockRaf.raf,
  })
})

describe('animated component', () => {
  it('creates an HTML element from a tag name', async () => {
    const AnimatedH1 = a('h1')
    const { getByTitle } = await render(
      <AnimatedH1 title="Foo" style={{ color: 'red' }}>
        Bar
      </AnimatedH1>
    )
    expect(getByTitle('Foo').element()).toBeTruthy()
  })
  it('wraps a component', async () => {
    const Name = forwardRef<
      HTMLHeadingElement,
      { name: string; other: string; children: React.ReactNode }
    >((props, ref) => (
      <h2 title={props.name} ref={ref}>
        {props.children}
      </h2>
    ))
    const AnimatedName = a(Name)
    const child = spring('Animated Text')
    const name = spring('name')
    const { getByTitle } = await render(
      <AnimatedName name={name} other="test">
        {child}
      </AnimatedName>
    )
    const el = getByTitle('name').element() as HTMLElement
    expect(el).toBeTruthy()
    expect(el.textContent).toBe('Animated Text')
  })
  it('accepts Animated values in style prop', async () => {
    const opacity = spring(0)
    const { getByText } = await render(
      <a.div style={{ opacity, color: 'red' }}>Text</a.div>
    )
    const div = getByText('Text').element() as HTMLElement
    expect(div).toBeTruthy()
    expect(div.style.opacity).toBe('0')
    opacity.set(1)
    mockRaf.step()
    expect(div.style.opacity).toBe('1')
  })
  it('accepts Animated values in custom style prop', async () => {
    const Name = forwardRef<
      HTMLHeadingElement,
      { style: { color: string; opacity?: number }; children: React.ReactNode }
    >((props, ref) => (
      <h2 ref={ref} style={props.style}>
        {props.children}
      </h2>
    ))
    const AnimatedName = a(Name)
    const opacity = spring(0.5)
    const { getByText } = await render(
      <AnimatedName
        style={{
          opacity: opacity,
          color: 'red',
        }}
      >
        Text
      </AnimatedName>
    )
    const div = getByText('Text').element() as HTMLElement
    expect(div).toBeTruthy()
    expect(div.style.opacity).toBe('0.5')
    opacity.set(1)
    mockRaf.step()
    expect(div.style.opacity).toBe('1')
  })
  it('accepts scrollTop and scrollLeft properties', async () => {
    const scrollTop = spring(0)
    const { getByTestId } = await render(
      <a.div
        scrollTop={scrollTop}
        scrollLeft={0}
        style={{ height: 100, overflow: 'auto' }}
        data-testid="wrapper"
      >
        <div style={{ height: 200 }} />
      </a.div>
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.scrollTop).toBe(0)
    expect(wrapper.scrollLeft).toBe(0)
    scrollTop.set(20)
    mockRaf.step()
    expect(wrapper.scrollTop).toBe(20)
  })
  it('accepts the className property', async () => {
    const className = spring('test')
    const { getByTestId } = await render(
      <a.div className={className} data-testid="wrapper" />
    )
    expect(getByTestId('wrapper').element().className).toBe('test')
    className.set('new')
    mockRaf.step()
    expect(getByTestId('wrapper').element().className).toBe('new')
  })
  it('accepts x/y/z as style keys equivalent to `translate3d`transform function', async () => {
    const { getByTestId, rerender } = await render(
      <a.div style={{ x: 10 }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('translate3d(10px, 0px, 0px)')
    await rerender(<a.div style={{ y: '10%' }} data-testid="wrapper" />)
    expect(wrapper.style.transform).toBe('translate3d(0px, 10%, 0px)')
    await rerender(<a.div style={{ z: 0.3 }} data-testid="wrapper" />)
    expect(wrapper.style.transform).toBe('translate3d(0px, 0px, 0.3px)')
    await rerender(
      <a.div style={{ x: 10, y: '10%', z: 0.3 }} data-testid="wrapper" />
    )
    expect(wrapper.style.transform).toBe('translate3d(10px, 10%, 0.3px)')
  })
  it('accepts arrays for transform functions used as style keys', async () => {
    const { getByTestId } = await render(
      <a.div style={{ scale: [1, 2] }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('scale(1, 2)')
  })
  it('accepts Animated values or Animated arrays as attributes', async () => {
    const scale = spring(2)
    const translate = spring([10, 20] as const)
    const translate3d = [spring(30), spring(40), '50px'] as const
    const { getByTestId } = await render(
      <a.div style={{ scale, translate, translate3d }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe(
      'scale(2) translate(10px, 20px) translate3d(30px, 40px, 50px)'
    )
  })
  it('updates all values of Animated arrays', async () => {
    const translate3d = spring([10, 20, 30] as const)
    const { getByTestId } = await render(
      <a.div style={{ translate3d }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('translate3d(10px, 20px, 30px)')
    translate3d.set([11, 21, 31] as const)
    mockRaf.step()
    expect(wrapper.style.transform).toBe('translate3d(11px, 21px, 31px)')
  })
  it('sets default units to unit-less values passed as transform functions', async () => {
    const { getByTestId } = await render(
      <a.div
        style={{
          x: 10,
          scale: [1, 2],
          rotate: 30,
          skewX: 10,
          transform: 'translateX(10px)',
        }}
        data-testid="wrapper"
      />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe(
      'translate3d(10px, 0px, 0px) scale(1, 2) rotate(30deg) skewX(10deg) translateX(10px)'
    )
  })
  it('only applies default units to the fourth value of `rotate3d`', async () => {
    const { getByTestId } = await render(
      <a.div style={{ rotate3d: [1, 0, 0, 30] }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('rotate3d(1, 0, 0, 30deg)')
  })
  it('applies `transform:none` when identity transform is detected', async () => {
    const z = spring(0)
    const { getByTestId } = await render(
      <a.div
        style={{
          x: 0,
          y: '0px',
          z,
          scale: 1,
          skewX: 0,
          transformOrigin: 'bottom center',
          rotate3d: [1, 0, 0, '0deg'],
        }}
        data-testid="wrapper"
      />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('none')
  })
  it('does not treat custom spring keys that start with transform-function names as transforms', async () => {
    // Issue #1912: user-defined interpolation keys like `scale3dValue` or
    // `translateY_v2` were hijacked by the `^scale` / `^translate` prefix
    // match in `AnimatedStyle`, corrupting the composed `transform`.
    const scale3dValue = spring(0.5)
    const { getByTestId } = await render(
      <a.div
        style={
          {
            scale3dValue,
            transform: 'rotate(45deg)',
          } as React.CSSProperties
        }
        data-testid="wrapper"
      />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('rotate(45deg)')
  })
  it('preserves transform-style and transform-origin properties', async () => {
    const { getByTestId } = await render(
      <a.div
        style={{
          transformOrigin: 'bottom center',
          transformStyle: 'preserve-3d',
          transform: 'translateX(40px)',
          scale: [1, 2],
        }}
        data-testid="wrapper"
      />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transformOrigin).toBe('center bottom')
    expect(wrapper.style.transformStyle).toBe('preserve-3d')
    expect(wrapper.style.transform).toBe('translateX(40px) scale(1, 2)')
  })
  it('composes a `matrix` transform from an array of values', async () => {
    const { getByTestId } = await render(
      <a.div style={{ matrix: [1, 2, 3, 4, 5, 6] }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('matrix(1, 2, 3, 4, 5, 6)')
  })
  it('composes a `matrix3d` transform from an array of values', async () => {
    const { getByTestId } = await render(
      <a.div
        style={{
          matrix3d: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 20, 30, 1],
        }}
        data-testid="wrapper"
      />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe(
      'matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 20, 30, 1)'
    )
  })
  it('applies `deg` units to each value of a `skew` array', async () => {
    const { getByTestId } = await render(
      <a.div style={{ skew: [10, 20] }} data-testid="wrapper" />
    )
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    expect(wrapper.style.transform).toBe('skew(10deg, 20deg)')
  })
  it('sets CSS custom properties without appending a `px` unit', async () => {
    const size = spring(10)
    const { getByTestId } = await render(
      <a.div style={{ '--size': size } as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.style.getPropertyValue('--size')).toBe('10')
    size.set(20)
    mockRaf.step()
    expect(el.style.getPropertyValue('--size')).toBe('20')
  })
  it('does not append `px` to unitless SVG style props (strokeDashoffset)', async () => {
    const dashoffset = spring(10)
    const { getByTestId } = await render(
      <a.svg viewBox="0 0 100 100">
        <a.path
          d="M0 0 L100 100"
          style={{ strokeDashoffset: dashoffset }}
          data-testid="path"
        />
      </a.svg>
    )
    const path = getByTestId('path').element() as unknown as SVGPathElement
    expect(path.style.strokeDashoffset).toBe('10')
    dashoffset.set(25)
    mockRaf.step()
    expect(path.style.strokeDashoffset).toBe('25')
  })
})

describe('animated component attribute removal', () => {
  it('removes a boolean-style attribute when its animated value becomes undefined', async () => {
    const inert = new TestFluid<true | undefined>(true)
    const { getByTestId } = await render(
      <a.div inert={inert as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.hasAttribute('inert')).toBe(true)
    inert.set(undefined)
    mockRaf.step()
    expect(el.hasAttribute('inert')).toBe(false)
  })
  it('removes a generic attribute when its animated value becomes undefined', async () => {
    const value = new TestFluid<string | undefined>('bar')
    const { getByTestId } = await render(
      <a.div data-foo={value as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.getAttribute('data-foo')).toBe('bar')
    value.set(undefined)
    mockRaf.step()
    expect(el.hasAttribute('data-foo')).toBe(false)
  })
  it('removes the viewBox attribute when its animated value becomes undefined', async () => {
    const viewBox = new TestFluid<string | undefined>('0 0 100 100')
    const { getByTestId } = await render(
      <a.svg viewBox={viewBox as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as unknown as SVGSVGElement
    expect(el.getAttribute('viewBox')).toBe('0 0 100 100')
    viewBox.set(undefined)
    mockRaf.step()
    expect(el.hasAttribute('viewBox')).toBe(false)
  })
  it('removes the class attribute when className becomes undefined', async () => {
    const className = new TestFluid<string | undefined>('initial')
    const { getByTestId } = await render(
      <a.div className={className as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.getAttribute('class')).toBe('initial')
    className.set(undefined)
    mockRaf.step()
    expect(el.hasAttribute('class')).toBe(false)
  })
  it('clears textContent when children becomes undefined', async () => {
    const children = new TestFluid<string | undefined>('hello')
    const { getByTestId } = await render(
      <a.div data-testid="wrapper">{children as any}</a.div>
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.textContent).toBe('hello')
    children.set(undefined)
    mockRaf.step()
    expect(el.textContent).toBe('')
  })
  it('still applies defined falsy attribute values rather than removing them', async () => {
    const value = new TestFluid<string>('1')
    const { getByTestId } = await render(
      <a.div tabIndex={value as any} data-testid="wrapper" />
    )
    const el = getByTestId('wrapper').element() as HTMLElement
    expect(el.getAttribute('tabindex')).toBe('1')
    value.set('0')
    mockRaf.step()
    expect(el.getAttribute('tabindex')).toBe('0')
    expect(el.hasAttribute('tabindex')).toBe(true)
  })
})

describe('animated component lifecycle', () => {
  it('stops observing an animated value after it unmounts', async () => {
    const opacity = spring(0)
    const { unmount } = await render(
      <a.div style={{ opacity }} data-testid="wrapper" />
    )

    // While mounted, the animated node observes the spring.
    expect(getFluidObservers(opacity)?.size ?? 0).toBeGreaterThan(0)

    // Unmounting must detach that observer so the spring can be collected.
    unmount()
    expect(getFluidObservers(opacity)?.size ?? 0).toBe(0)
  })
})

describe('animated component re-render', () => {
  it('updates an attribute that renders its first value again', async () => {
    let move: (x: number) => void
    const Test = () => {
      const [, setCount] = React.useState(0)
      const [{ x }, api] = useSpring(() => ({ x: 0 }))
      move = to => {
        api.start({ x: to })
        setCount(count => count + 1)
      }
      const state = x.to(v => (v !== 0 && x.goal !== 0 ? 'open' : 'closed'))
      return <a.div data-testid="wrapper" data-state={state} />
    }
    const { getByTestId } = await render(<Test />)
    const wrapper = getByTestId('wrapper').element()

    await React.act(async () => move(100))
    mockRaf.step({ count: 200 })
    expect(wrapper.getAttribute('data-state')).toBe('open')

    await React.act(async () => move(0))
    mockRaf.step({ count: 200 })
    expect(wrapper.getAttribute('data-state')).toBe('closed')
  })

  it('applies a value set back to the first one while re-rendering', async () => {
    const opacity = spring(0)
    const Test = () => (
      <a.div data-testid="wrapper" style={{ opacity, color: 'red' }} />
    )
    const { getByTestId, rerender } = await render(<Test />)
    const wrapper = getByTestId('wrapper').element() as HTMLElement

    opacity.set(1)
    mockRaf.step()
    expect(wrapper.style.opacity).toBe('1')

    // Styles that are not animated belong to the renderer.
    wrapper.style.color = 'blue'

    opacity.set(0)
    await rerender(<Test />)
    mockRaf.step()
    expect(wrapper.style.opacity).toBe('0')
    expect(wrapper.style.color).toBe('blue')
  })

  it.each([
    ['a static value', () => 0],
    ['another spring', () => spring(0)],
  ])('applies the first value again from %s', async (_, getZero) => {
    const value = spring(0)
    const Test = ({ value }: { value: any }) => (
      <a.div
        data-testid="wrapper"
        title={value}
        className={value}
        style={{ opacity: value }}
      >
        {value}
      </a.div>
    )
    const { getByTestId, rerender } = await render(<Test value={value} />)
    const wrapper = getByTestId('wrapper').element() as HTMLElement
    const read = () => [
      wrapper.title,
      wrapper.className,
      wrapper.style.opacity,
      wrapper.textContent,
    ]

    value.set(1)
    mockRaf.step()
    expect(read()).toEqual(['1', '1', '1', '1'])

    await rerender(<Test value={getZero()} />)
    expect(read()).toEqual(['0', '0', '0', '0'])
  })

  it.each([undefined, null])('clears its style when it is %s', async empty => {
    const opacity = spring(0)
    const Test = ({ style }: { style: any }) => (
      <a.div data-testid="wrapper" style={style} />
    )
    const { getByTestId, rerender } = await render(<Test style={{ opacity }} />)
    const wrapper = getByTestId('wrapper').element() as HTMLElement

    opacity.set(1)
    mockRaf.step()
    await rerender(<Test style={empty} />)
    expect(wrapper.style.opacity).toBe('')

    await rerender(<Test style={{ opacity }} />)
    expect(wrapper.style.opacity).toBe('1')
  })

  it('replaces animated text with an element', async () => {
    const text = spring('foo')
    const Test = ({ children }: { children: any }) => (
      <a.div data-testid="wrapper">{children}</a.div>
    )
    const { getByTestId, rerender } = await render(<Test>{text}</Test>)
    const wrapper = getByTestId('wrapper').element()

    text.set('bar')
    mockRaf.step()
    expect(wrapper.innerHTML).toBe('bar')

    await rerender(
      <Test>
        <b>baz</b>
      </Test>
    )
    expect(wrapper.innerHTML).toBe('<b>baz</b>')
  })

  it('applies a value that changes between render and commit', async () => {
    const value = spring(0)
    const Finish = () => {
      if (value.get() === 1) {
        value.set(2)
        mockRaf.step()
      }
      return null
    }
    const Test = () => (
      <>
        <a.div data-testid="wrapper" title={value as any} />
        <Finish />
      </>
    )
    const { getByTestId, rerender } = await render(<Test />)
    const wrapper = getByTestId('wrapper').element() as HTMLElement

    value.set(1)
    mockRaf.step()
    expect(wrapper.title).toBe('1')

    await rerender(<Test />)
    mockRaf.step()
    expect(wrapper.title).toBe('2')
  })

  it('only sets the scroll position again when its value changed', async () => {
    const Test = ({ scrollTop }: { scrollTop: any }) => (
      <a.div
        data-testid="wrapper"
        scrollTop={scrollTop}
        style={{ height: 50, overflow: 'auto' }}
      >
        <div style={{ height: 1000 }} />
      </a.div>
    )
    const first = spring(0)
    const { getByTestId, rerender } = await render(<Test scrollTop={first} />)
    const wrapper = getByTestId('wrapper').element()

    first.set(100)
    mockRaf.step()
    expect(wrapper.scrollTop).toBe(100)

    // The user scrolled after the animation.
    wrapper.scrollTop = 300
    await rerender(<Test scrollTop={first} />)
    expect(wrapper.scrollTop).toBe(300)

    first.set(150)
    mockRaf.step()
    const second = spring(20)
    await rerender(<Test scrollTop={second} />)
    expect(wrapper.scrollTop).toBe(20)

    wrapper.scrollTop = 300
    await rerender(<Test scrollTop={second} />)
    expect(wrapper.scrollTop).toBe(300)
  })

  it('ignores a wrapped component that no longer renders its element', async () => {
    const Box = a(
      forwardRef<HTMLDivElement, { hidden?: boolean; title: string }>(
        ({ hidden, title }, ref) =>
          hidden ? null : <div ref={ref} title={title} data-testid="box" />
      )
    )
    const title = spring('foo')
    const { getByTestId, rerender } = await render(<Box title={title as any} />)

    title.set('bar')
    mockRaf.step()
    expect((getByTestId('box').element() as HTMLElement).title).toBe('bar')

    title.set('foo')
    await rerender(<Box title={title as any} hidden />)
    expect(getByTestId('box').query()).toBeNull()

    await rerender(<Box title={title as any} />)
    expect((getByTestId('box').element() as HTMLElement).title).toBe('foo')
  })
})

function spring<T>(value: T): SpringValue<Animatable<T>> {
  return new SpringValue(value!)
}

class TestFluid<T> extends FluidValue<T> {
  constructor(private _value: T) {
    super()
  }
  protected get(): T {
    return this._value
  }
  set(next: T): void {
    this._value = next
    callFluidObservers(this, { type: 'change', parent: this })
  }
}
