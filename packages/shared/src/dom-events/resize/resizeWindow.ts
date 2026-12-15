import type { OnResizeCallback } from '.'

const listeners = new Set<OnResizeCallback>()

let cleanupWindowResizeHandler: VoidFunction | undefined

const getWindowSize = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
})

const createResizeHandler = () => {
  const handleResize = () => {
    listeners.forEach(callback => callback(getWindowSize()))
  }

  window.addEventListener('resize', handleResize)

  return () => {
    window.removeEventListener('resize', handleResize)
  }
}

export const resizeWindow = (callback: OnResizeCallback) => {
  listeners.add(callback)

  if (!cleanupWindowResizeHandler) {
    cleanupWindowResizeHandler = createResizeHandler()
  }

  callback(getWindowSize())

  return () => {
    listeners.delete(callback)

    if (!listeners.size && cleanupWindowResizeHandler) {
      cleanupWindowResizeHandler()
      cleanupWindowResizeHandler = undefined
    }
  }
}
