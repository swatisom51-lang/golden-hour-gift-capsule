// Deterministic pseudo-random so server and browser render identical positions.
function rnd(i: number, salt: number): number {
  const n = (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
  return (n % 10000) / 10000;
}

const stars = Array.from({ length: 36 }, (_, i) => ({
  left: `${(rnd(i, 1) * 100).toFixed(2)}%`,
  top: `${(rnd(i, 2) * 70).toFixed(2)}%`,
  size: `${(1 + rnd(i, 3) * 2).toFixed(1)}px`,
  delay: `${(rnd(i, 4) * 5).toFixed(2)}s`,
  duration: `${(2.5 + rnd(i, 5) * 3.5).toFixed(2)}s`,
}));

const fireflies = Array.from({ length: 16 }, (_, i) => ({
  left: `${(3 + rnd(i, 31) * 94).toFixed(2)}%`,
  top: `${(25 + rnd(i, 32) * 70).toFixed(2)}%`,
  delay: `${(rnd(i, 33) * 12).toFixed(2)}s`,
  duration: `${(9 + rnd(i, 34) * 8).toFixed(2)}s`,
}));

const dust = Array.from({ length: 20 }, (_, i) => ({
  left: `${(rnd(i, 41) * 100).toFixed(2)}%`,
  size: `${(2 + rnd(i, 42) * 3).toFixed(1)}px`,
  delay: `${(rnd(i, 43) * 18).toFixed(2)}s`,
  duration: `${(14 + rnd(i, 44) * 12).toFixed(2)}s`,
}));

const butterflies = Array.from({ length: 4 }, (_, i) => ({
  left: `${(8 + rnd(i, 51) * 80).toFixed(2)}%`,
  size: Math.round(16 + rnd(i, 52) * 10),
  delay: `${(i * 6.5 + rnd(i, 53) * 3).toFixed(2)}s`,
  duration: `${(22 + rnd(i, 54) * 10).toFixed(2)}s`,
  tone: i % 2 === 0 ? "text-peach" : "text-lavender",
}));

const orbs = Array.from({ length: 7 }, (_, i) => ({
  left: `${(rnd(i, 21) * 100).toFixed(2)}%`,
  top: `${(rnd(i, 22) * 100).toFixed(2)}%`,
  size: `${(120 + rnd(i, 23) * 220).toFixed(0)}px`,
  delay: `${(rnd(i, 24) * 8).toFixed(2)}s`,
}));

export function Atmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {orbs.map((o, i) => (
        <span
          key={`o${i}`}
          className="orb"
          style={{ left: o.left, top: o.top, width: o.size, height: o.size, animationDelay: o.delay }}
        />
      ))}
      {stars.map((s, i) => (
        <span
          key={`s${i}`}
          className="star"
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
            animationDuration: s.duration,
          }}
        />
      ))}
      {dust.map((d, i) => (
        <span
          key={`d${i}`}
          className="dust"
          style={{
            left: d.left,
            width: d.size,
            height: d.size,
            animationDelay: d.delay,
            animationDuration: d.duration,
          }}
        />
      ))}
      {fireflies.map((f, i) => (
        <span
          key={`f${i}`}
          className="firefly"
          style={{ left: f.left, top: f.top, animationDelay: f.delay, animationDuration: f.duration }}
        />
      ))}
      {butterflies.map((b, i) => (
        <span
          key={`b${i}`}
          className={`butterfly ${b.tone}`}
          style={{ left: b.left, animationDelay: b.delay, animationDuration: b.duration }}
        >
          <svg width={b.size} height={b.size} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 12C9 4 2 3 2 9c0 4 5 5 10 3zM12 12c3-8 10-9 10-3 0 4-5 5-10 3zM12 12c-3 1-7 4-5 8 2 3 5-2 5-8zM12 12c3 1 7 4 5 8-2 3-5-2-5-8z" />
          </svg>
        </span>
      ))}
    </div>
  );
}
