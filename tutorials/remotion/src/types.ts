// Timeline contract produced by scripts/build-timeline.mjs and consumed by the composition.

export interface Brand {
  primary: string;
  primaryDark: string;
  primarySoft: string;
  accent: string;
  text: string;
  muted: string;
  bg: string;
  surface: string;
  warning: string;
  fontFamily: string;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type DemoEvent =
  | { t: number; type: 'cursor'; x: number; y: number }
  | { t: number; type: 'click'; x: number; y: number }
  | { t: number; type: 'type'; box: Box; duration: number }
  | { t: number; type: 'highlight'; box: Box; duration: number; zoom: number | null }
  | { t: number; type: 'segment'; key: string; index: number; total: number; step: string }
  | { t: number; type: 'callout'; kind: 'tip' | 'info' | 'warning'; text: string; duration: number }
  | { t: number; type: 'redact'; box: Box; duration: number; label: string }
  | { t: number; type: 'key'; key: string; duration: number }
  | { t: number; type: 'scroll' };

export interface SceneBase {
  key: string;
  from: number; // frame
  duration: number; // frames
}

export type Scene =
  | (SceneBase & { type: 'cover' })
  | (SceneBase & { type: 'card'; eyebrow: string; heading: string; body: string })
  | (SceneBase & { type: 'objective' | 'summary'; eyebrow: string; heading: string; bullets: string[] })
  | (SceneBase & { type: 'outro'; next?: string })
  | (SceneBase & { type: 'demo'; src: string; frameCount: number; durationSec: number; events: DemoEvent[] });

export interface Cue {
  start: number; // seconds, global
  end: number;
  text: string;
}

export interface Timeline {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  roleLabel: string;
  durationLabel: string;
  productName: string;
  academyName: string;
  systemVersion: string;
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  burnInCaptions: boolean;
  brand: Brand;
  scenes: Scene[];
  audio: { src: string; from: number }[];
  captions: Cue[];
}
