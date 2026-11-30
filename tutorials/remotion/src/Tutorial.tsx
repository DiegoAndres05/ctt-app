import React from 'react';
import { AbsoluteFill, Html5Audio, Sequence, staticFile } from 'remotion';
import type { Timeline } from './types';
import { BrandProvider } from './components/brand';
import { Backdrop } from './components/Backdrop';
import { Cover } from './components/Cover';
import { TitleCard } from './components/TitleCard';
import { BulletCard } from './components/BulletCard';
import { Outro } from './components/Outro';
import { ScreenDemo } from './components/ScreenDemo';
import { Captions } from './components/Captions';
import { SceneFade } from './components/SceneFade';

export const Tutorial: React.FC<{ timeline: Timeline }> = ({ timeline }) => (
  <BrandProvider value={timeline}>
    <AbsoluteFill style={{ fontFamily: timeline.brand.fontFamily, color: timeline.brand.text }}>
      <Backdrop />
      {timeline.scenes.map((scene) => (
        <Sequence key={scene.key} from={scene.from} durationInFrames={scene.duration} name={scene.key}>
          <SceneFade duration={scene.duration} fade={scene.type === 'demo' ? 12 : 10}>
            {scene.type === 'cover' && <Cover />}
            {scene.type === 'card' && <TitleCard eyebrow={scene.eyebrow} heading={scene.heading} body={scene.body} />}
            {(scene.type === 'objective' || scene.type === 'summary') && (
              <BulletCard eyebrow={scene.eyebrow} heading={scene.heading} bullets={scene.bullets} variant={scene.type} />
            )}
            {scene.type === 'outro' && <Outro next={scene.next} />}
            {scene.type === 'demo' && <ScreenDemo src={scene.src} frameCount={scene.frameCount} events={scene.events} durationSec={scene.durationSec} />}
          </SceneFade>
        </Sequence>
      ))}
      {timeline.audio.map((a) => (
        <Sequence key={a.src} from={a.from} name={`voz ${a.src}`}>
          <Html5Audio src={staticFile(a.src)} />
        </Sequence>
      ))}
      {timeline.burnInCaptions && <Captions cues={timeline.captions} />}
    </AbsoluteFill>
  </BrandProvider>
);
