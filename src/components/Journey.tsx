import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Feather,
  Gem,
  Gift as GiftIcon,
  KeyRound,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import gardenUrl from "@/assets/garden.webp";
import musicUrl from "@/assets/golden-hour.mp3";
import skyUrl from "@/assets/sky.webp";
import { Atmosphere } from "@/components/Atmosphere";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { sceneList, type GiftView, type SceneId } from "@/lib/gift";

// canvas-confetti draws on a canvas and needs literal colours; these mirror the gold, peach and lavender tokens.
const SPARK_COLORS = ["#fbf0cf", "#ecd08a", "#e2a94e", "#f3bfa0", "#cdb7ec"];

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function burst(big: boolean) {
  if (prefersReducedMotion()) return;
  void import("canvas-confetti").then(({ default: confetti }) => {
    const base = { colors: SPARK_COLORS, disableForReducedMotion: true, ticks: 240, scalar: 0.8 };
    void confetti({ ...base, particleCount: big ? 140 : 60, spread: big ? 100 : 70, origin: { y: 0.45 } });
    if (big) {
      window.setTimeout(() => {
        void confetti({ ...base, particleCount: 60, angle: 60, spread: 65, origin: { x: 0, y: 0.7 } });
        void confetti({ ...base, particleCount: 60, angle: 120, spread: 65, origin: { x: 1, y: 0.7 } });
      }, 350);
    }
  });
}

const SCENE_NAMES: Record<SceneId, string> = {
  entrance: "The entrance",
  gift: "The gift box",
  memories: "The memory garden",
  envelopes: "The envelope garden",
  stars: "The wishing stars",
  surprises: "The surprise room",
  sky: "The golden sky",
};

type JourneyProps = {
  recipientName: string;
  senderName: string;
  message: string;
  gift: GiftView | null;
  /** Set when the sender is previewing; shows a way back to the editor. */
  onClose?: () => void;
};

