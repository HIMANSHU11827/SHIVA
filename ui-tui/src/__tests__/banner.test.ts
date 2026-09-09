import { describe, expect, it } from 'vitest'

import { logo, LOGO_WIDTH, SHIVA_AGENT_NAME } from '../banner.js'
import { DEFAULT_THEME } from '../theme.js'

describe('banner branding', () => {
  it('keeps the crisp SHIVA - AGENT wordmark', () => {
    const lines = logo(DEFAULT_THEME.color)
    const text = lines.map(([, value]) => value).join('\n')

    expect(SHIVA_AGENT_NAME).toBe('SHIVA - AGENT')
    expect(LOGO_WIDTH).toBe(65)
    expect(lines).toHaveLength(6)
    expect(text).toContain('-')
    expect(text).not.toContain('HERMES')
    expect(text).not.toContain('·')
  })
})
