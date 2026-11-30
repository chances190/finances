import { describe, expect, test } from 'bun:test'
import { CATEGORY_HUES, resolveCategoryHue, resolveCategoryIconName } from './category-icons'

describe('category icons', () => {
  test('known names resolve and unknown names fall back to tag', () => {
    expect(resolveCategoryIconName('Food')).toBe('food')
    expect(resolveCategoryIconName('Health')).toBe('health')
    expect(resolveCategoryIconName('Adhoc')).toBe('tag')
  })

  test('stored icons override the name and unknown stored icons fall back', () => {
    expect(resolveCategoryIconName('Food', 'gift')).toBe('gift')
    expect(resolveCategoryIconName('Food', 'not-an-icon')).toBe('food')
  })

  test('colors are stable per category name', () => {
    expect(resolveCategoryHue('Food')).toBe(resolveCategoryHue('food'))
    expect(CATEGORY_HUES as readonly number[]).toContain(resolveCategoryHue('Food'))
    expect(resolveCategoryHue('Food', '200')).toBe(200)
  })
})
