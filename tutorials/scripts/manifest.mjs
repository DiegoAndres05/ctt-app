// tutorials:manifest — rebuilds manifest.json from the catalog and what exists on disk.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, paths, readJson, systemVersion } from './lib/config.mjs';

const catalog = readJson(join(ROOT, 'storyboards/catalog.json'));
const rel = (p) => p.replace(ROOT + '/', '');
const has = (p) => existsSync(p);

const tutorials = catalog.tutorials.map((t) => {
  const files = {
    storyboard: paths.storyboard(t.id),
    narration: join(paths.audio(t.id), 'timing.json'),
    recording: join(paths.recording(t.id), 'screen.mp4'),
    events: join(paths.recording(t.id), 'events.json'),
    video: join(paths.output, `${t.id}.mp4`),
    srt: join(paths.captions(t.id), `${t.id}.es.srt`),
    vtt: join(paths.captions(t.id), `${t.id}.es.vtt`),
    thumbnail: join(paths.thumbnails, `${t.id}.jpg`),
    script: join(paths.scripts, `${t.id}.guion.md`),
    transcript: join(paths.scripts, `${t.id}.transcripcion.txt`),
    qaReport: join(paths.reports(t.id), 'qa-report.md'),
  };
  const present = Object.fromEntries(Object.entries(files).filter(([, p]) => has(p)).map(([k, p]) => [k, rel(p)]));
  const qa = has(join(paths.reports(t.id), 'qa.json')) ? readJson(join(paths.reports(t.id), 'qa.json')) : null;
  const productionStatus = t.mergedInto ? `merged:${t.mergedInto}` : present.video ? 'rendered' : present.recording ? 'recorded' : present.narration ? 'narrated' : present.storyboard ? 'storyboarded' : 'planned';
  return {
    id: t.id,
    category: t.category,
    module: t.module,
    title: t.title,
    description: t.description,
    role: t.role,
    estimatedDuration: t.estimatedDuration,
    actualDurationSec: qa?.durationSec ?? null,
    systemVersion: systemVersion(),
    pilot: Boolean(t.pilot),
    ...(t.mergedInto ? { mergedInto: t.mergedInto, note: t.note } : {}),
    files: present,
    productionStatus,
    validationStatus: qa?.status ?? 'pending',
  };
});

const manifest = {
  academy: 'Academia CTTAdmin',
  generatedAt: new Date().toISOString(),
  systemVersion: systemVersion(),
  categories: catalog.categories,
  totals: {
    planned: tutorials.filter((t) => !t.mergedInto).length,
    rendered: tutorials.filter((t) => t.productionStatus === 'rendered').length,
    validated: tutorials.filter((t) => t.validationStatus.startsWith('passed')).length,
  },
  tutorials,
};
writeFileSync(join(ROOT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`manifest.json: ${manifest.totals.planned} tutoriales, ${manifest.totals.rendered} renderizados, ${manifest.totals.validated} validados`);
