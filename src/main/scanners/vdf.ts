// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type VdfObject = { [key: string]: string | VdfObject }

/** Minimaler Parser für Valves KeyValues-Format (libraryfolders.vdf, appmanifest_*.acf). */
export function parseVdf(text: string): VdfObject {
  const re = /"((?:\\.|[^"\\])*)"|([{}])/g
  const root: VdfObject = {}
  const stack: VdfObject[] = [root]
  let key: string | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const top = stack[stack.length - 1]
    if (m[2] === '{') {
      const obj: VdfObject = {}
      if (key !== null) top[key] = obj
      stack.push(obj)
      key = null
    } else if (m[2] === '}') {
      if (stack.length > 1) stack.pop()
      key = null
    } else {
      const s = m[1].replace(/\\(.)/g, '$1')
      if (key === null) key = s
      else {
        top[key] = s
        key = null
      }
    }
  }
  return root
}

export function obj(v: unknown): VdfObject {
  return v && typeof v === 'object' ? (v as VdfObject) : {}
}

export function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}
