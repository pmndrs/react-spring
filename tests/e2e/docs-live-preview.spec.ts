import { expect, test } from 'vitest'
import demo from '../../demo/package.json'
import { LIVE_PREVIEW_DEPS } from '../../docs/app/components/Code/LivePreviewDeps'

test('the React Three Fiber preview uses the versions from the React 19 demo', () => {
  expect(LIVE_PREVIEW_DEPS.r3f).toMatchObject({
    '@react-three/drei': demo.dependencies['@react-three/drei'],
    '@react-three/fiber': demo.dependencies['@react-three/fiber'],
    three: demo.dependencies.three,
  })
})
