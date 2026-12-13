import * as React from 'react'
import { forwardRef, useRef, Ref, useCallback, useEffect } from 'react'
import {
  is,
  each,
  raf,
  useForceUpdate,
  useOnce,
  FluidEvent,
  FluidValue,
  addFluidObserver,
  removeFluidObserver,
  useIsomorphicLayoutEffect,
} from '@react-spring/shared'
import { ElementType } from '@react-spring/types'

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

    const forceUpdate = useForceUpdate()

    const callback = () => {
      const instance = instanceRef.current
      if (hasInstance && !instance) {
        // Either this component was unmounted before changes could be
        // applied, or the wrapped component forgot to forward its ref.
        return
      }

      const didUpdate = instance
        ? host.applyAnimatedValues(instance, props.getValue(true))
        : false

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

    const usedProps = host.getComponentProps(props.getValue())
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
    // A spring emits `idle` just before it fires `onRest`. Apply the pending
    // write now so `onRest` sees the final value, not the previous frame's.
    else if (event.type == 'idle') {
      this.update()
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

function updateRef<T>(ref: Ref<T>, value: T) {
  if (ref) {
    if (is.fun(ref)) return ref(value)
    else (ref as any).current = value
  }
}