export function Journey({ recipientName, senderName, message, gift, onClose }: JourneyProps) {
  const scenes = useMemo(() => sceneList(gift), [gift]);
  const [index, setIndex] = useState(0);
  const [musicOn, setMusicOn] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const scene = scenes[Math.min(index, scenes.length - 1)] ?? "entrance";
  const isLast = index >= scenes.length - 1;

  const go = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(scenes.length - 1, next)));
      window.scrollTo({ top: 0 });
      mainRef.current?.focus({ preventScroll: true });
    },
    [scenes.length],
  );

  function toggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    if (musicOn) {
      audio.pause();
      setMusicOn(false);
    } else {
      audio.volume = 0.5;
      void audio.play().then(
        () => setMusicOn(true),
        () => setMusicOn(false),
      );
    }
  }

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <Backdrop scene={scene} />
      <Atmosphere />
      <audio ref={audioRef} src={musicUrl} loop preload="none" />

      <div className="fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 p-3 sm:p-4">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="glass-card inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs uppercase tracking-[0.2em]"
          >
            <X className="size-4" aria-hidden="true" />
            Close preview
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "Turn music off" : "Turn music on"}
          className="glass-card inline-flex size-11 items-center justify-center rounded-full text-primary"
        >
          {musicOn ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
        </button>
      </div>

      <main
        ref={mainRef}
        tabIndex={-1}
        key={scene}
        aria-label={SCENE_NAMES[scene]}
        className="scene-in relative z-10 mx-auto flex min-h-dvh w-full max-w-2xl flex-col items-center justify-center px-5 pb-32 pt-20 text-center outline-hidden"
      >
        {scene === "entrance" ? <Entrance name={recipientName} onEnter={() => go(1)} /> : null}
        {scene === "gift" ? (
          <GiftBoxScene name={recipientName} sender={senderName} message={message} welcome={gift?.welcome ?? ""} />
        ) : null}
        {scene === "memories" && gift ? <MemoryGarden photos={gift.photos} /> : null}
        {scene === "envelopes" && gift ? <EnvelopeGarden notes={gift.envelopes} /> : null}
        {scene === "stars" && gift ? <WishingStars wishes={gift.stars} /> : null}
        {scene === "surprises" && gift ? <SurpriseRoom notes={gift.surprises} /> : null}
        {scene === "sky" ? <GoldenSky sender={senderName} onRestart={() => go(0)} preview={Boolean(onClose)} /> : null}
      </main>

      {scene !== "entrance" ? (
        <nav
          aria-label="Journey"
          className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="glass-card grid w-full max-w-md grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-full px-2 py-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              className="inline-flex h-11 items-center gap-1 rounded-full px-4 text-xs uppercase tracking-[0.2em] text-muted-foreground transition hover:text-primary"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Back
            </button>
            <div
              role="img"
              aria-label={`Step ${index + 1} of ${scenes.length}`}
              className="flex min-w-0 items-center justify-center gap-2"
            >
              {scenes.map((s, i) => (
                <span
                  key={s}
                  className={`size-1.5 rounded-full transition-all ${i === index ? "scale-150 bg-primary" : i < index ? "bg-primary/60" : "bg-muted-foreground/40"}`}
                />
              ))}
            </div>
            {isLast ? (
              <span className="w-24" />
            ) : (
              <button
                type="button"
                onClick={() => go(index + 1)}
                className="btn-gold inline-flex h-11 items-center gap-1 rounded-full px-5 text-xs font-medium uppercase tracking-[0.2em]"
              >
                Continue
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  );
}

function Backdrop({ scene }: { scene: SceneId }) {
  if (scene === "entrance") return <GardenBackdrop />;
  if (scene === "sky") {
    return (
      <div key="sky" aria-hidden="true" className="backdrop-in fixed inset-0 z-0">
        <img src={skyUrl} alt="" width={1600} height={1200} className="size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-b from-background/60 via-background/30 to-background/30" />
      </div>
    );
  }
  if (scene === "stars") {
    return <div key="night" aria-hidden="true" className="backdrop-in bg-night fixed inset-0 z-0" />;
  }
  return null;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">{children}</p>;
}

function SceneTitle({ children }: { children: ReactNode }) {
  return <h1 className="mt-3 font-display text-4xl font-medium leading-tight sm:text-5xl">{children}</h1>;
}

function Entrance({ name, onEnter }: { name: string; onEnter: () => void }) {
  return (
    <>
      <Eyebrow>For {name}</Eyebrow>
      <h1 className="mt-5 max-w-lg font-display text-5xl font-medium leading-[1.08] sm:text-6xl">
        Welcome to a little world <span className="text-gold-gradient italic">made just for you.</span>
      </h1>
      <button
        type="button"
        onClick={onEnter}
        className="btn-gold btn-glow mt-12 rounded-full px-12 py-4 text-sm font-medium uppercase tracking-[0.45em]"
      >
        Enter
      </button>
    </>
  );
}

type BoxStage = "closed" | "unwrapping" | "open";

/** The golden gift box on its own, so the waiting page can show it still wrapped. */
export function GiftBox({ stage }: { stage: BoxStage }) {
  return (
    <span className="giftbox block" data-stage={stage} data-testid="giftbox">
      <span className="gb-face gb-back" />
      <span className="gb-face gb-left" />
      <span className="gb-face gb-bottom" />
      <span className="gb-glow" />
      <span className="gb-face gb-right">
        <i className="gb-ribbon" />
      </span>
      <span className="gb-face gb-front">
        <i className="gb-ribbon" />
      </span>
      <span className="gb-lid">
        <span className="gb-lid-part gb-lid-left" />
        <span className="gb-lid-part gb-lid-top">
          <i className="gb-ribbon" />
          <i className="gb-ribbon gb-ribbon-cross" />
        </span>
        <span className="gb-lid-part gb-lid-right">
          <i className="gb-ribbon" />
        </span>
        <span className="gb-lid-part gb-lid-front">
          <i className="gb-ribbon" />
        </span>
        <span className="gb-bow" />
      </span>
    </span>
  );
}

/** The enchanted garden picture that fills the screen behind the entrance and the waiting page. */
export function GardenBackdrop() {
  return (
    <div key="garden" aria-hidden="true" className="backdrop-in fixed inset-0 z-0">
      <img
        src={gardenUrl}
        alt=""
        width={1600}
        height={1200}
        fetchPriority="high"
        className="size-full object-cover"
      />
      <div className="absolute inset-0 bg-linear-to-b from-background/50 via-background/30 to-background/75" />
    </div>
  );
}


function GiftBoxScene({
  name,
  sender,
  message,
  welcome,
}: {
  name: string;
  sender: string;
  message: string;
  welcome: string;
}) {
  const [stage, setStage] = useState<BoxStage>("closed");
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function open() {
    if (stage !== "closed") return;
    if (prefersReducedMotion()) {
      setStage("open");
      return;
    }
    setStage("unwrapping");
    timer.current = window.setTimeout(() => {
      setStage("open");
      burst(true);
    }, 1400);
  }

  return (
    <>
      <div className={stage === "open" ? "invisible" : undefined}>
        <Eyebrow>Something is waiting</Eyebrow>
      </div>
      <button
        type="button"
        onClick={open}
        disabled={stage !== "closed"}
        aria-label="Open the gift box"
        className="giftbox-stage mt-2 rounded-3xl outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <GiftBox stage={stage} />
      </button>

      {stage === "open" ? (
        <div className="reveal mt-4 w-full">
          <h1 className="font-display text-3xl font-medium italic leading-snug sm:text-4xl">
            <span className="text-gold-gradient" data-testid="welcome-line">
              {welcome || `This little world was made for you, ${name}.`}
            </span>
          </h1>
          <article className="glass-card mt-7 w-full rounded-2xl p-6 text-left sm:p-9">
            <p
              data-testid="capsule-message"
              className="whitespace-pre-wrap break-words font-display text-xl leading-relaxed sm:text-2xl"
            >
              {message}
            </p>
            {sender ? (
              <p className="mt-6 text-right font-display text-lg italic text-primary">— {sender}</p>
            ) : null}
          </article>
        </div>
      ) : (
        <p className="mt-2 text-muted-foreground" aria-live="polite">
          {stage === "closed" ? "Tap the gift to open it." : "Unwrapping…"}
        </p>
      )}
    </>
  );
}

const TILTS = ["-5deg", "4deg", "-2deg", "6deg", "-4deg", "3deg", "-6deg", "2deg"];

function MemoryGarden({ photos }: { photos: GiftView["photos"] }) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? undefined : photos[open];
  return (
    <>
      <Eyebrow>The memory garden</Eyebrow>
      <SceneTitle>Little moments, kept</SceneTitle>
      <p className="mt-3 text-muted-foreground">Tap a photograph to hold it closer.</p>
      <ul className="mt-9 flex w-full flex-wrap justify-center gap-x-5 gap-y-8">
        {photos.map((photo, i) => (
          <li key={photo.path} className="bob w-[calc(50%-0.625rem)] sm:w-[calc(33.333%-0.875rem)]" style={{ animationDelay: `${i * 0.6}s` }}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photograph ${i + 1}`}
              className="polaroid block w-full"
              style={{ rotate: TILTS[i % TILTS.length] }}
            >
              <img
                src={photo.url}
                alt=""
                loading="lazy"
                className="aspect-square w-full rounded-xs object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={current !== undefined} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="glass-card max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border-border p-4">
          <DialogTitle className="sr-only">Photograph</DialogTitle>
          {current ? (
            <div className="polaroid mt-6">
              <img src={current.url} alt="" className="max-h-[60dvh] w-full rounded-xs object-contain" />
              <DialogDescription className="px-2 pt-4 text-center font-display text-2xl italic text-paper-foreground">
                {current.caption || "A moment worth keeping."}
              </DialogDescription>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function EnvelopeGarden({ notes }: { notes: string[] }) {
  const [opened, setOpened] = useState<number[]>([]);
  const [reading, setReading] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function openEnvelope(i: number) {
    const wasOpen = opened.includes(i);
    if (!wasOpen) setOpened((prev) => [...prev, i]);
    if (wasOpen || prefersReducedMotion()) {
      setReading(i);
      return;
    }
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setReading(i), 650);
  }

  const note = reading === null ? undefined : notes[reading];
  return (
    <>
      <Eyebrow>The envelope garden</Eyebrow>
      <SceneTitle>Notes left for you</SceneTitle>
      <p className="mt-3 text-muted-foreground">Open them in any order.</p>
      <ul className="mt-10 flex w-full flex-wrap justify-center gap-x-6 gap-y-10">
        {notes.map((_, i) => (
          <li key={i} className="bob w-[calc(50%-0.75rem)] sm:w-[calc(33.333%-1rem)]" style={{ animationDelay: `${i * 0.7}s` }}>
            <button
              type="button"
              onClick={() => openEnvelope(i)}
              aria-label={`Open envelope ${i + 1}`}
              className="envelope"
              data-open={opened.includes(i)}
            >
              <span className="envelope-flap" />
              <span className="envelope-seal" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={note !== undefined} onOpenChange={(o) => !o && setReading(null)}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border-border bg-paper p-7 text-paper-foreground sm:p-9">
          <DialogTitle className="text-xs font-normal uppercase tracking-[0.35em] opacity-70">A note for you</DialogTitle>
          <DialogDescription className="whitespace-pre-wrap break-words font-display text-2xl leading-relaxed text-paper-foreground">
            {note}
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Hand-placed so stars never overlap and stay clear of the edges on small phones.
const STAR_SPOTS: Array<[number, number]> = [
  [18, 16],
  [52, 8],
  [82, 20],
  [34, 44],
  [68, 42],
  [14, 74],
  [46, 80],
  [84, 72],
  [56, 28],
];

function WishingStars({ wishes }: { wishes: string[] }) {
  const [seen, setSeen] = useState<number[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  return (
    <>
      <Eyebrow>The wishing stars</Eyebrow>
      <SceneTitle>Every star holds a wish</SceneTitle>
      <div className="relative mt-6 h-[42dvh] min-h-64 w-full">
        {wishes.map((_, i) => {
          const spot = STAR_SPOTS[i % STAR_SPOTS.length] ?? [50, 50];
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                setCurrent(i);
                if (!seen.includes(i)) {
                  setSeen((prev) => [...prev, i]);
                  burst(false);
                }
              }}
              aria-label={`Wishing star ${i + 1}`}
              aria-pressed={current === i}
              className="absolute flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring/60"
              style={{ left: `${spot[0]}%`, top: `${spot[1]}%` }}
            >
              <Star
                className="wish-star size-8 fill-current"
                data-open={seen.includes(i)}
                style={{ animationDelay: `${i * 0.4}s` }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="mt-4 min-h-28 w-full">
        {current !== null ? (
          <p
            key={current}
            data-testid="wish"
            className="glass-card reveal rounded-2xl px-6 py-5 font-display text-2xl italic leading-snug"
          >
            {wishes[current]}
          </p>
        ) : (
          <p className="text-muted-foreground">Tap a star.</p>
        )}
      </div>
    </>
  );
}

const OBJECTS = [
  { name: "A golden box", Icon: GiftIcon },
  { name: "A glowing key", Icon: KeyRound },
  { name: "A hidden gem", Icon: Gem },
  { name: "A feather note", Icon: Feather },
] as const;

function SurpriseRoom({ notes }: { notes: string[] }) {
  const [flipped, setFlipped] = useState<number[]>([]);
  return (
    <>
      <Eyebrow>The surprise room</Eyebrow>
      <SceneTitle>Curious little things</SceneTitle>
      <p className="mt-3 text-muted-foreground">Each one hides something different.</p>
      <ul className="mt-9 grid w-full gap-4 sm:grid-cols-2">
        {notes.map((note, i) => {
          const object = OBJECTS[i % OBJECTS.length] ?? OBJECTS[0];
          const isOpen = flipped.includes(i);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => setFlipped((prev) => (isOpen ? prev.filter((x) => x !== i) : [...prev, i]))}
                aria-expanded={isOpen}
                aria-label={isOpen ? `${object.name}: ${note}` : `Open ${object.name.toLowerCase()}`}
                className="flip block w-full rounded-2xl outline-hidden focus-visible:ring-3 focus-visible:ring-ring/60"
                data-flipped={isOpen}
              >
                <span className="flip-inner">
                  <span className="glass-card seal-ring flex min-h-44 flex-col items-center justify-center gap-4 rounded-2xl p-6">
                    <object.Icon className="size-10 text-primary" aria-hidden="true" />
                    <span className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{object.name}</span>
                  </span>
                  <span className="flip-back flex min-h-44 items-center justify-center rounded-2xl bg-paper p-6 text-paper-foreground">
                    <span className="whitespace-pre-wrap break-words font-display text-xl leading-snug">{note}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function GoldenSky({ sender, onRestart, preview }: { sender: string; onRestart: () => void; preview: boolean }) {
  return (
    <>
      <Sparkles className="size-8 text-primary" aria-hidden="true" />
      <h1 className="mt-6 max-w-lg font-display text-5xl font-medium italic leading-[1.1] sm:text-6xl">
        Some little moments deserve to be remembered. ✨
      </h1>
      {sender ? <p className="mt-6 font-display text-2xl italic text-primary">— {sender}</p> : null}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => burst(true)}
          className="btn-gold rounded-full px-7 py-3.5 text-xs font-medium uppercase tracking-[0.25em]"
        >
          Scatter golden light
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="glass-card rounded-full px-7 py-3.5 text-xs font-medium uppercase tracking-[0.25em] text-primary"
        >
          Walk through again
        </button>
      </div>
      {preview ? null : (
        <Link
          to="/"
          className="mt-10 text-xs uppercase tracking-[0.3em] text-foreground/80 underline-offset-4 hover:text-primary hover:underline"
        >
          Create your own capsule
        </Link>
      )}
    </>
  );
}
