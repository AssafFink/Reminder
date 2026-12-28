import { describe, expect, it } from 'vitest'
import { shouldSuggestInstall } from './platform'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const SAFARI = `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`

describe('install suggestion', () => {
  it('appears in Safari on iPhone, unless the app is installed', () => {
    expect(shouldSuggestInstall(SAFARI, false)).toBe(true)
    expect(shouldSuggestInstall(SAFARI, true)).toBe(false)
  })

  it.each([
    ['Chrome on iPhone', `${IPHONE} CriOS/140.0 Mobile/15E148 Safari/604.1`],
    ['Edge on iPhone', `${IPHONE} Version/18.0 EdgiOS/140.0 Mobile/15E148 Safari/604.1`],
    ['an in-app browser', `${IPHONE} Mobile/15E148`],
    [
      'Android',
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
    ],
    [
      'Safari on a computer',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
    ],
  ])('does not appear in %s', (_name, userAgent) => {
    expect(shouldSuggestInstall(userAgent, false)).toBe(false)
  })
})
