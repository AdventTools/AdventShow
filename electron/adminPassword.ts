import crypto from 'node:crypto'

// ═════════════════════════════════════════════════════════════════════════════
// Parola de administrare a bisericii (editare/ștergere imnuri, meniul admin).
//
// Se păstrează în settings.json ca hash scrypt cu sare aleatoare per parolă:
//   scrypt:<N>:<r>:<p>:<sare hex>:<hash hex>
// Parametrii stau în șir, ca o schimbare viitoare să nu strice parolele vechi.
//
// Până la 1.8.1 hash-ul era un șir „h:…:<lungime>” calculat în renderer, ușor de
// inversat. El se mai acceptă la verificare și se înlocuiește pe loc cu scrypt.
// Nu există parolă universală: o parolă uitată se resetează prin cererea de
// deblocare din hangar (`registry.ts`).
// ═════════════════════════════════════════════════════════════════════════════

// 2^15: ~0,2 s pe un Mac recent, sub o secundă pe calculatoarele vechi din biserici
const N = 32768
const R = 8
const P = 1
const KEY_LEN = 32
const SALT_LEN = 16

function scrypt(pw: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(pw, salt, KEY_LEN, { N: n, r, p, maxmem: 256 * n * r }, (err, key) =>
      err ? reject(err) : resolve(key))
  })
}

export async function hashAdminPassword(pw: string): Promise<string> {
  const salt = crypto.randomBytes(SALT_LEN)
  const key = await scrypt(pw, salt, N, R, P)
  return `scrypt:${N}:${R}:${P}:${salt.toString('hex')}:${key.toString('hex')}`
}

function legacyHash(pw: string): string {
  let hash = 0
  for (let i = 0; i < pw.length; i++) {
    hash = ((hash << 5) - hash) + pw.charCodeAt(i)
    hash |= 0
  }
  return 'h:' + hash.toString(36) + ':' + pw.length
}

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/**
 * `ok` = parola se potrivește; `upgrade` = hash-ul nou de salvat în locul unui
 * hash din formatul vechi.
 */
export async function checkAdminPassword(pw: string, stored: string): Promise<{ ok: boolean; upgrade?: string }> {
  if (stored.startsWith('scrypt:')) {
    const [, n, r, p, saltHex, keyHex] = stored.split(':')
    if (!keyHex) return { ok: false }
    const key = await scrypt(pw, Buffer.from(saltHex, 'hex'), Number(n), Number(r), Number(p))
    const want = Buffer.from(keyHex, 'hex')
    return { ok: key.length === want.length && crypto.timingSafeEqual(key, want) }
  }
  if (stored.startsWith('h:') && sameText(legacyHash(pw), stored)) {
    return { ok: true, upgrade: await hashAdminPassword(pw) }
  }
  return { ok: false }
}
