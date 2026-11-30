import React, { createContext, useContext } from 'react';
import type { Timeline } from '../types';

const Ctx = createContext<Timeline | null>(null);

export const BrandProvider: React.FC<{ value: Timeline; children: React.ReactNode }> = ({ value, children }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

export function useTimeline(): Timeline {
  const t = useContext(Ctx);
  if (!t) throw new Error('BrandProvider missing');
  return t;
}

export function useBrand() {
  return useTimeline().brand;
}

/** Product mark: a rounded tile with a globe stroke, echoing the panel's sidebar logo. */
export const Mark: React.FC<{ size?: number; light?: boolean }> = ({ size = 56, light }) => {
  const b = useBrand();
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        background: light ? 'rgba(255,255,255,0.14)' : b.primary,
        display: 'grid',
        placeItems: 'center',
        boxShadow: light ? 'none' : '0 10px 30px rgba(15,118,110,0.28)',
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M4 12h16M12 4c2.4 2.6 2.4 13.4 0 16M12 4c-2.4 2.6-2.4 13.4 0 16" />
      </svg>
    </div>
  );
};
