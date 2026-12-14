const heights = ["h-12", "h-16", "h-20", "h-16", "h-12"];

export function Candles() {
  return (
    <div aria-hidden="true" className="flex items-end justify-center gap-5 sm:gap-7">
      {heights.map((h, i) => (
        <div key={i} className="flex flex-col items-center">
          <span className="flame" style={{ animationDelay: `${i * 0.23}s` }} />
          <span className="h-2 w-px bg-muted-foreground" />
          <span className={`candle-body w-2.5 rounded-sm ${h}`} />
        </div>
      ))}
    </div>
  );
}
