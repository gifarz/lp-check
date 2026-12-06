import type { RefObject } from 'react';

interface ForegroundMonolithsProps {
  leftRef: RefObject<HTMLDivElement | null>;
  rightRef: RefObject<HTMLDivElement | null>;
}

/**
 * Architectural Slate-Glass Foreground Monoliths.
 * Uses Forge Gate's exact 50% left / 50% right clip-path sandwich in front of the
 * giant display word ("LIQUID"), parting horizontally (-51% / +51%) on scroll.
 */
function MonolithSilhouetteSvg() {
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
        fill="#DCE3EC"
      />
      <path
        d="M0 520 L0 264 L132 292 L292 374 L410 520 Z"
        fill="#CBD5E1"
      />
      <path
        d="M0 198 L176 232 L344 316 L468 418"
        fill="none"
        stroke="#1B56B8"
        strokeOpacity="0.45"
        strokeWidth="2"
      />

      {/* Right architectural angular monolith */}
      <path
        d="M1440 520 L1440 176 L1250 220 L1076 312 L942 426 L868 520 Z"
        fill="#DCE3EC"
      />
      <path
        d="M1440 520 L1440 248 L1296 286 L1132 376 L1018 520 Z"
        fill="#CBD5E1"
      />
      <path
        d="M1440 176 L1250 220 L1076 312 L942 426"
        fill="none"
        stroke="#0D9488"
        strokeOpacity="0.48"
        strokeWidth="2"
      />
    </svg>
  );
}

export function ForegroundMonoliths({ leftRef, rightRef }: ForegroundMonolithsProps) {
  return (
    <>
      <div ref={leftRef} className="fg-monolith fg-monolith-l">
        <MonolithSilhouetteSvg />
      </div>
      <div ref={rightRef} className="fg-monolith fg-monolith-r">
        <MonolithSilhouetteSvg />
      </div>
    </>
  );
}
