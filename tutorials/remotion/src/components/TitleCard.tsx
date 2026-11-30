import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useBrand } from './brand';
import { useEnter } from './SceneFade';

/** 2. Introducción: eyebrow + one idea + short supporting sentence. */
export const TitleCard: React.FC<{ eyebrow: string; heading: string; body: string }> = ({ eyebrow, heading, body }) => {
  const b = useBrand();
  return (
    <AbsoluteFill style={{ padding: '0 200px', justifyContent: 'center' }}>
      <Eyebrow text={eyebrow} style={useEnter(0)} />
      <h2 style={{ fontSize: 84, lineHeight: 1.08, fontWeight: 800, letterSpacing: -2, margin: '28px 0 0', maxWidth: 1400, ...useEnter(6) }}>
        {heading}
      </h2>
      <p style={{ fontSize: 40, lineHeight: 1.4, color: b.muted, margin: '36px 0 0', maxWidth: 1250, ...useEnter(14) }}>{body}</p>
    </AbsoluteFill>
  );
};

export const Eyebrow: React.FC<{ text: string; style?: React.CSSProperties }> = ({ text, style }) => {
  const b = useBrand();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, ...style }}>
      <span style={{ width: 44, height: 6, borderRadius: 3, background: b.primary }} />
      <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase', color: b.primary }}>{text}</span>
    </div>
  );
};
