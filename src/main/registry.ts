import { execFile } from 'node:child_process'

export type RegValues = Record<string, string>

/**
 * Registry wird per PowerShell mit UTF-8-Ausgabe gelesen.
 * `reg query` gibt Text in der OEM-Codepage aus; Umlaute und ™/® kämen dann verstümmelt an.
 */
function runPowerShell(script: string): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' },
      (_err, stdout) => resolve(stdout ?? '')
    )
  })
}

/** HKLM\... / HKCU\... in einen PowerShell-Pfad umwandeln (einfache Anführungszeichen maskiert). */
export function toPsPath(key: string): string {
  const full = key.replace(/^HKLM\\/i, 'HKEY_LOCAL_MACHINE\\').replace(/^HKCU\\/i, 'HKEY_CURRENT_USER\\')
  return `'Registry::${full.replace(/'/g, "''")}'`
}

const VALUES_OF = `function V($k){ $o=@{}; foreach($n in $k.GetValueNames()){ $o[$n]=[string]$k.GetValue($n) }; $o }`

function parseJson<T>(text: string, fallback: T): T {
  try {
    return text.trim() ? (JSON.parse(text) as T) : fallback
  } catch {
    return fallback
  }
}

export async function regGet(key: string, name: string): Promise<string | undefined> {
  const script =
    `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${VALUES_OF}; ` +
    `$k = Get-Item -LiteralPath ${toPsPath(key)} -ErrorAction SilentlyContinue; if ($k) { V $k | ConvertTo-Json -Compress }`
  const values = parseJson<RegValues>(await runPowerShell(script), {})
  return values[name]
}

/** Alle direkten Unterschlüssel mit ihren Werten. */
export async function regSubkeys(key: string): Promise<Record<string, RegValues>> {
  const script =
    `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${VALUES_OF}; $r=@{}; ` +
    `Get-ChildItem -LiteralPath ${toPsPath(key)} -ErrorAction SilentlyContinue | ForEach-Object { $r[$_.PSChildName] = V $_ }; ` +
    `$r | ConvertTo-Json -Depth 3 -Compress`
  return parseJson<Record<string, RegValues>>(await runPowerShell(script), {})
}
