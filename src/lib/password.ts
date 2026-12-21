import { scryptSync, randomBytes, timingSafeEqual } from 'crypto'

// Passwort-Hashing mit scrypt (Node, keine Abhängigkeit).
export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return { hash, salt }
}

export function verifyPassword(
  password: string,
  hash: string | null | undefined,
  salt: string | null | undefined,
): boolean {
  if (!hash || !salt) return false
  const calc = scryptSync(password, salt, 64)
  const stored = Buffer.from(hash, 'hex')
  if (stored.length !== calc.length) return false
  return timingSafeEqual(stored, calc)
}
