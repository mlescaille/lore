import { describe, expect, it } from 'vitest'
import { ESSAY_URL, SHARE_URL } from '../config.ts'
import { analyzeShots } from './analyze.ts'
import { embedTexts } from './embed.ts'

describe('Lore edge cases', () => {
  it('points ESSAY_URL and SHARE_URL to live mlescaille.com URLs', () => {
    expect(ESSAY_URL).toContain('mlescaille.com')
    expect(ESSAY_URL).not.toContain('example.com')
    expect(SHARE_URL).toContain('mlescaille.com')
  })

  it('short-circuits embedTexts on empty input without loading the ONNX model', async () => {
    const vectors = await embedTexts([])
    expect(vectors).toEqual([])
  })

  it('handles an empty roll cleanly without crashing', async () => {
    const result = await analyzeShots([])
    expect(result.themes).toEqual([])
    expect(result.records).toEqual([])
    expect(result.meta.totalCount).toBe(0)
  })

  it('falls back cleanly when vision model and embedding model both fail', async () => {
    const result = await analyzeShots(
      [
        {
          id: 's1',
          timestamp: '2026-01-10T12:00:00Z',
          timestampSource: 'exif',
          text: 'Miso butter pasta recipe ingredients garlic olive oil',
        },
        {
          id: 's2',
          timestamp: '2026-01-12T12:00:00Z',
          timestampSource: 'exif',
          text: 'Sourdough recipe starter hydration ratio flour water',
        },
      ],
      {
        perceive: async () => {
          throw new Error('CDN unreachable')
        },
        embed: async () => {
          throw new Error('Model blocked')
        },
      },
    )
    expect(result.records.length).toBe(2)
    expect(result.themes.length).toBeGreaterThan(0)
  })

  it('drops every sensitive shot when the entire roll fails exclusion', async () => {
    const result = await analyzeShots([
      {
        id: 'secret-1',
        timestamp: '2026-01-10T12:00:00Z',
        timestampSource: 'exif',
        text: 'Patient prescription dosage lab results cardiology clinic',
      },
    ])
    expect(result.records.length).toBe(0)
    expect(result.meta.excludedCount).toBe(1)
  })
})
