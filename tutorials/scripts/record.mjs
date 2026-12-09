// tutorials:record <ID> — executes the storyboard's demo against the local app with
// human pacing and records native 1920x1080 frames through the Chrome DevTools screencast.
//
// Phases:
//   1. setup (off camera, fast): reusable flows from scenarios/flows.json create the
//      prerequisites through the real UI (e.g. a verified pre-reservation), possibly with
//      other roles, and remember values ({{vars.x}}) for the demo.
//   2. demo (on camera): each segment runs its actions with human pacing and lasts at
//      least as long as its narration (audio/<ID>/timing.json).
//
// Output (recordings/<ID>/): screen.mp4 (original, CFR 30 fps), events.json (overlay
// timeline), session.json (fictitious persona, verified results, remembered values).
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import os from 'node:os';
import { config, paths, ensureDir, readJson, argId, ROOT } from './lib/config.mjs';
import { launch, newSession, signIn } from './lib/browser.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------------------------------------------------------- data templating
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function pickPersona(dir) {
  const { firsts, lasts } = readJson(join(ROOT, 'scenarios/personas.json'));
  const counterFile = join(dir, '..', '.persona-index');
  const n = existsSync(counterFile) ? Number(readFileSync(counterFile, 'utf8')) || 50 : 50;
  writeFileSync(counterFile, String(n + 1));
  const first = firsts[n % firsts.length];
  const last = lasts[Math.floor(n / firsts.length) % lasts.length];
  return {
    first,
    last,
    slug: `${strip(first)}.${strip(last)}`,
    tag: `${strip(last).replace(/[^a-z0-9]/g, "")}${n}`,
    email: `${strip(first)}.${strip(last)}@correo-demo.test`,
    phone: `300555${String(1000 + (n % 9000)).padStart(4, '0')}`,
  };
}

function isoDatePlus(days) {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: config.app.timezoneId }));
  now.setDate(now.getDate() + days);
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function template(value, ctx) {
  if (value === undefined || value === null) return value;
  return String(value).replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, expr) => {
    const date = expr.match(/^date([+-]+\d+)$/);
    if (date) return isoDatePlus(Number(date[1]));
    if (expr === 'today') return isoDatePlus(0);
    const [root, key] = expr.split('.');
    if (root === 'persona') return ctx.persona[key];
    if (root === 'vars') {
      if (!(key in ctx.vars)) throw new Error(`Variable no definida: vars.${key}`);
      return ctx.vars[key];
    }
    throw new Error(`Variable de plantilla desconocida: ${expr}`);
  });
}

function tpl(obj, ctx) {
  if (!obj || typeof obj !== 'object') return typeof obj === 'string' ? template(obj, ctx) : obj;
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, typeof v === 'string' ? template(v, ctx) : v]));
}

// ---------------------------------------------------------------- recorder
class Recorder {
  constructor(page, outDir) {
    this.page = page;
    this.outDir = outDir;
    // Frames go to the system temp dir (not indexed by Spotlight, never inside the repo).
    this.framesDir = ensureDir(join(os.tmpdir(), 'cttadmin-tutorial-frames', String(process.pid)));
    this.frames = [];
    this.events = [];
    this.cursor = { x: config.video.width * 0.55, y: config.video.height * 0.45 };
    this.t0 = null;
    this.cuts = []; // [start, end] seconds removed from the final recording (app loading)
    this.fast = true; // setup phase: no pacing, no logging
  }

  now() {
    return this.t0 === null ? 0 : (performance.now() - this.t0) / 1000;
  }

  log(event) {
    if (this.fast) return;
    this.events.push({ t: Number(this.now().toFixed(3)), ...event });
  }

  pause(ms) {
    return this.fast ? Promise.resolve() : sleep(ms);
  }

