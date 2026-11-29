import { describe, expect, test } from 'bun:test'
import { CATEGORY_COLORS, resolveCategoryColor, resolveCategoryIconName } from './category-icons'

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
    expect(resolveCategoryColor('Food')).toBe(resolveCategoryColor('food'))
    expect(CATEGORY_COLORS).toContain(
      resolveCategoryColor('Food') as (typeof CATEGORY_COLORS)[number],
    )
  })
})
