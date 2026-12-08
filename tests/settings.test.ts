import { describe, expect, it } from 'vitest'
import { describeBikeProfile, isBikeProfileComplete, type BikeProfile } from '../src/settings'

const empty: BikeProfile = { bikeType: null, crankLengthMm: null, saddleHeightMm: null, bodyHeightCm: null }

describe('describeBikeProfile', () => {
  it('summarises the given details in one line', () => {
    expect(describeBikeProfile(empty)).toBeNull()
    expect(
      describeBikeProfile({ bikeType: 'road', crankLengthMm: 172.5, saddleHeightMm: 742, bodyHeightCm: 178 }),
    ).toBe('Rennrad · Kurbel 172,5 mm · Sattel 742 mm · 178 cm groß')
    expect(describeBikeProfile({ ...empty, bodyHeightCm: 165 })).toBe('165 cm groß')
  })
})

describe('isBikeProfileComplete', () => {
  it('needs the bike type and a scale (crank length or body height)', () => {
    expect(isBikeProfileComplete(empty)).toBe(false)
    expect(isBikeProfileComplete({ ...empty, bikeType: 'road' })).toBe(false)
    expect(isBikeProfileComplete({ ...empty, crankLengthMm: 170 })).toBe(false)
    expect(isBikeProfileComplete({ ...empty, bikeType: 'mtb', crankLengthMm: 170 })).toBe(true)
    expect(isBikeProfileComplete({ ...empty, bikeType: 'tt', bodyHeightCm: 180 })).toBe(true)
  })
})
