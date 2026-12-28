// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MANGA_READER_SETTINGS_KEY,
  createDefaultMangaReaderSettings,
  loadMangaReaderSettings,
  normalizeMangaReaderSettings,
  saveMangaReaderSettings,
} from './mangaReaderSettings'

describe('mangaReaderSettings', () => {
  beforeEach(() => {
    if (typeof globalThis.localStorage === 'undefined' || typeof globalThis.localStorage.clear !== 'function') {
      const store = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => { store.set(key, String(value)) },
        removeItem: (key: string) => { store.delete(key) },
        clear: () => { store.clear() },
      })
    }
    localStorage.clear()
  })

  it('限制缩放、间距、亮度和颜色的有效范围', () => {
    const settings = normalizeMangaReaderSettings({
      widthMode: 'custom',
      widthPercent: 999,
      pageGap: -2,
      backgroundColor: 'not-a-color',
      grayscale: true,
      brightness: 20,
    })

    expect(settings).toEqual({
      widthMode: 'custom',
      widthPercent: 180,
      pageGap: 0,
      backgroundColor: '#0d0e10',
      grayscale: true,
      brightness: 70,
    })
  })

  it('持久化设置并容忍损坏的本地数据', () => {
    saveMangaReaderSettings({
      ...createDefaultMangaReaderSettings(),
      widthMode: 'fit',
      pageGap: 12,
      backgroundColor: '#1b1d21',
    })
    expect(loadMangaReaderSettings()).toMatchObject({
      widthMode: 'fit',
      pageGap: 12,
      backgroundColor: '#1b1d21',
    })

    localStorage.setItem(MANGA_READER_SETTINGS_KEY, '{broken')
    expect(loadMangaReaderSettings()).toEqual(createDefaultMangaReaderSettings())
  })
})
