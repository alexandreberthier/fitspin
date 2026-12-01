import { describe, expect, it } from 'vitest'
import { isLocalHost, pickLanUrl } from '../src/lib/network'

describe('pickLanUrl', () => {
  it('prefers the home Wi-Fi address over virtual adapters', () => {
    expect(
      pickLanUrl(['https://172.23.16.1:5173/', 'https://192.168.178.24:5173/', 'https://10.0.0.5:5173/']),
    ).toBe('https://192.168.178.24:5173')
  })

  it('ignores HTTP addresses (the camera needs HTTPS)', () => {
    expect(pickLanUrl(['http://192.168.1.20:5173/'])).toBeNull()
  })

  it('ignores host names and invalid entries', () => {
    expect(pickLanUrl(['https://my-pc.local:5173/', 'kaputt'])).toBeNull()
    expect(pickLanUrl([])).toBeNull()
  })
})

describe('isLocalHost', () => {
  it('detects addresses only reachable on this computer', () => {
    expect(isLocalHost('localhost')).toBe(true)
    expect(isLocalHost('127.0.0.1')).toBe(true)
    expect(isLocalHost('192.168.1.20')).toBe(false)
    expect(isLocalHost('bike-fitting.example')).toBe(false)
  })
})
