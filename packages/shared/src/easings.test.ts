import { easings } from './easings'

describe('easings', () => {
  const curves = Object.entries(easings).filter(([name]) => name !== 'steps')

  it.each(curves)('%s starts at 0 and ends at 1', (_, easing) => {
    expect(easing(0)).toBe(0)
    expect(easing(1)).toBe(1)
  })
})
