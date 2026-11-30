import React, { useMemo } from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Box, DemoEvent } from '../types';
import { useBrand } from './brand';

type Ev<T extends DemoEvent['type']> = Extract<DemoEvent, { type: T }>;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/** Envelope 0→1→0 with eased ramps; used by highlights, zooms and callouts. */
function envelope(t: number, start: number, duration: number, ramp: number) {
  if (t < start || t > start + duration) return 0;
  const inP = interpolate(t, [start, start + ramp], [0, 1], clamp);
  const outP = interpolate(t, [start + duration - ramp, start + duration], [1, 0], clamp);
  return ease(Math.min(inP, outP));
}

/**
 * 4–7. Demostración real paso a paso. The original 1920x1080 recording plays 1:1; every
 * overlay is driven by the timestamps the Playwright recorder logged, so cursor, clicks and
 * highlights land exactly where the real interaction happened.
 */
export const ScreenDemo: React.FC<{ src: string; frameCount: number; events: DemoEvent[]; durationSec: number }> = ({ src, frameCount, events, durationSec }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  const groups = useMemo(() => {
    const by = <T extends DemoEvent['type']>(type: T) => events.filter((e): e is Ev<T> => e.type === type);
    return {
      cursor: by('cursor'),
      click: by('click'),
      highlight: by('highlight'),
      segment: by('segment'),
      callout: by('callout'),
      type: by('type'),
      redact: by('redact'),
      key: by('key'),
    };
  }, [events]);

  // Localized zoom: scale around the highlighted region (never reveals outside the frame).
  let scale = 1;
  let origin = { x: width / 2, y: height / 2 };
  for (const h of groups.highlight) {
    if (!h.zoom) continue;
    const k = envelope(t, h.t, h.duration + 0.4, 0.55);
    if (k > 0) {
      scale = 1 + (h.zoom - 1) * k;
      origin = { x: h.box.x + h.box.width / 2, y: h.box.y + h.box.height / 2 };
    }
  }

  return (
    <AbsoluteFill style={{ background: '#0f172a', overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: `${origin.x}px ${origin.y}px` }}>
        <Img src={staticFile(`${src}/${String(Math.min(frame, frameCount - 1)).padStart(5, '0')}.jpg`)} style={{ width, height }} />
        {groups.redact.map((r, i) => (
          <Redact key={`r${i}`} box={r.box} label={r.label} visible={t >= r.t && t <= r.t + r.duration} />
        ))}
        {groups.highlight.map((h, i) => (
          <Highlight key={i} box={h.box} k={envelope(t, h.t, h.duration, 0.3)} />
        ))}
        {groups.type.map((e, i) => (
          <TypingGlow key={i} box={e.box} k={envelope(t, e.t - e.duration - 0.1, e.duration + 0.5, 0.2)} />
        ))}
        {groups.click.map((c, i) => (
          <ClickRipple key={i} x={c.x} y={c.y} age={t - c.t} />
        ))}
        <Cursor t={t} samples={groups.cursor} clicks={groups.click} />
      </AbsoluteFill>
      <StepBadge t={t} segments={groups.segment} />
      {groups.callout.map((c, i) => (
        <Callout key={i} kind={c.kind} text={c.text} k={envelope(t, c.t + 0.8, Math.max(3, c.duration - 0.6), 0.35)} />
      ))}
      {groups.key.map((k, i) => (
        <KeyCap key={i} label={k.key} k={envelope(t, k.t - 0.2, k.duration + 0.4, 0.2)} />
      ))}
      <Progress t={t} total={durationSec} />
    </AbsoluteFill>
  );
};

// --------------------------------------------------------------------- cursor
function cursorAt(t: number, s: Ev<'cursor'>[]) {
  if (s.length === 0) return null;
  if (t <= s[0].t) return s[0];
  let lo = 0;
  let hi = s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  const a = s[lo];
  const b = s[lo + 1];
  if (!b || b.t - a.t > 0.25) return a;
  const p = (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
}

const Cursor: React.FC<{ t: number; samples: Ev<'cursor'>[]; clicks: Ev<'click'>[] }> = ({ t, samples, clicks }) => {
  const pos = cursorAt(t, samples);
  if (!pos) return null;
  const press = clicks.reduce((m, c) => Math.max(m, envelope(t, c.t - 0.05, 0.25, 0.1)), 0);
  const s = 1 - press * 0.18;
  return (
    <svg
      width={40}
      height={40}
      viewBox="0 0 28 28"
      style={{
        position: 'absolute',
        left: pos.x - 7,
        top: pos.y - 4,
        transform: `scale(${s})`,
        transformOrigin: '7px 4px',
        filter: 'drop-shadow(0 3px 5px rgba(15,23,42,0.35))',
      }}
    >
      <path d="M5 3l16 11.5-7.2 1.3 4.3 8.6-3.3 1.6-4.3-8.7-5.5 4.9z" fill="#fff" stroke="#0f172a" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
};

const ClickRipple: React.FC<{ x: number; y: number; age: number }> = ({ x, y, age }) => {
  const b = useBrand();
  if (age < 0 || age > 0.6) return null;
  const p = age / 0.6;
  const r = 10 + 38 * ease(p);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: '50%',
        border: `4px solid ${b.primary}`,
        background: `${b.accent}33`,
        opacity: 1 - p,
      }}
    />
  );
};

