/** Motion tokens. See the Motion table in docs/design.md. */

/** Default UI spring. */
export const SPRING = { type: "spring", bounce: 0, duration: 0.35 } as const;

/** A file landing in the composer: the only bounce in the app. */
export const LANDING = { type: "spring", bounce: 0.15, duration: 0.4 } as const;

/** Leaving before a swap: quick, so the incoming view isn't kept waiting. */
export const FADE_OUT = { opacity: 0, transition: { duration: 0.15, ease: "easeIn" } } as const;

/** A skeleton and the content it stood in for, trading places. */
export const CROSSFADE = { duration: 0.25, ease: "easeOut" } as const;

/** Seconds before a skeleton shows, so fast loads never flash it. */
export const SKELETON_DELAY = 0.2;

/** Content rising in: y 10→0 with a fade. `delay` staggers header → body (60ms). */
export const rise = (delay = 0) =>
  ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { ...SPRING, delay },
  }) as const;
