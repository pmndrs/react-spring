import * as React from 'react'
import { render } from 'vitest-browser-react'
import { toArray } from '@react-spring/shared'
import { TransitionFn, UseTransitionProps } from '../types'
import { useTransition } from './useTransition'
import { useSpring } from './useSpring'
import { useChain } from './useChain'
import { SpringRef } from '../SpringRef'
import { Controller } from '../Controller'
import type { SpringValue } from '../SpringValue'
import { renderWithFastRefresh } from '../../test/fastRefresh'
import { act } from 'react'

describe('useTransition', () => {
  let transition: TransitionFn
  let rendered: any[]

  afterEach(() => {
    result = undefined
  })

  // Call the "useTransition" hook and update local variables.
  const update = createUpdater(({ args }) => {
    transition = toArray(useTransition(...args))[0]
    rendered = transition((_, item) => item).props.children
    return null
  })

  it('unmounts after leave', async () => {
    const props = {
      from: { n: 0 },
      enter: { n: 1 },
      leave: { n: 0 },
    }

    await update(true, props)
    expect(rendered).toEqual([true])

    global.mockRaf.step()

    await update(false, props)
    expect(rendered).toEqual([true, false])

    await global.advanceUntilIdle()
    expect(rendered).toEqual([false])
  })

  describe('when "leave" is an array', () => {
    it('unmounts after leave', async () => {
      const props = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: [{ n: 0 }],
      }

      await update(true, props)
      expect(rendered).toEqual([true])

      global.mockRaf.step()

      await update(false, props)
      expect(rendered).toEqual([true, false])

      await global.advanceUntilIdle()
      expect(rendered).toEqual([false])
    })
  })

  describe('when "leave" is a function', () => {
    it('unmounts after leave', async () => {
      const props: UseTransitionProps = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: () => async next => {
          await next({ n: 0 })
        },
      }

      await update(true, props)
      expect(rendered).toEqual([true])

      global.mockRaf.step()

      await update(false, props)
      expect(rendered).toEqual([true, false])

      await global.advanceUntilIdle()
      expect(rendered).toEqual([false])
    })
  })

  describe('when "enter" is a function', () => {
    it('still has its "onRest" prop called', async () => {
      const onRest = vi.fn()
      await update(true, {
        from: { x: 0 },
        enter: () => ({
          x: 1,
          onRest,
        }),
      })

      await global.advanceUntilIdle()
      expect(onRest).toBeCalledTimes(1)
    })
  })

  describe('when "leave" is a no-op update', () => {
    it('still unmounts the transition', async () => {
      const props = {
        from: { t: 0 },
        enter: { t: 1 },
        leave: { t: 1 },
      }

      await update(true, props)
      expect(rendered).toEqual([true])
      await global.advanceUntilIdle()

      await update(false, props)
      expect(rendered).toEqual([true, false])

      await global.advanceUntilIdle()
      expect(rendered).toEqual([false])
    })
  })

  describe('when "keys" is null', () => {
    it('generates keys and reuses them for identical items', async () => {
      let keys: any[] = []
      const update = createUpdater(({ args }) => {
        const transition = toArray(useTransition(...args))[0]
        keys = []
        transition((_, _item, t) => {
          keys.push(t.key)
          return null
        })
        return null
      })

      const a = {}
      const b = {}
      const props = { keys: null, from: { n: 0 }, enter: { n: 1 } }

      await update([a], props)
      const [keyA] = keys
      expect(typeof keyA).toBe('number')

      await update([a, b], props)
      expect(keys[0]).toBe(keyA)
      expect(typeof keys[1]).toBe('number')
      expect(keys[1]).not.toBe(keyA)
    })
  })

  it('assign controllers to provided "ref"', async () => {
    const ref = SpringRef()
    const props = {
      ref,
    }
    const children = [<div key={1} />, <div key={2} />, <div key={3} />]

    await update(children, props)

    expect(ref.current).toHaveLength(3)

    testIsRef(ref)
  })

  it('returns a ref if the props argument is a function', async () => {
    let transRef: SpringRef | null = null
    const update = createUpdater(({ args }) => {
      const [transition, ref] = useTransition(...args)
      rendered = transition((_, item) => item).props.children
      transRef = ref
      return null
    })

    await update(true, () => ({
      from: { n: 0 },
      enter: { n: 1 },
      leave: { n: 0 },
    }))

    expect(rendered).toEqual([true])

    testIsRef(transRef)
  })

  // See https://github.com/pmndrs/react-spring/issues/2287
  it('auto-starts the enter animation when props is a function with deps', async () => {
    let enterSpring: any = null
    const update = createUpdater(({ args }) => {
      const transition = toArray(useTransition(...args))[0]
      transition(style => {
        enterSpring = style.n
        return null
      })
      return null
    })

    await update(
      true,
      () => ({
        from: { n: 0 },
        enter: { n: 1 },
        leave: { n: 0 },
      }),
      []
    )

    await global.advanceUntilIdle()

    expect(enterSpring.get()).toEqual(1)
  })

  // Guard for the #2287 fix: only the *internal* ref should auto-start. An
  // injected ref must keep deferring so manual/imperative control still works.
  // This is the inverse of the test above and locks issue #1944.
  it('defers the enter animation when an injected ref is provided', async () => {
    const ref = SpringRef()
    let enterSpring: any = null
    const update = createUpdater(({ args }) => {
      const transition = toArray(useTransition(...args))[0]
      transition(style => {
        enterSpring = style.n
        return null
      })
      return null
    })

    await update(true, {
      ref,
      from: { n: 0 },
      enter: { n: 1 },
      leave: { n: 0 },
    })

    // No `ref.start()` yet — the injected ref defers the enter animation.
    await global.advanceUntilIdle()
    expect(enterSpring.get()).toEqual(0)

    // ...and the ref still drives it imperatively.
    ref.start()
    await global.advanceUntilIdle()
    expect(enterSpring.get()).toEqual(1)
  })

  // Guard for the #2287 fix: `useChain` works by draining each controller's
  // queue and replaying it in order, which only happens when injected refs
  // defer (populate the queue). There was previously zero coverage for useChain.
  it('sequences a transition behind a spring with useChain', async () => {
    const springRef = SpringRef()
    const transRef = SpringRef()
    let enterSpring: any = null

    function Component() {
      useSpring({ ref: springRef, from: { x: 0 }, to: { x: 1 } })
      const transition = toArray(
        useTransition(true, {
          ref: transRef,
          from: { n: 0 },
          enter: { n: 1 },
          leave: { n: 0 },
        })
      )[0]
      transition(style => {
        enterSpring = style.n
        return null
      })
      useChain([springRef, transRef])
      return null
    }

    await render(<Component />)

    // While the spring is mid-flight, the chained transition stays at `from`.
    global.mockRaf.step()
    expect(enterSpring.get()).toEqual(0)

    // Once the chain reaches it, the transition animates to `enter`.
    await global.advanceUntilIdle()
    expect(enterSpring.get()).toEqual(1)
  })

  // Guard for the #2287 fix: injected-ref deferral must survive React
  // StrictMode's mount → unmount → remount cycle. This is the reattachment
  // behaviour `useTransition` adds on mount (#1890/#1944).
  it('keeps an injected ref deferred across a StrictMode double-mount', async () => {
    const ref = SpringRef()
    let enterSpring: any = null

    function Component() {
      const transition = toArray(
        useTransition(true, {
          ref,
          from: { n: 0 },
          enter: { n: 1 },
          leave: { n: 0 },
        })
      )[0]
      transition(style => {
        enterSpring = style.n
        return null
      })
      return null
    }

    await render(
      <React.StrictMode>
        <Component />
      </React.StrictMode>
    )

    // Deferred even after the simulated unmount/remount.
    await global.advanceUntilIdle()
    expect(enterSpring.get()).toEqual(0)

    // Controllers are still attached to the ref, which still drives them.
    expect(ref.current).toHaveLength(1)
    ref.start()
    await global.advanceUntilIdle()
    expect(enterSpring.get()).toEqual(1)
  })

  it('passes immediate through to payload', async () => {
    const props = {
      from: { n: 0 },
      enter: { n: 1 },
      leave: { n: 0 },
      immediate: true,
    }

    await update(true, props)

    transition(style => {
      expect(style.n.animation.immediate).toEqual(true)

      return null
    })
  })

  it('should allow items to leave before entering new items when exitBeforeEnter is true', async () => {
    const props = {
      from: { t: 0 },
      enter: { t: 1 },
      leave: { t: 1 },
      exitBeforeEnter: true,
    }

    await update(0, props)

    expect(rendered).toEqual([0])

    global.mockRaf.step()

    await update(1, props)

    global.mockRaf.step()

    expect(rendered).toEqual([0])

    await global.advanceUntilIdle()

    expect(rendered).toEqual([1])
  })

  it('keeps a panel mounted when it reopens during an exitBeforeEnter leave', async () => {
    let opacity!: SpringValue<number>
    function Panel({ open }: { open: boolean }) {
      const transition = useTransition(open, {
        from: { opacity: 0 },
        enter: { opacity: 1 },
        leave: { opacity: 0 },
        exitBeforeEnter: true,
      })
      return transition((style, visible, state) => {
        if (!visible) return null
        opacity = style.opacity
        return <div data-testid="panel" data-phase={state.phase} />
      })
    }

    const screen = await render(<Panel open />)
    await global.advanceUntilIdle()
    const panel = screen.getByTestId('panel')
    const node = panel.element()

    await screen.rerender(<Panel open={false} />)
    await global.advance(2)
    expect(node.getAttribute('data-phase')).toBe('leave')
    expect(opacity.get()).toBeLessThan(1)

    await screen.rerender(<Panel open />)
    expect(panel.query()).toBe(node)
    expect(node.getAttribute('data-phase')).toBe('enter')
    await global.advanceUntilIdle()
    expect(opacity.get()).toBe(1)

    await screen.rerender(<Panel open={false} />)
    await global.advanceUntilIdle()
    expect(panel.query()).toBeNull()
  })

  it.each([true, false])(
    'keeps a returning item mounted while another leaves (update: %s)',
    async withUpdate => {
      const entering: number[] = []
      function List({ items }: { items: number[] }) {
        const transition = useTransition(items, {
          from: { n: 0 },
          enter: (item: number) => ({
            n: 1,
            onProps: () => entering.push(item),
          }),
          update: withUpdate ? { n: 1 } : undefined,
          leave: { n: 0 },
          config: { duration: 240 },
          exitBeforeEnter: true,
        })
        return transition((_, item) => <div data-testid={String(item)} />)
      }

      const screen = await render(<List items={[1, 2]} />)
      await global.advanceUntilIdle()
      const first = screen.getByTestId('1')
      const node = first.element()
      entering.length = 0

      await screen.rerender(<List items={[3]} />)
      await global.advanceByTime(50)
      await screen.rerender(<List items={[1, 3]} />)
      expect(first.query()).toBe(node)
      await global.advanceByTime(16)
      await screen.rerender(<List items={[1, 3]} />)
      expect(first.query()).toBe(node)
      expect(screen.getByTestId('2').query()).toBeTruthy()
      expect(screen.getByTestId('3').query()).toBeNull()
      expect(entering).toEqual([1])

      await global.advanceUntilIdle()
      expect(first.query()).toBe(node)
      expect(screen.getByTestId('2').query()).toBeNull()
      expect(screen.getByTestId('3').query()).toBeTruthy()
      expect(entering).toEqual([1, 3])
    }
  )

  it('exposes phase === "leave" to the render fn during a normal leave', async () => {
    // Regression test for https://github.com/pmndrs/react-spring/issues/1654
    // The render function receives the transition state `t` as its third
    // argument; consumers read `t.phase` to branch on lifecycle.
    const phaseLog: string[] = []
    const update = createUpdater(({ args }) => {
      const t = toArray(useTransition(...args))[0] as TransitionFn
      rendered = t((_, item, state) => {
        phaseLog.push(`${item}:${state.phase}`)
        return item
      }).props.children
      return null
    })

    const props = {
      from: { n: 0 },
      enter: { n: 1 },
      leave: { n: 0 },
    }

    await update(true, props)
    await global.advanceUntilIdle()

    phaseLog.length = 0
    await update(false, props)
    await global.advanceUntilIdle()

    expect(phaseLog.some(entry => entry.endsWith(':leave'))).toBe(true)
  })

  describe('when a leaving item is stopped', () => {
    let ctrls: Map<any, Controller>
    const update = createUpdater(({ args }) => {
      const t = toArray(useTransition(...args))[0] as TransitionFn
      rendered = t((_, item, state) => {
        ctrls.set(item, state.ctrl)
        return item
      }).props.children
      return null
    })
    beforeEach(() => {
      ctrls = new Map()
    })

    it('unmounts it while it animates', async () => {
      const props = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: { n: 0 },
        config: { duration: 1000 },
      }
      await update(true, props)
      await global.advanceUntilIdle()

      await update(false, props)
      await global.advance(5)
      await act(async () => ctrls.get(true)!.stop())
      await global.advanceByTime(1000)

      expect(rendered).toEqual([false])
    })

    it('unmounts it during its leave delay', async () => {
      const props = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: { n: 0, delay: 500 },
        config: { duration: 1000 },
      }
      await update(true, props)
      await global.advanceUntilIdle()

      await update(false, props)
      await global.advance(5)
      await act(async () => ctrls.get(true)!.stop())
      await global.advanceByTime(1000)

      expect(rendered).toEqual([false])
    })
  })

  it('should work with both exitBeforeEnter and trail together', async () => {
    const props = {
      from: { t: 0 },
      enter: { t: 1 },
      leave: { t: 0 },
      exitBeforeEnter: true,
      trail: 100,
    }

    // Start with two items
    await update([0, 1], props)
    expect(rendered).toEqual([0, 1])

    global.mockRaf.step()

    // Replace with two new items - the old ones should leave first with trail
    await update([2, 3], props)

    global.mockRaf.step()

    // Old items should still be visible (leaving with trail)
    expect(rendered).toEqual([0, 1])

    // Wait for all leave animations to complete
    await global.advanceUntilIdle()

    // New items should now be visible
    expect(rendered).toEqual([2, 3])
  })

  describe('when "reverse" is true', () => {
    // Regression for https://github.com/pmndrs/react-spring/issues/1794 —
    // reverses the trail order so items can animate in forward on enter
    // and backward on leave by toggling `reverse` with caller state.
    it('reverses the trail order across leaving items', async () => {
      const leaveStart: number[] = []
      const props: UseTransitionProps<number> = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: item => ({
          n: 0,
          onStart: () => leaveStart.push(item),
        }),
        trail: 100,
        reverse: true,
      }

      await update([0, 1, 2], props)
      await global.advanceUntilIdle()

      await update([], props)

      global.mockRaf.step()
      expect(leaveStart).toEqual([2])

      await global.advanceByTime(100)
      expect(leaveStart).toEqual([2, 1])

      await global.advanceByTime(100)
      expect(leaveStart).toEqual([2, 1, 0])
    })

    it('keeps trail order forward when reverse is false (default)', async () => {
      const leaveStart: number[] = []
      const props: UseTransitionProps<number> = {
        from: { n: 0 },
        enter: { n: 1 },
        leave: item => ({
          n: 0,
          onStart: () => leaveStart.push(item),
        }),
        trail: 100,
      }

      await update([0, 1, 2], props)
      await global.advanceUntilIdle()

      await update([], props)

      global.mockRaf.step()
      expect(leaveStart).toEqual([0])

      await global.advanceByTime(100)
      expect(leaveStart).toEqual([0, 1])

      await global.advanceByTime(100)
      expect(leaveStart).toEqual([0, 1, 2])
    })
  })
  describe('props functions', () => {
    it.each([
      ['factory', false, false],
      ['factory with deps', true, false],
      ['factory with injected ref', false, true],
    ] as const)('%s forwards lifecycle events', async (_, deps, injected) => {
      const onStart = vi.fn()
      const onChange = vi.fn()
      const onRest = vi.fn()
      const ref = SpringRef()
      function Component() {
        const props = () => ({
          from: { x: 0 },
          enter: { x: 1 },
          onStart,
          onChange,
          onRest,
          ...(injected ? { ref } : {}),
        })
        const transition = toArray(
          deps ? useTransition(true, props, []) : useTransition(true, props)
        )[0]
        transition(() => null)
        return null
      }
      await render(<Component />)
      if (injected) {
        await global.advanceUntilIdle()
        expect(ref.current[0].get().x).toBe(0)
        expect(onStart).not.toBeCalled()
        ref.start()
      }
      await global.advanceUntilIdle()
      expect(onChange.mock.lastCall?.[0].value.x).toBe(1)
      expect(onStart).toBeCalledTimes(1)
      expect(onChange).toBeCalled()
      expect(onRest).toBeCalledTimes(1)
      expect(onStart.mock.calls[0][2]).toBe(true)
    })

    it.each([
      ['implicit', undefined],
      ['false', false],
    ] as const)('%s defaults forward events', async (_, defaults) => {
      const onRest = vi.fn()
      function Component() {
        const transition = toArray(
          useTransition(true, () => ({
            from: { x: 0 },
            enter: { x: 1 },
            default: defaults,
            onRest,
          }))
        )[0]
        transition(() => null)
        return null
      }
      await render(<Component />)
      await global.advanceUntilIdle()
      expect(onRest).toBeCalledTimes(1)
    })

    it('forwards explicit default callbacks instead of top-level callbacks', async () => {
      const topLevel = vi.fn()
      const inherited = vi.fn()
      function Component() {
        const transition = toArray(
          useTransition(true, () => ({
            from: { x: 0 },
            enter: { x: 1 },
            default: { onRest: inherited },
            onRest: topLevel,
          }))
        )[0]
        transition(() => null)
        return null
      }
      await render(<Component />)
      await global.advanceUntilIdle()
      expect(inherited).toBeCalledTimes(1)
      expect(topLevel).not.toBeCalled()
    })

    it('applies inherited default configuration', async () => {
      const ref = SpringRef()
      function Component() {
        const transition = toArray(
          useTransition(true, () => ({
            ref,
            from: { x: 0 },
            enter: { x: 1 },
            default: { config: { duration: 123 } },
          }))
        )[0]
        transition(() => null)
        return null
      }
      await render(<Component />)
      ref.start()
      await global.advanceUntilIdle()
      expect(ref.current[0].springs.x.animation.config.duration).toBe(123)
      expect(ref.current[0].get().x).toBe(1)
    })

    it('forwards onProps, onPause and onResume', async () => {
      const ref = SpringRef()
      const onProps = vi.fn()
      const onPause = vi.fn()
      const onResume = vi.fn()
      function Component() {
        const transition = toArray(
          useTransition(true, () => ({
            ref,
            from: { x: 0 },
            enter: { x: 1 },
            onProps,
            onPause,
            onResume,
          }))
        )[0]
        transition(() => null)
        return null
      }
      await render(<Component />)
      ref.start()
      expect(onProps).toBeCalled()
      ref.pause()
      expect(onPause).toBeCalledTimes(1)
      ref.resume()
      expect(onResume).toBeCalledTimes(1)
      await global.advanceUntilIdle()
      expect(ref.current[0].get().x).toBe(1)
    })

    it.each([{ items: [] }, { items: [1] }, { items: [1, 2] }])(
      'resolves props once per render with initial items $items',
      async ({ items: initialItems }) => {
        let renders = 0
        let target = 1
        let getValues: () => number[] = () => []
        const props = vi.fn(() => ({
          keys: (item: number) => item,
          from: { n: 0 },
          enter: { n: target },
          update: { n: target },
          leave: { n: 0 },
        }))
        function Component({ items }: { items: number[] }) {
          renders++
          const [transition, api] = useTransition(items, props)
          React.useLayoutEffect(() => {
            getValues = () =>
              api.current.map(ctrl => Number(ctrl.get().n)).sort()
          })
          transition(() => null)
          return null
        }
        const view = await render(<Component items={initialItems} />)
        await global.advanceUntilIdle()
        expect(props).toBeCalledTimes(renders)
        expect(getValues()).toEqual(initialItems.map(() => 1))

        target = 2
        await view.rerender(<Component items={[2, 3]} />)
        await global.advanceUntilIdle()
        expect(props).toBeCalledTimes(renders)
        expect(getValues()).toEqual([2, 2])

        await view.rerender(<Component items={[]} />)
        await global.advanceUntilIdle()
        expect(props).toBeCalledTimes(renders)
        expect(getValues()).toEqual([])
      }
    )
  })

  // Regression test for https://github.com/pmndrs/react-spring/issues/2678
  it('finishes its enter animation after a Fast Refresh edit', async () => {
    let x!: SpringValue<number>
    const { edit } = await renderWithFastRefresh(
      () =>
        function Component() {
          useTransition([1], {
            from: { x: 0 },
            enter: { x: 100 },
            config: { duration: 100 },
          })(style => {
            x = style.x
            return null
          })
          return null
        }
    )
    await global.advanceUntil(() => x.get() > 50)

    edit()
    await global.advanceUntilIdle()

    expect(x.get()).toBe(100)
  })

  it('stops animating when the component unmounts', async () => {
    let x!: SpringValue<number>
    function Component() {
      useTransition([1], {
        from: { x: 0 },
        enter: { x: 100 },
        config: { duration: 100 },
      })(style => {
        x = style.x
        return null
      })
      return null
    }
    const view = await render(<Component />)
    await global.advanceUntil(() => x.get() > 50)

    await view.unmount()
    const valueAtUnmount = x.get()
    await global.advance()

    expect(x.idle).toBe(true)
    expect(x.get()).toBe(valueAtUnmount)
  })
})

let result: Awaited<ReturnType<typeof render>> | undefined
function createUpdater(
  Component: React.ComponentType<{ args: [any, any, any?] }>
) {
  type Args = [any, UseTransitionProps | (() => UseTransitionProps), any[]?]
  return async (...args: Args) => {
    const elem = <Component args={args} />
    if (result) await result.rerender(elem)
    else result = await render(elem)
    return result
  }
}

function testIsRef(ref: SpringRef | null) {
  const props = [
    'add',
    'delete',
    'pause',
    'resume',
    'set',
    'start',
    'stop',
    'update',
    '_getProps',
  ]
  props.forEach(prop => expect(ref).toHaveProperty(prop))
}
