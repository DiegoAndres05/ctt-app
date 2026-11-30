// tutorials:render <ID> — composes the final tutorial with Remotion and packages it.
// Produces: output/<ID>.mp4 (H.264/AAC 1920x1080 30 fps + soft es subtitle track),
// captions/<ID>/<ID>.es.{srt,vtt}, thumbnails/<ID>.{png,jpg}, scripts-out/<ID>.{md,txt}.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { ROOT, config, paths, ensureDir, readJson, argId } from './lib/config.mjs';
import { buildTimeline, writeCaptionFiles } from './lib/timeline.mjs';

const id = argId();
if (!id) throw new Error('Uso: npm run tutorials:render -- <ID>');

const timeline = buildTimeline(id);
const captionFiles = writeCaptionFiles(id, timeline.captions);
console.log(`Timeline: ${(timeline.totalFrames / timeline.fps).toFixed(1)}s, ${timeline.scenes.length} escenas, ${timeline.captions.length} subtítulos`);

// Script + transcript (written form, as shown in captions).
const sb = readJson(paths.storyboard(id));
const timing = readJson(join(paths.audio(id), 'timing.json'));
ensureDir(paths.scripts);
const scriptMd = [`# ${id} · ${sb.title}`, '', `**Categoría:** ${sb.category}  `, `**Rol:** ${sb.roleLabel}  `, `**Voz:** ${timing.voice} (macOS, local)`, ''];
for (const scene of sb.scenes) {
  if (scene.type === 'demo') {
    for (const [i, seg] of scene.segments.entries()) {
      scriptMd.push(`## Paso ${i + 1} — ${seg.step}`, '', seg.narration, '', ...seg.actions.map((a) => `- \`${a.do}\` ${JSON.stringify(a.target ?? a.pattern ?? a.ms ?? '')}`), '');
    }
  } else if (scene.narration) {
    scriptMd.push(`## ${scene.eyebrow ?? scene.key}`, '', scene.narration, '');
  }
}
writeFileSync(join(paths.scripts, `${id}.guion.md`), scriptMd.join('\n'));
writeFileSync(join(paths.scripts, `${id}.transcripcion.txt`), timing.units.map((u) => u.text).join('\n\n') + '\n');

// Bundle once, render the video and a thumbnail.
const publicDir = join(ROOT, 'remotion', 'public');
const serveUrl = await bundle({ entryPoint: join(ROOT, 'remotion/src/index.ts'), publicDir });
const inputProps = { timeline };
const composition = await selectComposition({ serveUrl, id: 'Tutorial', inputProps });

ensureDir(paths.thumbnails);
const thumbPng = join(paths.thumbnails, `${id}.png`);
await renderStill({ serveUrl, composition, inputProps, offthreadVideoCacheSizeInBytes: 256 * 1024 * 1024, output: thumbPng, frame: Math.min(75, composition.durationInFrames - 1) });
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', thumbPng, '-vf', 'scale=1280:720', '-q:v', '3', join(paths.thumbnails, `${id}.jpg`)]);

const work = ensureDir(join(ROOT, 'output', '.work'));
const raw = join(work, `${id}.raw.mp4`);
const concurrency = Math.max(1, Math.min(config.video.renderConcurrency, os.cpus().length - 2));
let last = -1;
const started = Date.now();
const renderOnce = () => renderMedia({
  serveUrl,
  composition,
  inputProps,
  codec: 'h264',
  crf: 10, // near-lossless intermediate; the final quality is set when packaging
  x264Preset: config.video.x264Preset,
  pixelFormat: 'yuv420p',
  audioCodec: 'aac',
  audioBitrate: '192k',
  outputLocation: raw,
  concurrency,
  onProgress: ({ progress }) => {
    const pct = Math.floor(progress * 100);
    if (pct % 10 === 0 && pct !== last) {
      last = pct;
      console.log(`render ${pct}% (${((Date.now() - started) / 1000).toFixed(0)}s)`);
    }
  },
  timeoutInMilliseconds: 900000,
  // Keep the frame-extraction cache small: the default grows until macOS swaps and the
  // compositor is killed on 16 GB machines running Docker at the same time.
  offthreadVideoCacheSizeInBytes: 512 * 1024 * 1024,
  offthreadVideoThreads: 2,
});
// The compositor can drop its connection under memory pressure: retry once before failing.
try {
  await renderOnce();
} catch (err) {
  console.warn(`Reintentando render tras error: ${String(err.message).split('\n')[0]}`);
  last = -1;
  await renderOnce();
}

// Package: add a soft Spanish subtitle track (not default: captions are already burned in)
// plus container metadata, and move the moov atom up front for streaming.
ensureDir(paths.output);
const final = join(paths.output, `${id}.mp4`);
execFileSync('ffmpeg', [
  '-y', '-v', 'error', '-i', raw, '-i', captionFiles.srt,
  '-map', '0:v', '-map', '0:a', '-map', '1:s',
  // Remotion composes from JPEG frames (full-range yuvj420p); convert to broadcast-range
  // yuv420p, the format every player and LMS expects.
  '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p',
  '-c:v', 'libx264', '-crf', String(config.video.crf), '-preset', config.video.x264Preset,
  '-profile:v', 'high', '-color_range', 'tv', '-r', String(config.video.fps),
  '-c:a', 'copy', '-c:s', 'mov_text',
  '-metadata', `title=${id} · ${timeline.title}`,
  '-metadata', `comment=${timeline.academyName} · v${timeline.systemVersion}`,
  '-metadata:s:a:0', 'language=spa', '-metadata:s:s:0', 'language=spa', '-disposition:s:0', '0',
  '-movflags', '+faststart', final,
]);
rmSync(raw, { force: true });
rmSync(join(paths.remotionPublic(id), 'frames'), { recursive: true, force: true });
console.log(`Video final: ${final} (render ${((Date.now() - started) / 1000).toFixed(0)}s, concurrency ${concurrency})`);
