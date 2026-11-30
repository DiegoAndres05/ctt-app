import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Mark, useTimeline } from './brand';
import { useEnter } from './SceneFade';

/** 9. Pantalla de cierre: brand-colored, completion message and the next suggested video. */
export const Outro: React.FC<{ next?: string }> = ({ next }) => {
  const t = useTimeline();
  const b = t.brand;
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, ${b.primaryDark} 0%, ${b.primary} 100%)`,
        color: '#fff',
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div style={useEnter(0)}>
        <Mark size={96} light />
      </div>
      <h2 style={{ fontSize: 92, fontWeight: 800, letterSpacing: -2, margin: '48px 0 0', ...useEnter(6) }}>¡Tutorial completado!</h2>
      <p style={{ fontSize: 40, color: 'rgba(255,255,255,0.9)', margin: '24px 0 0', ...useEnter(12) }}>{t.title}</p>
      {next && (
        <div
          style={{
            marginTop: 70,
            fontSize: 32,
            fontWeight: 600,
            padding: '20px 36px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.14)',
            border: '1px solid rgba(255,255,255,0.3)',
            ...useEnter(18),
          }}
        >
          {next} →
        </div>
      )}
      <div style={{ position: 'absolute', bottom: 70, fontSize: 26, opacity: 0.75, letterSpacing: 1 }}>{t.academyName}</div>
    </AbsoluteFill>
  );
};
