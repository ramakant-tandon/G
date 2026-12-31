import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const MAX_ENTRIES = 6000;
const lines: string[] = [];

export function log(tag: string, msg = ''): void {
  lines.push(`[${new Date().toISOString()}] ${tag} ${msg}`);
  if (lines.length > MAX_ENTRIES) lines.shift();
}

let frames = 0, updateMs = 0, drawMs = 0, since = 0, lastPhase = '';

export function logFrame(now: number, gap: number, update: number, draw: number, phase: string): void {
  if (phase !== lastPhase) log('PHASE', `${lastPhase} -> ${phase}`), (lastPhase = phase);
  if (gap > 150) log('LAG', `Frame took ${Math.round(gap)} ms phase=${phase}`);
  frames++; updateMs += update; drawMs += draw;
  if (!since || gap > 1000) { since = now; frames = 0; updateMs = 0; drawMs = 0; return; }
  if (now - since < 5000) return;
  log('PERF', `fps=${Math.round((frames * 1000) / (now - since))} update=${(updateMs / frames).toFixed(1)}ms draw=${(drawMs / frames).toFixed(1)}ms phase=${phase}`);
  since = now; frames = 0; updateMs = 0; drawMs = 0;
}

async function exportLogs(): Promise<void> {
  const name = `volley-breaker-log-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;
  const data = lines.join('\n');
  try {
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: name, files: [uri] });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  } catch (e) {
    log('ERROR', `log export: ${String(e)}`); // also reached if share sheet is cancelled
  }
}

export function initLogger(showButton: boolean): void {
  log('START', `${navigator.userAgent} | screen ${innerWidth}x${innerHeight} @${devicePixelRatio}`);
  window.addEventListener('error', (e) => log('ERROR', `${e.message} ${e.filename}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => log('REJECT', String(e.reason)));
  document.addEventListener('visibilitychange', () => log('APP', document.visibilityState));
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest?.('button');
    if (b) log('TAP', (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 40));
  }, true);
  for (const level of ['warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => { log(level.toUpperCase(), args.map(String).join(' ')); original(...args); };
  }
  if (!showButton) return;
  const btn = document.createElement('button');
  btn.textContent = 'LOG';
  btn.setAttribute('aria-label', 'Export logs');
  btn.style.cssText = 'position:fixed;left:4px;top:42px;z-index:9999;padding:4px 8px;font-size:10px;border-radius:6px;background:#141720cc;color:#F3D97C;border:1px solid #D4AF3766';
  btn.onclick = () => void exportLogs();
  document.body.appendChild(btn);
}
