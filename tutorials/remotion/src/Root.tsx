import React from 'react';
import { Composition } from 'remotion';
import { Tutorial } from './Tutorial';
import type { Timeline } from './types';

// A minimal placeholder so the Studio opens without props; real renders pass a timeline.
const placeholder: Timeline = {
  id: 'preview',
  title: 'Tutorial',
  subtitle: '',
  category: 'Academia',
  roleLabel: '',
  durationLabel: '',
  productName: 'CTTAdmin',
  academyName: 'Academia CTTAdmin',
  systemVersion: '0.0.0',
  fps: 30,
  width: 1920,
  height: 1080,
  totalFrames: 150,
  burnInCaptions: true,
  brand: {
    primary: '#0f766e',
    primaryDark: '#134e4a',
    primarySoft: '#ccfbf1',
    accent: '#5eead4',
    text: '#1e293b',
    muted: '#64748b',
    bg: '#f8f9fd',
    surface: '#ffffff',
    warning: '#c2410c',
    fontFamily: 'system-ui, sans-serif',
  },
  scenes: [{ key: 'cover', type: 'cover', from: 0, duration: 150 }],
  audio: [],
  captions: [],
};

export const Root: React.FC = () => (
  <Composition
    id="Tutorial"
    component={Tutorial}
    defaultProps={{ timeline: placeholder }}
    durationInFrames={placeholder.totalFrames}
    fps={30}
    width={1920}
    height={1080}
    calculateMetadata={({ props }) => ({
      durationInFrames: props.timeline.totalFrames,
      fps: props.timeline.fps,
      width: props.timeline.width,
      height: props.timeline.height,
    })}
  />
);
