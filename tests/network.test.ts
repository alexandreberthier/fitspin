import { describe, expect, it } from 'vitest'
import { isLocalHost, isPrivateNetworkUrl, pickLanUrl } from '../src/lib/network'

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

describe('isPrivateNetworkUrl', () => {
  it('detects addresses that only work in the same Wi-Fi', () => {
    expect(isPrivateNetworkUrl('https://192.168.178.24:5173/#/analyse')).toBe(true)
    expect(isPrivateNetworkUrl('https://10.0.0.5:5173/')).toBe(true)
    expect(isPrivateNetworkUrl('https://my-pc.local:5173/')).toBe(true)
  })

  it('treats public addresses as reachable from anywhere', () => {
    expect(isPrivateNetworkUrl('https://fitspin.vercel.app/#/analyse/live')).toBe(false)
    expect(isPrivateNetworkUrl('kaputt')).toBe(false)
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
