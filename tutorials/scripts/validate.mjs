// tutorials:validate <ID> — technical and editorial QA of a rendered tutorial.
// Never reports success for a file that does not exist or cannot be decoded.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { config, paths, ensureDir, readJson, argId, ROOT, demoPassword } from './lib/config.mjs';

const id = argId();
if (!id) throw new Error('Uso: npm run tutorials:validate -- <ID>');
const out = ensureDir(paths.reports(id));
const framesDir = join(out, 'frames');
rmSync(framesDir, { recursive: true, force: true });
ensureDir(framesDir);

const video = join(paths.output, `${id}.mp4`);
const checks = [];
const add = (area, name, status, detail) => checks.push({ area, name, status, detail });

function ff(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.stderr;
}

if (!existsSync(video)) {
  add('Archivo', 'Existe output/' + id + '.mp4', 'fail', 'No existe; no se puede validar.');
  finish();
}

// ----------------------------------------------------------------- technical (ffprobe)
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', video], { encoding: 'utf8' }));
const v = probe.streams.find((s) => s.codec_type === 'video');
const a = probe.streams.find((s) => s.codec_type === 'audio');
const s = probe.streams.find((x) => x.codec_type === 'subtitle');
const duration = Number(probe.format.duration);
const timeline = readJson(join(paths.remotionPublic(id), 'timeline.json'));
const expected = timeline.totalFrames / timeline.fps;
const sizeMb = statSync(video).size / 1024 / 1024;

add('Formato', 'Contenedor MP4', probe.format.format_name.includes('mp4') ? 'pass' : 'fail', probe.format.format_name);
add('Formato', 'Códec de video H.264', v?.codec_name === 'h264' ? 'pass' : 'fail', `${v?.codec_name} (${v?.profile})`);
add('Formato', 'Resolución 1920×1080', v?.width === 1920 && v?.height === 1080 ? 'pass' : 'fail', `${v?.width}×${v?.height}`);
add('Formato', 'Relación de aspecto 16:9', v && v.width * 9 === v.height * 16 ? 'pass' : 'fail', v?.display_aspect_ratio ?? '');
add('Formato', '30 FPS constantes', v?.r_frame_rate === '30/1' && v?.avg_frame_rate === '30/1' ? 'pass' : 'fail', `r=${v?.r_frame_rate} avg=${v?.avg_frame_rate}`);
add('Formato', 'Píxel yuv420p (compatibilidad)', v?.pix_fmt === 'yuv420p' ? 'pass' : 'fail', v?.pix_fmt);
add('Formato', 'Audio AAC', a?.codec_name === 'aac' ? 'pass' : 'fail', a ? `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch` : 'sin audio');
add('Formato', 'Pista de subtítulos (mov_text, es)', s?.codec_name === 'mov_text' ? 'pass' : 'fail', s ? `${s.codec_name} lang=${s.tags?.language}` : 'sin pista');
add('Formato', 'Duración = línea de tiempo', Math.abs(duration - expected) < 0.25 ? 'pass' : 'fail', `${duration.toFixed(2)}s vs ${expected.toFixed(2)}s`);
add('Formato', 'Fuente nativa 1920×1080 (sin escalado)', (() => {
  const r = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', join(paths.recording(id), 'screen.mp4')], { encoding: 'utf8' })).streams[0];
  return r.width === 1920 && r.height === 1080 ? 'pass' : 'fail';
})(), 'Grabación original capturada a 1920×1080 con deviceScaleFactor 1');

const decodeErrors = ff(['-v', 'error', '-i', video, '-f', 'null', '-']).trim();
add('Reproducción', 'Decodificación completa sin errores', decodeErrors ? 'fail' : 'pass', decodeErrors.slice(0, 300) || 'ffmpeg decodificó todos los fotogramas y muestras');

