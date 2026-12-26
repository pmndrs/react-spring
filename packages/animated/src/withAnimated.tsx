import * as React from 'react'
import { forwardRef, useRef, Ref, useCallback, useEffect } from 'react'
import {
  is,
  each,
  eachProp,
  isEqual,
  raf,
  useForceUpdate,
  useOnce,
  FluidEvent,
  FluidValue,
  addFluidObserver,
  removeFluidObserver,
  useIsomorphicLayoutEffect,
} from '@react-spring/shared'
import { ElementType, Lookup } from '@react-spring/types'

import { AnimatedObject } from './AnimatedObject'
import { TreeContext } from './context'
import { HostConfig } from './createHost'

export type AnimatableComponent = string | Exclude<ElementType, string>

export const withAnimated = (Component: any, host: HostConfig) => {
  const hasInstance: boolean =
    !is.fun(Component) ||
    (Component.prototype && Component.prototype.isReactComponent)
  const canReceiveRef = hasInstance || parseInt(React.version, 10) >= 19

  return forwardRef((givenProps: any, givenRef: Ref<any>) => {
    const instanceRef = useRef<any>(null)

    const ref = useCallback(
      (value: any) => {
        instanceRef.current = value
        const cleanup = updateRef(givenRef, value)
        if (is.fun(cleanup)) {
          return () => {
            instanceRef.current = null
            cleanup()
          }
        }
      },
      [givenRef]
    )

    const [props, deps] = getAnimatedState(givenProps, host)
    const usedProps = host.getComponentProps(props.getValue())

    // The props of the last commit, and the values written natively since then.
    const renderedRef = useRef<Lookup>({})
    const writtenRef = useRef<Lookup | null>(null)

    const forceUpdate = useForceUpdate()

    const callback = () => {
      const instance = instanceRef.current
      if (hasInstance && !instance) {
        // Either this component was unmounted before changes could be
        // applied, or the wrapped component forgot to forward its ref.
        return
      }

      let didUpdate: boolean | void = false
      if (instance) {
        writtenRef.current = props.getValue(true)
        didUpdate = host.applyAnimatedValues(instance, writtenRef.current)
      }

      // Re-render the component when native updates fail.
      if (didUpdate === false) {
        forceUpdate()
      }
    }

    const observer = new PropsObserver(callback, deps)

    const observerRef = useRef<PropsObserver>(undefined)
    useIsomorphicLayoutEffect(() => {
      observerRef.current = observer

      // Observe the latest dependencies.
      each(deps, dep => addFluidObserver(dep, observer))

      const instance = instanceRef.current
      const written = writtenRef.current
      if (instance && written) {
        writtenRef.current = null
        const stale = getStaleValues(
          written,
          renderedRef.current,
          usedProps,
          props.getValue()
        )
        if (stale) {
          host.applyAnimatedValues(instance, stale)
        }
      }
      renderedRef.current = usedProps

      return () => {
        // Stop observing previous dependencies.
        const currentObserver = observerRef.current
        if (currentObserver) {
          each(currentObserver.deps, dep =>
            removeFluidObserver(dep, currentObserver)
          )
          raf.cancel(currentObserver.update)
        }
      }
    })

    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(callback, [])
    // Stop observing on unmount.
    useOnce(() => () => {
      const observer = observerRef.current
      if (observer) {
        each(observer.deps, dep => removeFluidObserver(dep, observer))
      }
    })

    return <Component {...usedProps} ref={canReceiveRef ? ref : undefined} />
  })
}

class PropsObserver {
  constructor(
    readonly update: () => void,
    readonly deps: Set<FluidValue>
  ) {}
  eventObserved(event: FluidEvent) {
    if (event.type == 'change') {
      raf.write(this.update)
    }
  }
}

type AnimatedState = [props: AnimatedObject, dependencies: Set<FluidValue>]

function getAnimatedState(props: any, host: HostConfig): AnimatedState {
  const dependencies = new Set<FluidValue>()
  TreeContext.dependencies = dependencies

  // Search the style for dependencies.
  if (props.style)
    props = {
      ...props,
      style: host.createAnimatedStyle(props.style),
    }

  // Search the props for dependencies.
  props = new AnimatedObject(props)

  TreeContext.dependencies = null
  return [props, dependencies]
}

/**
 * Native updates bypass the renderer. It only compares a prop with the previous
 * render, so a prop that renders the same value again keeps whatever was written
 * in between. Find the written props whose instance value is now out of date.
 */
function getStaleValues(
  written: Lookup,
  previous: Lookup,
  rendered: Lookup,
  latest: Lookup
) {
  let stale: Lookup | undefined
  eachProp(written, (value, key) => {
    let next = latest[key]
    if (is.obj(value)) {
      // Compare each key of the `style` prop, which may be nullish by now.
      next = getStaleValues(
        value,
        previous[key] || {},
        rendered[key] || {},
        next || {}
      )
      if (!next) return
    } else {
      const skipped = isEqual(previous[key], rendered[key])
      if (isEqual(skipped ? value : rendered[key], next)) return
    }
    stale = stale || {}
    stale[key] = next
  })
  return stale
}

function updateRef<T>(ref: Ref<T>, value: T) {
  if (ref) {
    if (is.fun(ref)) return ref(value)
    else (ref as any).current = value
  }
}
