import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Atmosphere } from "@/components/Atmosphere";
import { GardenBackdrop, GiftBox, Journey } from "@/components/Journey";
import { getCapsule } from "@/lib/capsules.functions";
import { splitRemaining } from "@/lib/countdown";

const capsuleQuery = (slug: string) =>
  queryOptions({
    queryKey: ["capsule", slug],
    queryFn: async () => {
      const capsule = await getCapsule({ data: { slug } });
      if (!capsule) throw notFound();
      return capsule;
    },
  });

export const Route = createFileRoute("/c/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(capsuleQuery(params.slug)),
  head: ({ loaderData }) => {
    const title = loaderData
      ? `A gift capsule for ${loaderData.recipientName} · Golden Hour Capsule`
      : "Golden Hour Capsule";
    const description = "Something special is sealed inside. It opens when the time is right.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: CapsulePage,
  notFoundComponent: CapsuleNotFound,
  errorComponent: CapsuleError,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <GardenBackdrop />
      <Atmosphere />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center px-5 py-14 text-center">
        {children}
        <Link
          to="/"
          className="mt-12 text-xs uppercase tracking-[0.3em] text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
        >
          Create your own capsule
        </Link>
      </main>
    </div>
  );
}

function CapsuleNotFound() {
  return (
    <Shell>
      <h1 className="font-display text-4xl font-medium">This capsule can't be found</h1>
      <p className="mt-3 text-muted-foreground">
        The link may be incomplete. Ask the sender to share it again.
      </p>
    </Shell>
  );
}

function CapsuleError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Shell>
      <h1 className="font-display text-4xl font-medium">The capsule didn't load</h1>
      <button
        type="button"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
        className="btn-gold mt-6 rounded-full px-6 py-3 text-sm font-medium uppercase tracking-[0.2em]"
      >
        Try again
      </button>
    </Shell>
  );
}

function CapsulePage() {
  const { slug } = Route.useParams();
  const { data, refetch, isFetching } = useSuspenseQuery(capsuleQuery(slug));

  // Start from the server's clock so the first render matches on server and browser.
  const [now, setNow] = useState(() => Date.parse(data.serverNow));
  const [mounted, setMounted] = useState(false);
  const offsetRef = useRef(0);
  const fetchingRef = useRef(false);
  fetchingRef.current = isFetching;

  useEffect(() => {
    offsetRef.current = Date.parse(data.serverNow) - Date.now();
  }, [data.serverNow]);

  useEffect(() => {
    setMounted(true);
    const id = window.setInterval(() => setNow(Date.now() + offsetRef.current), 500);
    return () => window.clearInterval(id);
  }, []);

  const unlockMs = Date.parse(data.unlockAt);
  const remaining = unlockMs - now;

  // When the countdown ends, ask the server for the message; it decides whether it's time.
  useEffect(() => {
    if (!data.unlocked && remaining <= 0 && !fetchingRef.current) {
      void refetch();
    }
  }, [now, data.unlocked, remaining, refetch]);

  const from = data.senderName ? `from ${data.senderName}` : null;

  if (data.unlocked && data.message !== null) {
    return (
      <Journey
        recipientName={data.recipientName}
        senderName={data.senderName}
        message={data.message}
        gift={data.gift}
      />
    );
  }

  const parts = splitRemaining(remaining);
  const cells: Array<[string, number]> = [
    ["Days", parts.days],
    ["Hours", parts.hours],
    ["Minutes", parts.minutes],
    ["Seconds", parts.seconds],
  ];

  return (
    <Shell>
      <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
        A little world is waiting
      </p>
      <div className="giftbox-stage relative mt-2" aria-hidden="true">
        <GiftBox stage="closed" />
        <span className="seal-ring absolute bottom-2 left-1/2 flex size-11 -translate-x-1/2 items-center justify-center rounded-full bg-card/80 text-primary backdrop-blur-sm">
          <Lock className="size-5" />
        </span>
      </div>
      <h1 className="mt-6 font-display text-5xl font-medium leading-tight sm:text-6xl">
        For <span className="text-gold-gradient italic">{data.recipientName}</span>
      </h1>
      {from ? <p className="mt-2 font-display text-xl italic text-muted-foreground">{from}</p> : null}

      <p className="mt-9 text-xs uppercase tracking-[0.3em] text-muted-foreground">
        {remaining > 0 ? "Opens in" : "Opening…"}
      </p>
      <div
        role="timer"
        aria-label="Time until the capsule opens"
        className="mt-4 grid w-full grid-cols-4 gap-2 sm:gap-4"
      >
        {cells.map(([label, value]) => (
          <div key={label} className="glass-card rounded-xl px-1 py-4 sm:py-6">
            <div
              suppressHydrationWarning
              data-testid={`countdown-${label.toLowerCase()}`}
              className="font-display text-4xl font-medium tabular-nums text-primary sm:text-6xl"
            >
              {String(value).padStart(2, "0")}
            </div>
            <div className="mt-1 text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground sm:text-xs">
              {label}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 min-h-6 text-muted-foreground">
        {mounted
          ? `Unlocks ${new Date(unlockMs).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}`
          : ""}
      </p>
      <p className="mt-2 text-sm text-muted-foreground/80">
        The gift box opens by itself when the time comes. No peeking.
      </p>
    </Shell>
  );
}
