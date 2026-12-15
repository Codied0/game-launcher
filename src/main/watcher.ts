import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import readline from 'node:readline'

export interface ProcInfo {
  pid: number
  path: string
}

export interface WatchSnapshot {
  steamRunningAppId: number
  processes: ProcInfo[]
}

/**
 * PowerShell-Hilfsprozess, der läuft, solange ein Spiel überwacht wird:
 *  - alle 1,5 s: Prozessliste mit exe-Pfaden + Steams RunningAppID
 *  - alle 100 ms: XInput-Controller abfragen; Select+Start 1 s gedrückt -> "combo"
 * XInput funktioniert auch, wenn der Launcher minimiert ist (anders als die Gamepad-API im Browser).
 */
const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$xi = $false
try {
  Add-Type -TypeDefinition @"
using System.Runtime.InteropServices;
public static class XI {
  [StructLayout(LayoutKind.Sequential)]
  public struct STATE { public uint packet; public ushort buttons; public byte lt; public byte rt; public short lx; public short ly; public short rx; public short ry; }
  [DllImport("xinput1_4.dll")] static extern uint XInputGetState(uint i, out STATE s);
  public static int Buttons() { int b = 0; for (uint i = 0; i < 4; i++) { STATE s; if (XInputGetState(i, out s) == 0) b |= s.buttons; } return b; }
}
"@
  $xi = $true
} catch {}
$tick = 0; $held = 0
while ($true) {
  if ($tick % 15 -eq 0) {
    $sid = (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -Name RunningAppID).RunningAppID
    if (-not $sid) { $sid = 0 }
    $list = @(Get-CimInstance Win32_Process -Property ProcessId,ExecutablePath | Where-Object { $_.ExecutablePath } | ForEach-Object { "$($_.ProcessId)*$($_.ExecutablePath)" })
    [Console]::Out.WriteLine('P|' + $sid + '|' + ($list -join '|'))
    [Console]::Out.Flush()
  }
  if ($xi) {
    $b = [XI]::Buttons()
    if (($b -band 0x30) -eq 0x30) {
      $held++
      if ($held -eq 10) { [Console]::Out.WriteLine('C'); [Console]::Out.Flush() }
    } else { $held = 0 }
  }
  $tick++
  Start-Sleep -Milliseconds 100
}
`

export class ProcessWatcher {
  private proc: ChildProcessWithoutNullStreams | null = null

  constructor(
    private onSnapshot: (s: WatchSnapshot) => void,
    private onCombo: () => void
  ) {}

  start(): void {
    if (this.proc) return
    const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64')
    const proc = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      windowsHide: true
    })
    this.proc = proc
    const rl = readline.createInterface({ input: proc.stdout })
    rl.on('line', (line) => {
      if (line === 'C') return this.onCombo()
      if (!line.startsWith('P|')) return
      const parts = line.split('|')
      const steamRunningAppId = Number(parts[1]) || 0
      const processes: ProcInfo[] = []
      for (const p of parts.slice(2)) {
        const i = p.indexOf('*')
        if (i > 0) processes.push({ pid: Number(p.slice(0, i)), path: p.slice(i + 1) })
      }
      this.onSnapshot({ steamRunningAppId, processes })
    })
    proc.on('exit', () => {
      if (this.proc === proc) this.proc = null
    })
  }

  stop(): void {
    this.proc?.kill()
    this.proc = null
  }
}
