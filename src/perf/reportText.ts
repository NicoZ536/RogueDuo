/** Plain-text rendering of a BenchmarkReport (German) for the settings, the harness and bug reports. Pure. */
import type { BenchmarkReport, StageResult } from './benchScore';

const PRESET_TEXT = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch', ultra: 'Ultra' } as const;

const LIMIT_TEXT = {
  display: 'Bildschirm (Gerät hält die Bildwiederholrate)',
  gpu: 'GPU / Füllrate (weniger Pixel helfen)',
  cpu: 'CPU / Geometrie (Auflösung hilft nicht)',
  mixed: 'CPU und GPU',
  unknown: 'unbekannt',
} as const;

const INVALID_TEXT = {
  '': '',
  hidden: 'Die Seite war während des Tests nicht sichtbar.',
  canvas_hidden: 'Der Spiel-Canvas wurde nicht angezeigt (display: none oder ohne Größe).',
  throttled: 'Der Browser hat die Bildausgabe gedrosselt (keine Animation-Frames).',
  suspended: 'Die Seite wurde während einer Messung angehalten.',
  too_few_frames: 'Zu wenige Bilder für eine Aussage.',
  context_lost: 'Der WebGL-Kontext ging verloren.',
  not_rendering: 'Der Renderer hat nichts gezeichnet.',
} as const;

function pad(s: string, n: number): string {
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}
function num(v: number, digits = 1, width = 7): string {
  const s = v.toFixed(digits);
  return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}

function stageLine(s: StageResult): string {
  const gpu = s.gpuMs >= 0 ? num(s.gpuMs, 1, 6) : '     –';
  return `${pad(s.label, 22)}${num(s.fps, 1)}${num(s.fpsP95, 1)}${num(s.avgMs, 2, 8)}${num(s.p95Ms, 2, 8)}${num(s.cpuMs, 2, 7)}${gpu}${num(s.drawCalls, 0, 6)}${num(s.triangles / 1000, 1, 8)}k  ${s.width}×${s.height}@${s.scale.toFixed(2)}  ${s.frames}${s.valid ? '' : ' (!)'}`;
}

export function formatReportText(r: BenchmarkReport): string {
  const d = r.device;
  const lines: string[] = [];
  if (d.softwareRenderer) lines.push('ACHTUNG: Software-Renderer — die Zahlen sind KEINE Gerätewerte.', '');
  if (r.valid) {
    lines.push(`Punkte: ${r.score} / 100     Empfohlene Stufe: ${PRESET_TEXT[r.preset]}`);
  } else {
    lines.push(`UNGÜLTIG (${r.invalidReason}): ${INVALID_TEXT[r.invalidReason]}`);
  }
  lines.push(
    `Bildwiederholrate: ~${r.refreshHz} Hz${r.refreshSnapped ? '' : ' (Untergrenze — Gerät lief nie im Takt des Bildschirms)'}`,
    `Engpass (30 Figuren, Hoch): ${LIMIT_TEXT[r.limitedBy]}`,
    `Schatten kosten ${r.shadowCostMs.toFixed(2)} ms · Nachbearbeitung ${r.postCostMs.toFixed(2)} ms · 60 % Auflösung spart ${(r.scaleGain * 100).toFixed(0)} %`,
    `Speicher: JS-Heap ${r.memory.heapMb >= 0 ? `bis ${r.memory.heapMb.toFixed(0)} MB` : 'nicht messbar (der Browser gibt ihn nicht preis)'} · Grafik ${r.memory.geometries} Geometrien, ${r.memory.textures} Texturen, ${r.memory.programs} Shader`,
    `Dauer: ${(r.durationMs / 1000).toFixed(1)} s · Seed ${r.seed}`,
    '',
    `${pad('Abschnitt', 22)}    fps fps p95   Ø ms  p95 ms CPU ms GPU ms Draws Dreiecke  Auflösung  Bilder`,
  );
  for (const s of r.stages) lines.push(stageLine(s));
  lines.push(
    '',
    `Gerät: ${d.webglRenderer || 'unbekannter Renderer'}${d.webglVendor ? ' (' + d.webglVendor + ')' : ''}`,
    `Canvas ${d.canvasWidth}×${d.canvasHeight} (CSS ${d.cssWidth}×${d.cssHeight}, DPR ${d.devicePixelRatio}) · Kerne ${d.hardwareConcurrency || '?'} · RAM ${d.deviceMemory || '?'} GB · GPU-Timer ${d.gpuTimer ? 'ja' : 'nein'}`,
    d.userAgent,
  );
  return lines.join('\n');
}