  async start() {
    this.fast = false;
    this.cdp = await this.page.context().newCDPSession(this.page);
    let n = 0;
    this.cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
      const at = performance.now();
      if (this.t0 === null) this.t0 = at;
      const file = `${String(++n).padStart(6, '0')}.jpg`;
      writeFileSync(join(this.framesDir, file), Buffer.from(data, 'base64'));
      this.frames.push({ file, t: (at - this.t0) / 1000 });
      await this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: config.recording.jpegQuality,
      maxWidth: config.video.width,
      maxHeight: config.video.height,
      everyNthFrame: 1,
    });
    await this.page.evaluate(() => document.body.style.setProperty('--tutorial-tick', String(Math.random())));
    for (let i = 0; i < 50 && this.t0 === null; i++) await sleep(20);
    if (this.t0 === null) this.t0 = performance.now();
    await this.page.mouse.move(this.cursor.x, this.cursor.y);
    this.log({ type: 'cursor', x: this.cursor.x, y: this.cursor.y });
  }

  async stop() {
    await sleep(400);
    await this.cdp.send('Page.stopScreencast');
    this.endT = this.now();
  }

  // ------------------------------------------------------------ locating
  locate(target, page = this.page) {
    let scope = page;
    if (target.within) scope = scope.locator(target.within).first();
    if (target.inRow) scope = scope.getByRole('row').filter({ hasText: target.inRow }).first();
    if (target.inGroup) scope = scope.getByRole('group', { name: target.inGroup, exact: true });
    if (target.inDialog) scope = scope.getByRole('dialog', { name: target.inDialog });
    let loc;
    if (target.role) {
      const opts = { name: target.nameRegex ? new RegExp(target.nameRegex) : target.name, exact: !target.nameRegex && target.exact !== false };
      if (target.name === undefined && !target.nameRegex) delete opts.name;
      if (target.level) opts.level = target.level;
      loc = scope.getByRole(target.role, opts);
    } else if (target.label) loc = scope.getByLabel(target.label, { exact: target.exact ?? false });
    else if (target.text) loc = scope.getByText(target.text, { exact: target.exact ?? true });
    else if (target.css) loc = scope.locator(target.css);
    else throw new Error(`Objetivo inválido: ${JSON.stringify(target)}`);
    if (target.hasText) loc = loc.filter({ hasText: target.hasText });
    return target.last ? loc.last() : loc.nth(target.nth ?? 0);
  }

  async box(target) {
    const loc = this.locate(target);
    await loc.waitFor({ state: 'visible', timeout: 30000 });
    const b = await loc.boundingBox();
    if (!b) throw new Error(`Sin caja visible: ${JSON.stringify(target)}`);
    return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };
  }

  async moveTo(x, y) {
    if (this.fast) {
      this.cursor = { x, y };
      return;
    }
    const from = { ...this.cursor };
    const dist = Math.hypot(x - from.x, y - from.y);
    const duration = Math.min(1.1, Math.max(0.35, dist / config.recording.cursorSpeedPxPerSec));
    const steps = Math.max(2, Math.round((duration * 1000) / config.recording.cursorStepMs));
    for (let i = 1; i <= steps; i++) {
      const k = easeInOut(i / steps);
      const px = from.x + (x - from.x) * k;
      const py = from.y + (y - from.y) * k;
      await this.page.mouse.move(px, py);
      this.log({ type: 'cursor', x: Math.round(px), y: Math.round(py) });
      await sleep(config.recording.cursorStepMs);
    }
    this.cursor = { x, y };
  }

  async moveToTarget(target, offsetX = 0.5) {
    if (this.fast) return null;
    await this.locate(target).scrollIntoViewIfNeeded();
    const b = await this.box(target);
    const x = Math.round(b.x + Math.min(b.width * offsetX, 220));
    const y = Math.round(b.y + b.height / 2);
    await this.moveTo(x, y);
    return b;
  }

  async waitScrollSettled(target) {
    let last = null;
    for (let i = 0; i < 60; i++) {
      const b = await this.locate(target).boundingBox();
      const y = b ? Math.round(b.y) : null;
      if (y !== null && y === last) return;
      last = y;
      await sleep(80);
    }
  }

  // ------------------------------------------------------------ actions
  async run(raw, ctx) {
    // Automatic dead-air removal: when the app makes us wait (loading, server responses),
    // keep the first 1.5 s on screen and cut the rest from the final video.
    if (!this.fast && ['waitFor', 'waitForUrl', 'assertText', 'assertValue'].includes(raw.do)) {
      const w0 = this.now();
      await this.runAction(raw, ctx);
      const w1 = this.now();
      if (w1 - w0 > 4 && !this.cuts.some(([a, b]) => w0 >= a && w0 <= b)) this.cuts.push([w0 + 1.5, w1]);
      return;
    }
    return this.runAction(raw, ctx);
  }

  async runAction(raw, ctx) {
    const a = { ...raw, target: raw.target ? tpl(raw.target, ctx) : undefined };
    if (a.secret && a.target) {
      // Mask secrets (temporary passwords) on screen: the value is typed but never legible.
      await this.locate(a.target).evaluate((el) => {
        el.style.setProperty('-webkit-text-security', 'disc');
      });
    }
    switch (a.do) {
      case 'wait':
        return this.pause(a.ms);
      case 'goto': {
        await this.page.goto(config.app.baseUrl + template(a.path, ctx).replace(config.app.baseUrl, ''), { waitUntil: 'domcontentloaded' });
        await this.page.waitForLoadState('networkidle').catch(() => {});
        return this.pause(600);
      }
      case 'reload':
        await this.page.reload();
        await this.page.waitForLoadState('networkidle').catch(() => {});
        return this.pause(600);
      case 'waitFor':
        return this.locate(a.target).waitFor({ state: a.state ?? 'visible', timeout: a.timeout ?? 20000 });
      case 'waitForUrl':
        return this.page.waitForURL((u) => new RegExp(a.pattern).test(u.pathname + u.search), { timeout: 20000 });
      case 'ensureVisible': {
        if (await this.locate(a.target).isVisible()) return;
        return this.run({ do: 'click', target: a.toggle }, ctx);
      }
      case 'scrollTo': {
        const loc = this.locate(a.target);
        await loc.waitFor({ state: 'attached', timeout: 30000 });
        if (this.fast) return loc.scrollIntoViewIfNeeded();
        this.log({ type: 'scroll' });
        await loc.evaluate((el, block) => el.scrollIntoView({ behavior: 'smooth', block }), a.block ?? 'center');
        await this.waitScrollSettled(a.target);
        return sleep(250);
      }
      case 'scrollTop': {
        if (!this.fast) this.log({ type: 'scroll' });
        await this.page.evaluate(() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          document.querySelectorAll('main, .content, [class*=shell] *').forEach((el) => {
            if (el.scrollTop > 0) el.scrollTo({ top: 0, behavior: 'smooth' });
          });
        });
        return this.pause(900);
      }
      case 'highlight': {
        if (this.fast) return;
        const b = await this.box(a.target);
        this.log({ type: 'highlight', box: b, duration: a.ms / 1000, zoom: a.zoom ?? null });
        return sleep(a.ms);
      }
      case 'redact': {
        // Hides opaque tokens (public links) in the final render; the raw recording is kept local.
        if (this.fast) return;
        const b = await this.box(a.target);
        this.log({ type: 'redact', box: b, duration: (a.ms ?? 60000) / 1000, label: a.label ?? 'Enlace privado oculto' });
        return;
      }
      case 'hover': {
        await this.moveToTarget(a.target);
        await this.locate(a.target).hover();
        return this.pause(a.ms ?? 600);
      }
      case 'press': {
        if (a.target) await this.locate(a.target).focus();
        await this.page.keyboard.press(a.key);
        if (!this.fast && a.show) this.log({ type: 'key', key: a.show, duration: 1.2 });
        return this.pause(a.ms ?? 500);
      }
      case 'click': {
        await this.moveToTarget(a.target);
        await this.pause(160);
        this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        await this.locate(a.target).click({ timeout: 20000 });
        return this.pause(a.ms ?? 450);
      }
      case 'select': {
        await this.moveToTarget(a.target, 0.35);
        await this.pause(150);
        this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        const option = template(a.option, ctx);
        const loc = this.locate(a.target);
        if (a.optionContains) {
          await loc.locator('option', { hasText: option }).first().waitFor({ state: 'attached', timeout: 30000 });
          const value = await loc.locator('option', { hasText: option }).first().getAttribute('value');
          await loc.selectOption(value);
        } else if (a.optionIndex !== undefined) {
          await loc.locator('option').nth(a.optionIndex).waitFor({ state: 'attached', timeout: 30000 });
          await loc.selectOption({ index: a.optionIndex });
        } else {
          await loc.locator('option', { hasText: option }).first().waitFor({ state: 'attached', timeout: 30000 });
          await loc.selectOption({ label: option });
        }
        return this.pause(600);
      }
      case 'check': {
        if (!this.fast) {
          await this.locate(a.target).scrollIntoViewIfNeeded();
          const b = await this.box(a.target);
          await this.moveTo(Math.round(b.x + Math.min(12, b.width / 2)), Math.round(b.y + b.height / 2));
          await sleep(150);
          this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        }
        await this.locate(a.target).check();
        return this.pause(500);
      }
      case 'fill': {
        const b = await this.moveToTarget(a.target, 0.3);
        if (b) this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        await this.locate(a.target).fill(template(a.value, ctx));
        if (b) this.log({ type: 'type', box: b, duration: 0.3 });
        return this.pause(500);
      }
      case 'type': {
        const text = template(a.text, ctx);
        if (this.fast) return this.locate(a.target).fill(text);
        const b = await this.moveToTarget(a.target, 0.3);
        await sleep(120);
        this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        await this.locate(a.target).click();
        if (a.clear) {
          await this.page.keyboard.press('ControlOrMeta+A');
          await this.page.keyboard.press('Backspace');
        }
        const start = this.now();
        let seed = text.length;
        for (const ch of text) {
          seed = (seed * 9301 + 49297) % 233280; // deterministic jitter
          await this.page.keyboard.type(ch);
          await sleep(config.recording.typingDelayMs * (0.6 + (seed / 233280) * 0.9));
        }
        this.log({ type: 'type', box: b, duration: Number((this.now() - start).toFixed(3)) });
        return sleep(350);
      }
      case 'remember': {
        let value;
        if (a.from === 'url') value = new URL(this.page.url()).pathname;
        else if (a.from === 'value') value = await this.locate(a.target).inputValue();
        else value = (await this.locate(a.target).innerText()).trim();
        if (a.pattern) {
          const m = value.match(new RegExp(a.pattern));
          if (!m) throw new Error(`remember ${a.name}: «${a.pattern}» no aparece en «${value.slice(0, 80)}»`);
          value = m[1] ?? m[0];
        }
        ctx.vars[a.name] = value;
        return;
      }
      case 'assertText': {
        const loc = this.locate(a.target);
        await loc.waitFor({ state: 'visible', timeout: 30000 });
        const pattern = template(a.pattern, ctx);
        let text = '';
        for (let i = 0; i < 60; i++) {
          text = (await loc.innerText()).trim();
          if (new RegExp(pattern, 'm').test(text)) break;
          await sleep(250);
        }
        const m = text.match(new RegExp(pattern, 'm'));
        if (!m) throw new Error(`Verificación fallida: «${pattern}» no aparece en ${JSON.stringify(a.target)}`);
        if (!this.fast) ctx.verified.push({ pattern, match: m[0] });
        return;
      }
      case 'download': {
        // Clicks a local export button and checks the generated file (kept with the recording).
        await this.moveToTarget(a.target);
        await this.pause(160);
        this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        const [download] = await Promise.all([this.page.waitForEvent('download', { timeout: 20000 }), this.locate(a.target).click()]);
        const file = join(this.outDir, download.suggestedFilename());
        await download.saveAs(file);
        const size = readFileSync(file).length;
        if (!size) throw new Error(`Descarga vacía: ${download.suggestedFilename()}`);
        if (!this.fast) ctx.verified.push({ pattern: 'download', match: `${download.suggestedFilename()} (${size} bytes)` });
        return this.pause(600);
      }
      case 'upload': {
        // Attaches a fictitious local image (fixtures/media) through the page's file input.
        if (a.show) await this.moveToTarget(a.show);
        if (a.show) this.log({ type: 'click', x: this.cursor.x, y: this.cursor.y });
        await this.page.locator(a.input ?? 'main input[type=file]').first().setInputFiles(join(ROOT, 'fixtures/media', a.file));
        return this.pause(a.ms ?? 1500);
      }
      case 'typeKeys': {
        // Types into whatever has focus (e.g. a search popover opened with a shortcut).
        const text = template(a.text, ctx);
        if (this.fast) return this.page.keyboard.type(text);
        for (const ch of text) {
          await this.page.keyboard.type(ch);
          await sleep(config.recording.typingDelayMs);
        }
        return sleep(350);
      }
      case 'cut': {
        // Runs the nested actions (typically waits for the app to load) and removes that
        // stretch from the recording, like a video editor would. Events inside are dropped.
        const a0 = this.now();
        for (const inner of a.actions) await this.run(inner, ctx);
        const a1 = this.now();
        if (!this.fast && a1 - a0 > 0.3) {
          // Replace any automatic cuts made by the nested waits: cuts must not overlap.
          this.cuts = this.cuts.filter(([c0, c1]) => c1 <= a0 || c0 >= a1);
          this.cuts.push([a0 + 0.15, a1]);
          this.cuts.sort((x, y) => x[0] - y[0]);
        }
        return;
      }
      case 'set':
        ctx.vars[a.name] = template(a.value, ctx);
        return;
      case 'assertValue': {
        const pattern = template(a.pattern, ctx);
        let value = '';
        for (let i = 0; i < 60; i++) {
          value = await this.locate(a.target).inputValue();
          if (new RegExp(pattern).test(value)) break;
          await sleep(250);
        }
        if (!new RegExp(pattern).test(value)) throw new Error(`Valor «${value}» no coincide con «${pattern}»`);
        if (!this.fast) ctx.verified.push({ pattern, match: value });
        return;
      }
      case 'assertUrl': {
        const path = new URL(this.page.url()).pathname;
        if (!new RegExp(a.pattern).test(path)) throw new Error(`Verificación de URL fallida: ${path} !~ ${a.pattern}`);
        if (!this.fast) ctx.verified.push({ pattern: a.pattern, match: path.replace(/[0-9a-f-]{36}/g, '<uuid>') });
        return;
      }
      default:
        throw new Error(`Acción desconocida: ${a.do}`);
    }
  }

  // ------------------------------------------------------------ encode
  /**
   * Constant-frame-rate encode with exact timing: output frame k (time k/fps) shows the
   * latest captured frame whose timestamp is <= k/fps. Frames are piped to ffmpeg, so
   * no container rounds per-image durations (the concat demuxer drifts by ~15 %).
   */
  cutBefore(t) {
    return this.cuts.reduce((sum, [a, b]) => sum + (t >= b ? b - a : t > a ? t - a : 0), 0);
  }

  mapTime(t) {
    return Number((t - this.cutBefore(t)).toFixed(3));
  }

  inCut(t) {
    return this.cuts.some(([a, b]) => t > a && t < b);
  }

  async encode() {
    const fps = config.video.fps;
    const total = Math.round(this.mapTime(this.endT) * fps);
    const ff = spawn('ffmpeg', [
      '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium',
      '-r', String(fps), '-movflags', '+faststart', 'screen.mp4',
    ], { cwd: this.outDir, stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg ${c}`)))));
    let idx = 0;
    let cachedIdx = -1;
    let cached = null;
    for (let k = 0; k < total; k++) {
      // Output time k/fps maps back to recording time, skipping the cut stretches.
      let t = k / fps;
      for (const [a, b] of this.cuts) if (t >= a) t += b - a;
      while (idx + 1 < this.frames.length && this.frames[idx + 1].t <= t) idx++;
      if (idx !== cachedIdx) {
        cached = readFileSync(join(this.framesDir, this.frames[idx].file));
        cachedIdx = idx;
      }
      if (!ff.stdin.write(cached)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await done;
  }
}

// ---------------------------------------------------------------- setup flows
function expandSetup(setup, flows) {
  const out = [];
  for (const step of setup ?? []) {
    if (step.flow) {
      const def = flows[step.flow];
      if (!def) throw new Error(`Flujo de preparación desconocido: ${step.flow}`);
      out.push({ as: step.as ?? def.as, actions: def.actions, params: { ...def.defaults, ...step.with }, name: step.flow });
    } else out.push({ as: step.as, actions: step.actions, params: {}, name: 'inline' });
  }
  return out;
}

async function runSetup(browser, sb, ctx, recorderFor) {
  const flows = readJson(join(ROOT, 'scenarios/flows.json')).flows;
  const sessions = {};
  const sessionFor = async (role) => {
    if (!sessions[role]) {
      sessions[role] = await newSession(browser, role);
    }
    return sessions[role].page;
  };
  for (const block of expandSetup(sb.setup, flows)) {
    const role = block.as ?? (sb.role === 'public' ? sb.setupRole ?? 'agent' : sb.role);
    const page = await sessionFor(role);
    const rec = recorderFor(page);
    Object.assign(ctx.vars, Object.fromEntries(Object.entries(block.params).map(([k, v]) => [k, template(v, ctx)])));
    for (const action of block.actions) {
      try {
        await rec.run(action, ctx);
      } catch (err) {
        await page.screenshot({ path: join(paths.recording(sb.id), 'setup-failure.png') }).catch(() => {});
        throw new Error(`Preparación «${block.name}» (${block.as ?? sb.role}) falló en ${action.do}: ${err.message.split('\n')[0]}`);
      }
    }
    console.log(`setup ${block.name.padEnd(22)} ok`);
  }
  for (const s of Object.values(sessions)) await s.context.close();
}

// ---------------------------------------------------------------- main
async function main() {
  const id = argId();
  if (!id) throw new Error('Uso: npm run tutorials:record -- <ID>');
  const sb = readJson(paths.storyboard(id));
  const timingFile = join(paths.audio(id), 'timing.json');
  const setupOnly = process.argv.includes('--setup-only');
  if (!setupOnly && !existsSync(timingFile)) throw new Error(`Falta la narración. Ejecuta primero: npm run tutorials:narrate -- ${id}`);
  const timing = setupOnly ? { units: [] } : readJson(timingFile);
  const audioDur = Object.fromEntries(timing.units.map((u) => [u.key, u.duration]));

  const outDir = ensureDir(paths.recording(id));
  rmSync(join(outDir, 'frames'), { recursive: true, force: true });
  for (const f of ['failure.png', 'setup-failure.png']) rmSync(join(outDir, f), { force: true });
  const ctx = { persona: pickPersona(outDir), verified: [], vars: { ...(sb.vars ?? {}) } };

  const { browser } = await launch();
  const { page } = await newSession(browser, sb.role === 'public' ? undefined : sb.role);
  try {
    await runSetup(browser, sb, ctx, (p) => new Recorder(p, outDir));
    if (process.argv.includes('--setup-only')) {
      console.log(JSON.stringify({ persona: ctx.persona, vars: ctx.vars }, null, 2));
      return;
    }

    // Privacy: blur opaque tokens shown on screen: public links (/q/, /r/) and full public keys (pk_…).
    await page.addInitScript(() => {
      const TOKEN = /\/(q|r)\/[A-Za-z0-9_-]{16,}|pk_[A-Za-z0-9_-]{20,}/;
      const mark = () => {
        document.querySelectorAll('a, input, textarea, pre, code, p, span, td, li, dd').forEach((el) => {
          const own = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? el.value : el.children.length === 0 ? el.textContent : '';
          if (own && TOKEN.test(own)) el.style.filter = 'blur(7px)';
        });
      };
      document.addEventListener('DOMContentLoaded', () => {
        new MutationObserver(mark).observe(document.body, { subtree: true, childList: true, characterData: true });
        setInterval(mark, 200);
      });
    });
    // Signed in off camera (newSession): credentials are never filmed.
    await page.goto(config.app.baseUrl + template(sb.startPath, ctx), { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle').catch(() => {});
    await sleep(900);

    const rec = new Recorder(page, outDir);
    for (const action of sb.preRoll ?? []) await rec.run(action, ctx); // off camera, fast
    await rec.start();
    await sleep(900);

    const demo = sb.scenes.find((s) => s.type === 'demo');
    const segments = [];
    for (const [index, seg] of demo.segments.entries()) {
      const start = rec.now();
      rec.log({ type: 'segment', key: seg.key, index, total: demo.segments.length, step: seg.step });
      if (seg.callout) rec.log({ type: 'callout', ...seg.callout, duration: audioDur[seg.key] });
      await sleep(350); // let the voice introduce the action
      for (const action of seg.actions) {
        try {
          await rec.run(action, ctx);
        } catch (err) {
          throw new Error(`Paso ${seg.key} «${seg.step}» falló en ${action.do}: ${err.message.split('\n')[0]}`);
        }
      }
      const cutInSeg = rec.cutBefore(rec.now()) - rec.cutBefore(start);
      const minEnd = start + cutInSeg + audioDur[seg.key] + config.recording.segmentGapMs / 1000;
      const remaining = minEnd - rec.now();
      if (remaining > 0) await sleep(remaining * 1000);
      segments.push({ key: seg.key, step: seg.step, start: Number(start.toFixed(3)), end: Number(rec.now().toFixed(3)) });
      console.log(`${seg.key} ${seg.step.padEnd(28)} ${start.toFixed(1)}s → ${rec.now().toFixed(1)}s`);
    }
    await sleep(1200);
    await rec.stop();
    await rec.encode();

    writeFileSync(join(outDir, 'events.json'), JSON.stringify({
      id, fps: config.video.fps, width: config.video.width, height: config.video.height,
      duration: rec.mapTime(rec.endT), frames: rec.frames.length, cuts: rec.cuts,
      segments: segments.map((g) => ({ ...g, start: rec.mapTime(g.start), end: rec.mapTime(g.end) })),
      events: rec.events.filter((e) => !rec.inCut(e.t)).map((e) => ({ ...e, t: rec.mapTime(e.t) })),
    }));
    const safeVars = Object.fromEntries(Object.entries(ctx.vars).filter(([k]) => !/password|contrase/i.test(k)).map(([k, v]) => [k, /\/q\/|\/r\//.test(String(v)) ? '<enlace con token omitido>' : v]));
    writeFileSync(join(outDir, 'session.json'), JSON.stringify({
      id, recordedAt: new Date().toISOString(), baseUrl: config.app.baseUrl, role: sb.role,
      persona: ctx.persona, vars: safeVars, verified: ctx.verified,
      finalUrlPath: new URL(page.url()).pathname.replace(/\/(q|r)\/[^/]+/, '/$1/<token>'),
    }, null, 2));
    rmSync(rec.framesDir, { recursive: true, force: true });
    console.log(`Grabación: ${join(outDir, 'screen.mp4')} (${rec.endT.toFixed(1)}s, ${rec.frames.length} frames capturados)`);
    console.log(`Verificado: ${ctx.verified.map((v) => v.match).join(', ')}`);
  } catch (err) {
    await page.screenshot({ path: join(outDir, 'failure.png') }).catch(() => {});
    throw err;
  } finally {
    await browser.close();
  }
}

await main();
