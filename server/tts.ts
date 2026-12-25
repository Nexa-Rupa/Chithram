import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';

const run = promisify(execFile);

// Local, free voices built into the computer:
//   Windows: SAPI (System.Speech) · macOS: `say` · Linux: `espeak-ng` (install it with your package manager).
const PS_SCRIPT = `
param([string]$jobFile)
Add-Type -AssemblyName System.Speech
$job = Get-Content -Raw -Encoding UTF8 $jobFile | ConvertFrom-Json
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
if ($job.voice) { try { $s.SelectVoice($job.voice) } catch {} }
$s.Rate = [int]$job.rate
foreach ($item in $job.items) {
  $s.SetOutputToWaveFile($item.out)
  $s.Speak([string]$item.text)
  $s.SetOutputToNull()
}
$s.Dispose()
`;

export interface BuiltInVoice {
  name: string;
  locale?: string;
}

export async function listVoices(): Promise<BuiltInVoice[]> {
  if (process.platform === 'darwin') {
    const { stdout } = await run('say', ['-v', '?']);
    // "Samantha            en_US    # Hello! My name is Samantha."
    const rows = stdout.split(/\r?\n/).map((l) => /^(.+?)\s+([a-z]{2,3}[_-][A-Za-z0-9]+)\s+#/.exec(l)).filter(Boolean) as RegExpExecArray[];
    return rows.sort((a, b) => Number(b[2].startsWith('en')) - Number(a[2].startsWith('en'))).map((m) => ({ name: m[1].trim(), locale: m[2].replace('_', '-') }));
  }
  if (process.platform !== 'win32') {
    const { stdout } = await run('espeak-ng', ['--voices']);
    // " 5  en-us           --/M      English_(America)  gmw/en-US"
    return stdout.split(/\r?\n/).slice(1).map((l) => l.trim().split(/\s+/)[1]).filter(Boolean).map((name) => ({ name, locale: name }));
  }
  const { stdout } = await run('powershell.exe', [
    '-NoProfile', '-Command',
    'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | % { $_.VoiceInfo.Name + [char]124 + $_.VoiceInfo.Culture }',
  ]);
  return stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const [name, locale] = s.split('|');
    return { name, locale: locale || undefined };
  });
}

export async function speakAll(items: { text: string; out: string }[], voice: string, workDir: string) {
  if (process.platform !== 'win32') {
    const mac = process.platform === 'darwin';
    for (const [i, it] of items.entries()) {
      const txt = path.join(workDir, `tts_${i}.txt`);
      await fs.writeFile(txt, it.text, 'utf8');
      const args = mac ? ['-o', it.out, '--data-format=LEI16@22050', '-f', txt] : ['-w', it.out, '-f', txt];
      try {
        await run(mac ? 'say' : 'espeak-ng', voice ? ['-v', voice, ...args] : args, { timeout: 5 * 60_000 });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new Error(mac ? 'The macOS "say" command is missing.' : 'Basic voices on Linux need espeak-ng. Install it (for example: sudo apt install espeak-ng) or pick another voice.');
        if (!voice) throw e;
        await run(mac ? 'say' : 'espeak-ng', args, { timeout: 5 * 60_000 }); // voice not installed here: use the default one
      }
      await fs.rm(txt, { force: true });
    }
    return;
  }
  const ps = path.join(workDir, 'tts.ps1');
  const jobFile = path.join(workDir, 'tts.json');
  await fs.writeFile(ps, PS_SCRIPT, 'utf8');
  await fs.writeFile(jobFile, JSON.stringify({ voice, rate: 0, items }), 'utf8');
  await run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, jobFile], { timeout: 10 * 60_000 });
}

/** Duration of a PCM WAV file in seconds, read from its header. */
export async function wavDuration(file: string): Promise<number> {
  const buf = await fs.readFile(file);
  const byteRate = buf.readUInt32LE(28);
  // find the "data" chunk
  let off = 12;
  while (off < buf.length - 8) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'data') return size / byteRate;
    off += 8 + size;
  }
  return (buf.length - 44) / byteRate;
}
