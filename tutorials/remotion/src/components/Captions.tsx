import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Cue } from '../types';

/** Burned-in subtitles (same cues as the SRT/WebVTT sidecars). */
export const Captions: React.FC<{ cues: Cue[] }> = ({ cues }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cue = cues.find((c) => t >= c.start && t < c.end);
  if (!cue) return null;
  const opacity = interpolate(t, [cue.start, cue.start + 0.12, cue.end - 0.12, cue.end], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 46, pointerEvents: 'none' }}>
      <div
        style={{
          opacity,
          maxWidth: 1360,
          textAlign: 'center',
          fontSize: 36,
          lineHeight: 1.36,
          fontWeight: 600,
          color: '#fff',
          background: 'rgba(15,23,42,0.84)',
          padding: '12px 28px',
          borderRadius: 14,
          whiteSpace: 'pre-line',
          boxShadow: '0 8px 24px rgba(15,23,42,0.25)',
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};
