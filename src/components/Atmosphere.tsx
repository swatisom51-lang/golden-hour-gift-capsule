// Deterministic pseudo-random so server and browser render identical positions.
function rnd(i: number, salt: number): number {
  const n = (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
  return (n % 10000) / 10000;
}

const stars = Array.from({ length: 70 }, (_, i) => ({
  left: `${(rnd(i, 1) * 100).toFixed(2)}%`,
  top: `${(rnd(i, 2) * 100).toFixed(2)}%`,
  size: `${(1 + rnd(i, 3) * 2).toFixed(1)}px`,
  delay: `${(rnd(i, 4) * 5).toFixed(2)}s`,
  duration: `${(2.5 + rnd(i, 5) * 3.5).toFixed(2)}s`,
}));

const hearts = Array.from({ length: 12 }, (_, i) => ({
  left: `${(4 + rnd(i, 11) * 92).toFixed(2)}%`,
  size: `${(10 + rnd(i, 12) * 14).toFixed(0)}px`,
  delay: `${(rnd(i, 13) * 16).toFixed(2)}s`,
  duration: `${(14 + rnd(i, 14) * 12).toFixed(2)}s`,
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
      {hearts.map((h, i) => (
        <span
          key={`h${i}`}
          className="heart"
          style={{
            left: h.left,
            fontSize: h.size,
            animationDelay: h.delay,
            animationDuration: h.duration,
          }}
        >
          ♥
        </span>
      ))}
    </div>
  );
}
