import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

/** Discreet fade in/out at scene boundaries (the transition style used across the academy). */
export const SceneFade: React.FC<{ duration: number; fade: number; children: React.ReactNode }> = ({
  duration,
  fade,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, fade, duration - fade, duration], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

export function useEnter(delay = 0, length = 18) {
  const frame = useCurrentFrame();
  const p = interpolate(frame - delay, [0, length], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const eased = 1 - Math.pow(1 - p, 3);
  return { opacity: eased, transform: `translateY(${(1 - eased) * 24}px)` };
}
