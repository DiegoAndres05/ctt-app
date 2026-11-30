// Builds the Remotion timeline from storyboard + narration timing + recording events,
// and the caption cues shared by the burned-in subtitles and the SRT/WebVTT sidecars.
import { copyFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { config, paths, ensureDir, readJson, systemVersion } from './config.mjs';

const LEAD = 0.6; // seconds of silence before narration in card scenes
const TAIL = 0.9; // seconds after narration before the scene fades out

function fmtDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')} min`;
}

/** Split a narration into readable cues (≤ 2 lines × ~44 chars), timed by character share. */
export function cuesFor(text, start, duration) {
  const sentences = text.match(/[^.!?;:]+[.!?;:]?/g).map((s) => s.trim()).filter(Boolean);
  const chunks = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > 84 && current) {
        chunks.push(current.trim());
        current = w;
      } else current = `${current} ${w}`;
    }
    if (current.trim()) chunks.push(current.trim());
  }
  // Merge very short trailing chunks into the previous one when they fit.
  const merged = [];
  for (const c of chunks) {
    const prev = merged.at(-1);
    if (prev && c.length < 18 && prev.length + c.length < 84) merged[merged.length - 1] = `${prev} ${c}`;
    else merged.push(c);
  }
  const total = merged.reduce((s, c) => s + c.length, 0);
  let t = start;
  return merged.map((c) => {
    const d = (c.length / total) * duration;
    const cue = { start: Number(t.toFixed(3)), end: Number((t + d).toFixed(3)), text: twoLines(c) };
    t += d;
    return cue;
  });
}

function twoLines(text) {
  if (text.length <= 44) return text;
  const mid = Math.floor(text.length / 2);
  let best = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ' && (best === -1 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  }
  return best === -1 ? text : `${text.slice(0, best)}\n${text.slice(best + 1)}`;
}

export function buildTimeline(id) {
  const sb = readJson(paths.storyboard(id));
  const timing = readJson(join(paths.audio(id), 'timing.json'));
  const rec = readJson(join(paths.recording(id), 'events.json'));
  const fps = config.video.fps;
  const audioBy = Object.fromEntries(timing.units.map((u) => [u.key, u]));
  const pub = ensureDir(paths.remotionPublic(id));

  const scenes = [];
  const audio = [];
  const captions = [];
  let cursor = 0; // seconds

  const placeAudio = (key, at) => {
    const u = audioBy[key];
    copyFileSync(join(paths.audio(id), u.file), join(pub, u.file));
    audio.push({ src: `${id}/${u.file}`, from: Math.round(at * fps) });
    captions.push(...cuesFor(u.text, at, u.duration));
  };

  for (const scene of sb.scenes) {
    let dur;
    const base = { key: scene.key, type: scene.type };
    if (scene.type === 'demo') {
      // Pre-extract the recording as a JPEG sequence (one file per output frame). Remotion
      // then only loads images, avoiding in-render video decoding, which exhausted memory
      // on a 16 GB Mac running Docker (compositor crashes / "Target closed").
      const framesDir = join(pub, 'frames');
      rmSync(framesDir, { recursive: true, force: true });
      ensureDir(framesDir);
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(paths.recording(id), 'screen.mp4'),
        '-vf', `fps=${fps}`, '-q:v', '2', '-start_number', '0', join(framesDir, '%05d.jpg')]);
      const frameCount = readdirSync(framesDir).length;
      dur = rec.duration;
      for (const seg of rec.segments) placeAudio(seg.key, cursor + seg.start);
      scenes.push({ ...base, src: `${id}/frames`, frameCount, durationSec: rec.duration, events: rec.events, from: Math.round(cursor * fps), duration: Math.round(dur * fps) });
    } else {
      const u = audioBy[scene.key];
      dur = u ? Math.max(scene.durationSec ?? 0, LEAD + u.duration + TAIL) : scene.durationSec;
      if (scene.type === 'outro') dur = Math.max(dur, 5);
      if (u) placeAudio(scene.key, cursor + LEAD);
      const { narration, durationSec, ...content } = scene;
      scenes.push({ ...content, from: Math.round(cursor * fps), duration: Math.round(dur * fps) });
    }
    cursor += dur;
  }

  const totalFrames = Math.round(cursor * fps);
  const timeline = {
    id,
    title: sb.title,
    subtitle: sb.subtitle,
    category: sb.category,
    roleLabel: sb.roleLabel,
    durationLabel: fmtDuration(cursor),
    productName: config.product.name,
    academyName: `Academia ${config.product.name}`,
    systemVersion: systemVersion(),
    fps,
    width: config.video.width,
    height: config.video.height,
    totalFrames,
    burnInCaptions: config.video.burnInCaptions,
    brand: config.brand,
    scenes,
    audio,
    captions,
  };
  writeFileSync(join(pub, 'timeline.json'), JSON.stringify(timeline));
  return timeline;
}

// ------------------------------------------------------------------ caption files
const pad = (n, w = 2) => String(n).padStart(w, '0');
function stamp(sec, sep) {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(ms % 1000, 3)}`;
}

export function writeCaptionFiles(id, cues) {
  const dir = ensureDir(paths.captions(id));
  const srt = cues.map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${c.text}\n`).join('\n');
  const vtt = 'WEBVTT\nLanguage: es-419\n\n' + cues.map((c, i) => `${i + 1}\n${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text}\n`).join('\n');
  writeFileSync(join(dir, `${id}.es.srt`), srt);
  writeFileSync(join(dir, `${id}.es.vtt`), vtt);
  return { srt: join(dir, `${id}.es.srt`), vtt: join(dir, `${id}.es.vtt`) };
}
