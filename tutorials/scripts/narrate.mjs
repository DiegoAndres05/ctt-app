// tutorials:narrate <ID> — one WAV per narrated scene/segment with macOS `say` (local, free).
// Writes audio/<ID>/<key>.wav and audio/<ID>/timing.json with measured durations; the
// recorder paces each demo step to those durations so voice and actions stay in sync.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { config, paths, ensureDir, readJson, argId } from './lib/config.mjs';

export function narrationUnits(storyboard) {
  const units = [];
  for (const scene of storyboard.scenes) {
    if (scene.type === 'demo') {
      for (const seg of scene.segments) units.push({ key: seg.key, scene: scene.key, text: seg.narration });
    } else if (scene.narration) {
      units.push({ key: scene.key, scene: scene.key, text: scene.narration });
    }
  }
  return units;
}

/** Spoken form: apply the pronunciation lexicon (captions keep the written form). */
export function spoken(text) {
  let out = text.replace(/\u2011/g, '-');
  for (const [from, to] of Object.entries(config.tts.lexicon)) out = out.split(from).join(to);
  return out;
}

export function probeDuration(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(String(out).trim());
}

function synthesize(text, wavPath) {
  const aiff = wavPath.replace(/\.wav$/, '.aiff');
  // `say` occasionally hangs when the speech daemon is busy: time out and retry.
  for (let attempt = 1; ; attempt++) {
    try {
      execFileSync('say', ['-v', config.tts.voice, '-r', String(config.tts.rate), '-o', aiff, spoken(text)], { timeout: 90000 });
      break;
    } catch (err) {
      if (attempt >= 3) throw err;
      console.warn(`say falló (intento ${attempt}), reintentando…`);
    }
  }
  // Mono 48 kHz, gentle high-pass + loudness normalisation for a consistent voice level.
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', aiff,
    '-af', 'highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=7,apad=pad_dur=0.05',
    '-ar', String(config.tts.sampleRate), '-ac', '1', wavPath,
  ]);
  rmSync(aiff);
}

async function main() {
  const id = argId();
  if (!id) throw new Error('Uso: npm run tutorials:narrate -- <ID>');
  if (config.tts.engine !== 'macos-say') throw new Error(`Motor TTS no soportado: ${config.tts.engine}`);
  const sb = readJson(paths.storyboard(id));
  const dir = ensureDir(paths.audio(id));
  const units = narrationUnits(sb);
  const timing = { id, voice: config.tts.voice, rate: config.tts.rate, generatedAt: new Date().toISOString(), units: [] };
  for (const u of units) {
    const file = join(dir, `${u.key}.wav`);
    synthesize(u.text, file);
    const duration = probeDuration(file);
    timing.units.push({ ...u, file: `${u.key}.wav`, duration });
    console.log(`${u.key.padEnd(10)} ${duration.toFixed(2)}s`);
  }
  writeFileSync(join(dir, 'timing.json'), JSON.stringify(timing, null, 2));
  const total = timing.units.reduce((s, u) => s + u.duration, 0);
  console.log(`Narración total: ${total.toFixed(1)}s (${units.length} segmentos)`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
