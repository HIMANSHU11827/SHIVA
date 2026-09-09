import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'

export type AirMouseSystemInput =
  | { type: 'move'; x: number; y: number }
  | { type: 'down' | 'up'; x: number; y: number }
  | { type: 'wheel'; delta: number }
  | { type: 'hotkey'; keys: string[] }

const POWERSHELL_WORKER = String.raw`
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class ShivaAirMouseNative {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
}
"@
$keys = @{ CTRL = 0x11; SHIFT = 0x10; ALT = 0x12; WIN = 0x5B; ESC = 0x1B; TAB = 0x09; W = 0x57; T = 0x54; R = 0x52; PLUS = 0xBB; MINUS = 0xBD; UP = 0x26; DOWN = 0x28; LEFT = 0x25; RIGHT = 0x27 }
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $cmd = $line | ConvertFrom-Json
    switch ($cmd.type) {
      'move' { [ShivaAirMouseNative]::SetCursorPos([int]$cmd.x, [int]$cmd.y) | Out-Null }
      'down' { [ShivaAirMouseNative]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero) }
      'up' { [ShivaAirMouseNative]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero) }
      'wheel' { [ShivaAirMouseNative]::mouse_event(0x0800, 0, 0, [uint32][int]$cmd.delta, [UIntPtr]::Zero) }
      'hotkey' {
        $resolved = @($cmd.keys | ForEach-Object { $keys[$_.ToString().ToUpper()] } | Where-Object { $_ -ne $null })
        foreach ($key in $resolved) { [ShivaAirMouseNative]::keybd_event([byte]$key, 0, 0, [UIntPtr]::Zero) }
        [Array]::Reverse($resolved)
        foreach ($key in $resolved) { [ShivaAirMouseNative]::keybd_event([byte]$key, 0, 2, [UIntPtr]::Zero) }
      }
    }
  } catch {}
}
`

/**
 * Windows-only global pointer worker. It is started only after the desktop
 * renderer explicitly enables system control, and accepts a small allowlisted
 * input vocabulary instead of arbitrary scripts or commands.
 */
export class AirMouseSystemController {
  private worker: ChildProcessWithoutNullStreams | null = null

  send(input: AirMouseSystemInput): boolean {
    if (process.platform !== 'win32') {return false}

    if (!this.worker || this.worker.killed) {
      this.worker = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', POWERSHELL_WORKER], {
        stdio: ['pipe', 'ignore', 'ignore'],
        windowsHide: true
      })
      this.worker.once('exit', () => {
        this.worker = null
      })
    }

    this.worker.stdin.write(JSON.stringify(input) + '\n')

    return true
  }

  stop(): void {
    this.worker?.kill()
    this.worker = null
  }
}

