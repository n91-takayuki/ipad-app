import { expect, test } from 'vitest'
import { inputLabel } from './input'

test('入力の種類を日本語にする', () => {
  expect(inputLabel('touch')).toBe('指')
  expect(inputLabel('pen')).toBe('Apple Pencil')
  expect(inputLabel('')).toBe('不明')
})
