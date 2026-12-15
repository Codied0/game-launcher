import path from 'node:path'

/** Zerlegt eine Kommandozeile in Argumente (Anführungszeichen werden beachtet). */
export function splitArgs(s: string): string[] {
  const out: string[] = []
  const re = /"([^"]*)"|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) out.push(m[1] ?? m[2])
  return out
}

export function normDir(p: string): string {
  return path.normalize(p).replace(/[\\/]+$/, '').toLowerCase() + path.sep
}

export function isInside(file: string, dir: string): boolean {
  return path.normalize(file).toLowerCase().startsWith(normDir(dir))
}
