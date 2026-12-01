import { describe, expect, it } from 'vitest'
import { handlebarDirection, upperReference } from '../src/lib/references'

describe('upperReference', () => {
  it('returns the range per bike type, or null if there is none', () => {
    expect(upperReference('hip', 'road')?.range).toEqual({ min: 55, max: 65 })
    expect(upperReference('hip', 'mtb')?.range).toEqual({ min: 66, max: 76 })
    expect(upperReference('back', 'tt')?.range).toEqual({ min: 10, max: 20 })
    expect(upperReference('shoulder', 'trekking')?.range).toEqual({ min: 70, max: 90 })
    expect(upperReference('hip', 'gravel')).toBeNull()
    expect(upperReference('back', 'road')).toBeNull()
    expect(upperReference('hip', null)).toBeNull()
  })
})

describe('handlebarDirection', () => {
  it('raises the bars for a closed hip or a flat back, lowers them for the opposite', () => {
    expect(handlebarDirection([{ id: 'hip', rating: 'low' }])).toBe('up')
    expect(handlebarDirection([{ id: 'back', rating: 'low' }])).toBe('up')
    expect(handlebarDirection([{ id: 'hip', rating: 'high' }, { id: 'back', rating: 'high' }])).toBe('down')
  })

  it('reports a conflict when hip and back disagree, nothing when both are fine', () => {
    expect(handlebarDirection([{ id: 'hip', rating: 'high' }, { id: 'back', rating: 'low' }])).toBe('conflict')
    expect(handlebarDirection([{ id: 'hip', rating: 'ok' }, { id: 'back', rating: 'info' }])).toBeNull()
    expect(handlebarDirection([{ id: 'shoulder', rating: 'high' }])).toBeNull() // reach, not height
  })
})