// --------------------------------------------------------------------- emphasis
const Highlight: React.FC<{ box: Box; k: number }> = ({ box, k }) => {
  const b = useBrand();
  if (k <= 0) return null;
  const pad = 10;
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x - pad,
        top: box.y - pad,
        width: box.width + pad * 2,
        height: box.height + pad * 2,
        borderRadius: 14,
        border: `3px solid ${b.primary}`,
        boxShadow: `0 0 0 9999px rgba(15,23,42,${0.38 * k}), 0 0 0 8px ${b.accent}66`,
        opacity: k,
      }}
    />
  );
};

const TypingGlow: React.FC<{ box: Box; k: number }> = ({ box, k }) => {
  const b = useBrand();
  if (k <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x - 5,
        top: box.y - 5,
        width: box.width + 10,
        height: box.height + 10,
        borderRadius: 10,
        boxShadow: `0 0 0 4px ${b.accent}aa`,
        opacity: k * 0.9,
      }}
    />
  );
};

const StepBadge: React.FC<{ t: number; segments: Ev<'segment'>[] }> = ({ t, segments }) => {
  const b = useBrand();
  const current = [...segments].reverse().find((s) => s.t <= t);
  if (!current) return null;
  const age = t - current.t;
  const k = ease(interpolate(age, [0, 0.4], [0, 1], clamp));
  return (
    <div
      style={{
        position: 'absolute',
        left: 28,
        bottom: 132,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '14px 24px 14px 14px',
        borderRadius: 18,
        background: 'rgba(255,255,255,0.97)',
        border: `1px solid ${b.primarySoft}`,
        boxShadow: '0 14px 36px rgba(15,23,42,0.22)',
        transform: `translateX(${(1 - k) * -30}px)`,
        opacity: k,
      }}
    >
      <span
        style={{
          minWidth: 52,
          height: 52,
          borderRadius: 14,
          background: b.primary,
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          fontSize: 26,
          fontWeight: 800,
        }}
      >
        {current.index + 1}
      </span>
      <span>
        <span style={{ display: 'block', fontSize: 17, fontWeight: 800, letterSpacing: 1.6, color: b.muted, textTransform: 'uppercase' }}>
          Paso {current.index + 1} de {current.total}
        </span>
        <span style={{ display: 'block', fontSize: 27, fontWeight: 700, color: b.text, marginTop: 2 }}>{current.step}</span>
      </span>
    </div>
  );
};

const Callout: React.FC<{ kind: string; text: string; k: number }> = ({ kind, text, k }) => {
  const b = useBrand();
  if (k <= 0) return null;
  const tone = kind === 'warning' ? b.warning : b.primary;
  const label = kind === 'tip' ? 'Consejo' : kind === 'warning' ? 'Atención' : 'Importante';
  return (
    <div
      style={{
        position: 'absolute',
        right: 40,
        top: 96,
        width: 520,
        padding: '24px 28px',
        borderRadius: 20,
        background: '#ffffff',
        borderLeft: `8px solid ${tone}`,
        boxShadow: '0 20px 48px rgba(15,23,42,0.24)',
        transform: `translateX(${(1 - k) * 40}px)`,
        opacity: k,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: tone, fontSize: 20, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase' }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={tone} strokeWidth={2.2} strokeLinecap="round">
          {kind === 'tip' ? (
            <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2h5c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16.5v.5" />
            </>
          )}
        </svg>
        {label}
      </div>
      <div style={{ marginTop: 12, fontSize: 29, lineHeight: 1.35, fontWeight: 600, color: b.text }}>{text}</div>
    </div>
  );
};

const Progress: React.FC<{ t: number; total: number }> = ({ t, total }) => {
  const b = useBrand();
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, background: 'rgba(15,23,42,0.12)' }}>
      <div style={{ width: `${Math.min(100, (t / total) * 100)}%`, height: '100%', background: b.primary }} />
    </div>
  );
};

/** Solid mask over opaque tokens (public proposal / voucher links): never shown on video. */
const Redact: React.FC<{ box: Box; label: string; visible: boolean }> = ({ box, label, visible }) => {
  if (!visible) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x - 4,
        top: box.y - 3,
        width: box.width + 8,
        height: box.height + 6,
        borderRadius: 8,
        background: 'repeating-linear-gradient(135deg, #e2e8f0 0 10px, #cbd5e1 10px 20px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        fontSize: Math.min(20, Math.max(13, box.height * 0.5)),
        fontWeight: 700,
        color: '#334155',
        whiteSpace: 'nowrap',
      }}
    >
      🔒 {label}
    </div>
  );
};

const KeyCap: React.FC<{ label: string; k: number }> = ({ label, k }) => {
  if (k <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: 120,
        transform: `translateX(-50%) scale(${0.9 + 0.1 * k})`,
        opacity: k,
        padding: '16px 30px',
        borderRadius: 16,
        background: 'rgba(15,23,42,0.9)',
        color: '#fff',
        fontSize: 40,
        fontWeight: 800,
        letterSpacing: 1,
        boxShadow: '0 16px 40px rgba(15,23,42,0.3)',
      }}
    >
      {label}
    </div>
  );
};
