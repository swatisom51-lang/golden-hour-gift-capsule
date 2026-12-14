export type CountdownParts = { days: number; hours: number; minutes: number; seconds: number };

/** Splits a remaining duration into whole days, hours, minutes and seconds; never negative. */
export function splitRemaining(ms: number): CountdownParts {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}
