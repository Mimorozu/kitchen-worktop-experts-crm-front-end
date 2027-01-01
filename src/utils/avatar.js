import { createAvatar } from '@dicebear/core'
import { adventurer } from '@dicebear/collection'

// Illustrated avatar for a lead with no photo. The seed picks a random-looking face that stays the same for that lead.
const cache = new Map()

export const generatedAvatar = (seed) => {
  const key = String(seed)
  if (!cache.has(key)) cache.set(key, createAvatar(adventurer, { seed: key }).toDataUri())
  return cache.get(key)
}
