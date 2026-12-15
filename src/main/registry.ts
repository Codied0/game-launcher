import { execFile } from 'node:child_process'

export type RegValues = Record<string, string>

/**
 * Liest einen Registry-Schlüssel mit `reg query`.
 * Rückgabe: Map Schlüsselpfad -> Werte. Mit recursive auch alle Unterschlüssel.
 */
export function regQuery(key: string, recursive = false): Promise<Record<string, RegValues>> {
  return new Promise((resolve) => {
    const args = ['query', key]
    if (recursive) args.push('/s')
    execFile('reg', args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
      if (err && !stdout) return resolve({})
      const result: Record<string, RegValues> = {}
      let current: RegValues | null = null
      for (const line of stdout.split(/\r?\n/)) {
        if (line.startsWith('HKEY_')) {
          current = {}
          result[line.trim()] = current
          continue
        }
        const m = /^ {4}(.*?) {4}(REG_[A-Z_]+)(?: {4}(.*))?$/.exec(line)
        if (m && current) {
          const [, name, type, value = ''] = m
          current[name] = type === 'REG_DWORD' || type === 'REG_QWORD' ? String(parseInt(value, 16)) : value
        }
      }
      resolve(result)
    })
  })
}

export async function regGet(key: string, name: string): Promise<string | undefined> {
  const res = await regQuery(key)
  const values = Object.values(res)[0]
  return values?.[name]
}

/** Gibt die direkten Unterschlüssel samt Werten zurück (rekursive Abfrage, eine Ebene tief gefiltert). */
export async function regSubkeys(key: string): Promise<Record<string, RegValues>> {
  const all = await regQuery(key, true)
  const prefix = key.toUpperCase().replace(/^HKLM\\/, 'HKEY_LOCAL_MACHINE\\').replace(/^HKCU\\/, 'HKEY_CURRENT_USER\\') + '\\'
  const out: Record<string, RegValues> = {}
  for (const [k, v] of Object.entries(all)) {
    const upper = k.toUpperCase()
    if (!upper.startsWith(prefix)) continue
    const rest = k.slice(prefix.length)
    if (rest && !rest.includes('\\')) out[rest] = v
  }
  return out
}
