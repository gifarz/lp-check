import type { RefObject } from 'react';

interface ForegroundMonolithsProps {
  leftRef: RefObject<HTMLDivElement | null>;
  rightRef: RefObject<HTMLDivElement | null>;
  theme: 'light' | 'dark';
}

function MonolithSilhouetteSvg({ theme }: { theme: 'light' | 'dark' }) {
  const isDark = theme === 'dark';
  const outerFill = isDark ? '#1F1F1F' : '#DCE3EC';
  const innerFill = isDark ? '#272727' : '#CBD5E1';
  const leftEdge = isDark ? '#60A5FA' : '#1B56B8';
  const rightEdge = isDark ? '#2DD4BF' : '#0D9488';

  return (
    <svg
      viewBox="0 0 1440 520"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      {/* Left architectural angular monolith */}
      <path
        d="M0 520 L0 198 L176 232 L344 316 L468 418 L572 520 Z"
        fill={outerFill}
      />
      <path
        d="M0 520 L0 264 L132 292 L292 374 L410 520 Z"
        fill={innerFill}
      />
      <path
        d="M0 198 L176 232 L344 316 L468 418"
        fill="none"
        stroke={leftEdge}
        strokeOpacity={isDark ? '0.55' : '0.45'}
        strokeWidth="2"
      />

      {/* Right architectural angular monolith */}
      <path
        d="M1440 520 L1440 176 L1250 220 L1076 312 L942 426 L868 520 Z"
        fill={outerFill}
      />
      <path
        d="M1440 520 L1440 248 L1296 286 L1132 376 L1018 520 Z"
        fill={innerFill}
      />
      <path
        d="M1440 176 L1250 220 L1076 312 L942 426"
        fill="none"
        stroke={rightEdge}
        strokeOpacity={isDark ? '0.55' : '0.48'}
        strokeWidth="2"
      />
    </svg>
  );
}

export function ForegroundMonoliths({ leftRef, rightRef, theme }: ForegroundMonolithsProps) {
  return (
    <>
      <div ref={leftRef} className="fg-monolith fg-monolith-l">
        <MonolithSilhouetteSvg theme={theme} />
      </div>
      <div ref={rightRef} className="fg-monolith fg-monolith-r">
        <MonolithSilhouetteSvg theme={theme} />
      </div>
    </>
  );
}
