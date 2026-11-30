import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useBrand } from './brand';
import { useEnter } from './SceneFade';
import { Eyebrow } from './TitleCard';

/** 3. Objetivo and 8. Resumen: numbered (objective) or checked (summary) list, staggered. */
export const BulletCard: React.FC<{
  eyebrow: string;
  heading: string;
  bullets: string[];
  variant: 'objective' | 'summary';
}> = ({ eyebrow, heading, bullets, variant }) => {
  const b = useBrand();
  return (
    <AbsoluteFill style={{ padding: '0 200px', justifyContent: 'center' }}>
      <Eyebrow text={eyebrow} style={useEnter(0)} />
      <h2 style={{ fontSize: 78, fontWeight: 800, letterSpacing: -1.8, margin: '26px 0 54px', ...useEnter(5) }}>{heading}</h2>
      <div style={{ display: 'grid', gap: 26, maxWidth: 1450 }}>
        {bullets.map((text, i) => (
          <Row key={text} index={i} text={text} variant={variant} color={b.primary} soft={b.primarySoft} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Row: React.FC<{ index: number; text: string; variant: string; color: string; soft: string }> = ({
  index,
  text,
  variant,
  color,
  soft,
}) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 30,
      background: 'rgba(255,255,255,0.86)',
      border: '1px solid #e7edf4',
      borderRadius: 22,
      padding: '24px 34px',
      boxShadow: '0 10px 30px rgba(15,23,42,0.06)',
      ...useEnter(14 + index * 9),
    }}
  >
    <span
      style={{
        flex: 'none',
        width: 58,
        height: 58,
        borderRadius: 16,
        background: soft,
        color,
        display: 'grid',
        placeItems: 'center',
        fontSize: 28,
        fontWeight: 800,
      }}
    >
      {variant === 'objective' ? (
        index + 1
      ) : (
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </span>
    <span style={{ fontSize: 40, fontWeight: 600, lineHeight: 1.25 }}>{text}</span>
  </div>
);