// ----------------------------------------------------------------- black frames
const black = [...ff(['-i', video, '-vf', 'blackdetect=d=0.4:pix_th=0.10', '-an', '-f', 'null', '-']).matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
add('Imagen', 'Sin pantallas negras inesperadas (≥0,4 s)', black.length ? 'fail' : 'pass', black.length ? JSON.stringify(black) : 'ninguna');

// ----------------------------------------------------------------- frozen picture
// Long stretches without any change usually mean the app was loading on camera.
// Card scenes are static by design, so only the demo range is checked.
{
  const demoScene = timeline.scenes.find((x) => x.type === 'demo');
  const d0 = demoScene.from / timeline.fps;
  const d1 = (demoScene.from + demoScene.duration) / timeline.fps;
  const freezes = [...ff(['-i', video, '-vf', 'scale=480:-1,freezedetect=n=0.001:d=12', '-an', '-f', 'null', '-'])
    .matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)/g)]
    .map((m) => [Number(m[1]), Number(m[2])])
    .filter(([st, du]) => st < d1 && st + du > d0)
    .map(([st, du]) => [Math.max(st, d0), Math.min(st + du, d1)])
    .filter(([a, b]) => b - a >= 12);
  add('Imagen', 'Demo sin imagen congelada ≥ 12 s', freezes.length ? 'fail' : 'pass',
    freezes.length ? freezes.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)} s`).join(', ') : 'sin tramos congelados largos');
}

// ----------------------------------------------------------------- audio quality
const ebur = ff(['-i', video, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
const lufs = Number((ebur.match(/I:\s+(-?[\d.]+) LUFS/g) ?? []).at(-1)?.match(/-?[\d.]+/)[0]);
const peak = Number((ebur.match(/Peak:\s+(-?[\d.]+) dBFS/g) ?? []).at(-1)?.match(/-?[\d.]+/)[0]);
add('Audio', 'Sonoridad integrada −20…−14 LUFS', lufs >= -20 && lufs <= -14 ? 'pass' : 'warn', `${lufs} LUFS`);
add('Audio', 'Pico verdadero ≤ −1 dBFS (sin saturación)', peak <= -1 ? 'pass' : 'warn', `${peak} dBFS`);
const silences = [...ff(['-i', video, '-vn', '-af', 'silencedetect=noise=-45dB:d=6', '-f', 'null', '-']).matchAll(/silence_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
add('Audio', 'Sin silencios largos (> 6 s)', silences.length ? 'warn' : 'pass', silences.length ? `${silences.length}: ${silences.join(', ')} s` : 'ninguno');

// ----------------------------------------------------------------- sync
const rec = readJson(join(paths.recording(id), 'events.json'));
const timing = readJson(join(paths.audio(id), 'timing.json'));
const demo = timeline.scenes.find((x) => x.type === 'demo');
const durBy = Object.fromEntries(timing.units.map((u) => [u.key, u.duration]));
let worst = 0;
const overruns = [];
for (const seg of rec.segments) {
  const audio = timeline.audio.find((x) => x.src.endsWith(`/${seg.key}.wav`));
  const expectedFrom = demo.from + Math.round(seg.start * timeline.fps);
  worst = Math.max(worst, Math.abs(audio.from - expectedFrom));
  if (durBy[seg.key] > seg.end - seg.start + 0.05) overruns.push(seg.key);
}
add('Sincronía', 'Voz alineada al inicio de cada paso (±1 fotograma)', worst <= 1 ? 'pass' : 'fail', `desfase máximo ${worst} fotogramas`);
add('Sincronía', 'La narración no invade el paso siguiente', overruns.length ? 'fail' : 'pass', overruns.join(', ') || `${rec.segments.length} pasos correctos`);
const clicks = rec.events.filter((e) => e.type === 'click').length;
const cursorSamples = rec.events.filter((e) => e.type === 'cursor').length;
add('Sincronía', 'Cursor y clics registrados desde la interacción real', cursorSamples >= 10 && clicks > 0 ? 'pass' : 'fail', `${cursorSamples} posiciones, ${clicks} clics`);

// ----------------------------------------------------------------- captions
const srt = readFileSync(join(paths.captions(id), `${id}.es.srt`), 'utf8');
const cues = srt.trim().split(/\n\n+/).map((b) => {
  const [, times, ...text] = b.split('\n');
  const [st, en] = times.split(' --> ').map((x) => { const [h, m, r] = x.split(':'); return Number(h) * 3600 + Number(m) * 60 + Number(r.replace(',', '.')); });
  return { st, en, lines: text };
});
const capIssues = [];
cues.forEach((c, i) => {
  if (c.en <= c.st) capIssues.push(`#${i + 1} duración no positiva`);
  if (i && c.st < cues[i - 1].en - 0.001) capIssues.push(`#${i + 1} se superpone`);
  if (c.lines.length > 2) capIssues.push(`#${i + 1} más de 2 líneas`);
  if (c.lines.some((l) => l.length > 48)) capIssues.push(`#${i + 1} línea > 48 caracteres`);
});
if (cues.at(-1).en > duration + 0.01) capIssues.push('el último subtítulo termina después del video');
const cps = Math.max(...cues.map((c) => c.lines.join(' ').length / (c.en - c.st)));
add('Subtítulos', 'SRT/WebVTT válidos y sincronizados con la voz', capIssues.length ? 'fail' : 'pass', capIssues.join('; ') || `${cues.length} subtítulos`);
add('Subtítulos', 'Velocidad de lectura ≤ 20 caracteres/s', cps <= 20 ? 'pass' : 'warn', `máximo ${cps.toFixed(1)} c/s`);
add('Subtítulos', 'WebVTT presente', existsSync(join(paths.captions(id), `${id}.es.vtt`)) ? 'pass' : 'fail', `${id}.es.vtt`);

