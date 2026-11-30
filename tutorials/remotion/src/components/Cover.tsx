import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Mark, useTimeline } from './brand';
import { useEnter } from './SceneFade';

/** 1. Portada: tutorial id, category, title, subtitle and who it is for. */
export const Cover: React.FC = () => {
  const t = useTimeline();
  const b = t.brand;
  return (
    <AbsoluteFill style={{ padding: '0 160px', justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, ...useEnter(0) }}>
        <Mark size={64} />
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.3 }}>
          {t.productName}
          <span style={{ color: b.muted, fontWeight: 500 }}> · {t.academyName.replace(t.productName, '').trim() || 'Academia'}</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 14, marginTop: 70, ...useEnter(6) }}>
        <Chip bg={b.primary} fg="#fff">{t.id}</Chip>
        <Chip bg={b.surface} fg={b.primaryDark}>{t.category}</Chip>
      </div>
      <h1 style={{ fontSize: 104, lineHeight: 1.04, margin: '34px 0 0', fontWeight: 800, letterSpacing: -2.5, maxWidth: 1450, ...useEnter(10) }}>
        {t.title}
      </h1>
      <p style={{ fontSize: 40, color: b.muted, margin: '30px 0 0', maxWidth: 1300, lineHeight: 1.3, ...useEnter(16) }}>
        {t.subtitle}
      </p>
      <div style={{ display: 'flex', gap: 48, marginTop: 80, fontSize: 28, color: b.text, ...useEnter(22) }}>
        <Meta label="Para" value={t.roleLabel} />
        <Meta label="Duración" value={t.durationLabel} />
        <Meta label="Versión del sistema" value={t.systemVersion} />
      </div>
      <div style={{ position: 'absolute', left: 160, bottom: 90, width: 220, height: 8, borderRadius: 4, background: b.primary, ...useEnter(26) }} />
    </AbsoluteFill>
  );
};

const Chip: React.FC<{ bg: string; fg: string; children: React.ReactNode }> = ({ bg, fg, children }) => (
  <span
    style={{
      background: bg,
      color: fg,
      fontSize: 26,
      fontWeight: 700,
      padding: '10px 22px',
      borderRadius: 999,
      boxShadow: '0 4px 14px rgba(15,23,42,0.08)',
    }}
  >
    {children}
  </span>
);

const Meta: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div style={{ fontSize: 20, textTransform: 'uppercase', letterSpacing: 2, color: '#64748b', fontWeight: 700 }}>{label}</div>
    <div style={{ marginTop: 8, fontWeight: 600 }}>{value}</div>
  </div>
);
