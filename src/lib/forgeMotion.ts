export const QOUT = 'cubic-bezier(0.25, 1, 0.5, 1)';
export const COUT = 'cubic-bezier(0.33, 1, 0.68, 1)';
export const CIN = 'cubic-bezier(0.32, 0, 0.67, 0)';

export const WORD_STAGGER_DELAYS = [0, 100, 270, 240, 200, 370]; // Exact 1,2,5,4,3,6 order

export function commitAndCancel(el: HTMLElement | null | undefined): void {
  if (!el) return;
  const anims = el.getAnimations();
  for (const anim of anims) {
    try {
      anim.commitStyles();
    } catch {
      // Element may not be rendered or anim already idle
    }
    anim.cancel();
  }
}

export function animateEl(
  el: HTMLElement | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions
): Animation | null {
  if (!el) return null;
  return el.animate(keyframes, { fill: 'both', ...options });
}

/**
 * Exact 55-keyframe exponential-settle curve from Forge Gate Section 2:
 * t < 0.47s: f(t) = 1 - 1.506 * t (steady glide)
 * t >= 0.47s: f(t) = 0.293 * e^(-(t - 0.47) / 0.232) (exponential settle)
 */
export function buildGlideSettleKeyframes(
  direction: 'in' | 'out',
  viewportHeight: number
): Keyframe[] {
  const frames: Keyframe[] = [];
  const steps = 54;
  for (let k = 0; k <= steps; k++) {
    const t = (k / steps) * 1.8;
    let f =
      k === steps
        ? 0
        : t < 0.47
          ? 1 - 1.506 * t
          : 0.293 * Math.exp(-(t - 0.47) / 0.232);

    if (f < 0) f = 0;

    if (direction === 'in') {
      frames.push({
        offset: k / steps,
        transform: `translateY(${(f * viewportHeight).toFixed(2)}px)`,
        opacity: 1,
      });
    } else {
      const outOffset = 1 - f;
      frames.push({
        offset: k / steps,
        transform: `translateY(${(outOffset * viewportHeight).toFixed(2)}px)`,
        opacity: k === steps ? 0 : 1,
      });
    }
  }
  return frames;
}

/**
 * Scrubs the 3D scene camera progress ref from 0->1 or 1->0 using Forge Gate's
 * exact cubic ease-out curve: 1 - (1 - x)^3.
 */
export function runCameraScrub(
  cameraProgressRef: React.MutableRefObject<number>,
  forward: boolean,
  delayMs: number,
  durationMs: number,
  reducedMotion: boolean
): () => void {
  if (reducedMotion) {
    cameraProgressRef.current = forward ? 1 : 0;
    return () => {};
  }

  let rafId = 0;
  const startVal = cameraProgressRef.current;
  const targetVal = forward ? 1 : 0;

  const timerId = window.setTimeout(() => {
    const startTime = performance.now();
    const tick = (now: number) => {
      const x = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - x, 3);
      cameraProgressRef.current = startVal + (targetVal - startVal) * eased;
      if (x < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        cameraProgressRef.current = targetVal;
      }
    };
    rafId = requestAnimationFrame(tick);
  }, delayMs);

  return () => {
    window.clearTimeout(timerId);
    cancelAnimationFrame(rafId);
  };
}