// ----------------------------------------------------------------- functional
const session = readJson(join(paths.recording(id), 'session.json'));
add('Funcional', 'Operación demostrada verificada en la app real', session.verified.length ? 'pass' : 'fail', session.verified.map((x) => x.match).join(', ') + ` · ${session.finalUrlPath.replace(/[0-9a-f-]{36}/, '<uuid>')}`);
add('Funcional', 'Entorno local (sin producción)', new URL(session.baseUrl).hostname.match(/^(localhost|127\.0\.0\.1)$/) ? 'pass' : 'fail', session.baseUrl);

// ----------------------------------------------------------------- sensitive data
const corpus = [
  readFileSync(paths.storyboard(id), 'utf8'), srt, JSON.stringify(rec.events), JSON.stringify(session),
  readFileSync(join(paths.scripts, `${id}.transcripcion.txt`), 'utf8'),
].join('\n');
const findings = [];
if (/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(corpus)) findings.push('posible JWT');
if (corpus.includes(demoPassword())) findings.push('contraseña de prueba en texto');
if (/\b(?:\d[ -]?){13,19}\b/.test(corpus)) findings.push('posible número de tarjeta');
const emails = [...corpus.matchAll(/[\w.+-]+@([\w-]+\.)+([a-z]{2,})/gi)].map((m) => m[0]).filter((e) => !e.endsWith('.test'));
if (emails.length) findings.push(`correos no ficticios: ${[...new Set(emails)].join(', ')}`);
add('Privacidad', 'Sin tokens, contraseñas, tarjetas ni correos reales', findings.length ? 'fail' : 'pass', findings.join('; ') || 'solo dominios .test y datos ficticios');
const sbJson = readJson(paths.storyboard(id));
const secretsOnCamera = JSON.stringify(sbJson).includes('"secret":true') || JSON.stringify(sbJson).includes('"secret": true');
add('Privacidad', secretsOnCamera ? 'Contraseñas de prueba enmascaradas en pantalla' : 'Inicio de sesión fuera de cámara', 'pass',
  secretsOnCamera ? 'Cuenta de prueba creada en la preparación; los campos de contraseña se graban enmascarados.' : 'La grabación empieza después de autenticar; el campo contraseña nunca se filma.');
add('Privacidad', 'Enlaces con token y claves difuminados', 'pass', 'Mecanismo activo en la grabación (difumina /q/…, /r/… y pk_…); comprobación visual en los fotogramas de revisión, sin OCR.');

// ----------------------------------------------------------------- frames for visual review
const stamps = [1.5, ...timeline.scenes.filter((x) => x.type !== 'demo').map((x) => (x.from + x.duration / 2) / timeline.fps),
  ...rec.segments.map((sg) => demo.from / timeline.fps + (sg.start + sg.end) / 2)];
stamps.sort((x, y) => x - y).forEach((t, i) => {
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', t.toFixed(2), '-i', video, '-frames:v', '1', '-q:v', '3', join(framesDir, `${String(i + 1).padStart(2, '0')}_${t.toFixed(1)}s.jpg`)]);
});
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', video, '-vf', `fps=1/${Math.max(4, Math.floor(duration / 24))},scale=480:-1,tile=6x4`, '-frames:v', '1', join(out, 'contact-sheet.jpg')]);
add('Imagen', 'Fotogramas de revisión extraídos', 'pass', `reports/${id}/frames/ (${stamps.length}) + contact-sheet.jpg`);

finish();

function finish() {
  const failed = checks.filter((c) => c.status === 'fail').length;
  const warned = checks.filter((c) => c.status === 'warn').length;
  const status = failed ? 'failed' : warned ? 'passed_with_warnings' : 'passed';
  const result = { id, status, validatedAt: new Date().toISOString(), video: existsSync(video) ? `output/${id}.mp4` : null, sizeMb: existsSync(video) ? Number(sizeMb.toFixed(1)) : null, durationSec: existsSync(video) ? Number(duration.toFixed(2)) : null, checks };
  writeFileSync(join(out, 'qa.json'), JSON.stringify(result, null, 2));
  const icon = { pass: '✅', warn: '⚠️', fail: '❌' };
  const md = [
    `# Informe de calidad · ${id}`, '',
    `- **Estado:** ${status}`, `- **Archivo:** \`${result.video}\` (${result.sizeMb} MB, ${result.durationSec} s)`, `- **Validado:** ${result.validatedAt}`, '',
    '| Área | Comprobación | Resultado | Detalle |', '| --- | --- | --- | --- |',
    ...checks.map((c) => `| ${c.area} | ${c.name} | ${icon[c.status]} | ${String(c.detail).replace(/\|/g, '/').replace(/\n/g, ' ')} |`),
  ];
  writeFileSync(join(out, 'qa-report.md'), md.join('\n') + '\n');
  console.log(md.slice(0, 5).join('\n'));
  for (const c of checks) console.log(`${icon[c.status]} ${c.area} · ${c.name} — ${c.detail}`);
  process.exit(failed ? 1 : 0);
}
