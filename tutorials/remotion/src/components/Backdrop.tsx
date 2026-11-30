import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { useBrand } from './brand';

/** Calm branded background for the card scenes: soft gradient, faint dot grid, slow drift. */
export const Backdrop: React.FC = () => {
  const b = useBrand();
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 240) * 40;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, ${b.bg} 0%, #eef7f6 55%, ${b.primarySoft} 140%)` }}>
      <AbsoluteFill
        style={{
          backgroundImage: 'radial-gradient(rgba(15,118,110,0.10) 1.2px, transparent 1.2px)',
          backgroundSize: '34px 34px',
          maskImage: 'linear-gradient(90deg, transparent 0%, black 60%)',
          WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 60%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          right: -260 + drift,
          top: -320,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${b.accent}55 0%, transparent 65%)`,
          filter: 'blur(10px)',
        }}
      />
    </AbsoluteFill>
  );
};
