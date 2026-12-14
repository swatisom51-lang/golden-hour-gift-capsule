import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Lock, MessageCircle, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Atmosphere } from "@/components/Atmosphere";
import { Candles } from "@/components/Candles";
import { createCapsule } from "@/lib/capsules.functions";
import { fieldClass, labelClass } from "@/lib/form-styles";
import { readSaved, rememberCapsule, type SavedCapsule as Saved } from "@/lib/saved-capsules";

const TITLE = "Golden Hour Capsule — a little gift, sealed in time";
const DESCRIPTION =
  "Seal a message, photos and little surprises in an enchanted gift that opens at the exact moment you choose.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });
}

function Index() {
  const [recipientName, setRecipientName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [message, setMessage] = useState("");
  const [unlockLocal, setUnlockLocal] = useState("");
  const [minLocal, setMinLocal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Saved | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);

  useEffect(() => {
    setMinLocal(toLocalInput(new Date(Date.now() + 60_000)));
    setSaved(readSaved());
  }, []);

  const create = useServerFn(createCapsule);
  const mutation = useMutation({ mutationFn: create });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const when = new Date(unlockLocal);
    if (!unlockLocal || Number.isNaN(when.getTime())) {
      setError("Please choose the date and time the capsule should open.");
      return;
    }
    if (when.getTime() <= Date.now()) {
      setError("Please choose an unlock time in the future.");
      return;
    }
    const unlockAt = when.toISOString();
    const name = recipientName.trim();
    mutation.mutate(
      { data: { recipientName: name, senderName: senderName.trim(), message, unlockAt } },
      {
        onSuccess: (res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          const entry: Saved = { slug: res.slug, recipientName: name, unlockAt, editKey: res.editKey };
          setSaved(rememberCapsule(entry));
          setCreated(entry);
          setMessage("");
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
        onError: () => setError("Something went wrong while sealing the capsule. Please try again."),
      },
    );
  }

  return (
    <div className="relative min-h-dvh">
      <Atmosphere />
      <main className="relative z-10 mx-auto w-full max-w-xl px-5 pb-20 pt-12 sm:pt-20">
        <header className="text-center">
          <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">
            Golden Hour Capsule
          </p>
          <div className="mt-8">
            <Candles />
          </div>
          <h1 className="mt-8 font-display text-5xl font-medium leading-[1.05] sm:text-6xl">
            A little gift,
            <br />
            <span className="text-gold-gradient italic">sealed in time</span>
          </h1>
          <p className="mx-auto mt-5 max-w-sm text-base text-muted-foreground">
            Write your message, choose the moment it opens, then fill it with photos and surprises.
          </p>
        </header>

        {created ? (
          <SharePanel capsule={created} onAnother={() => setCreated(null)} />
        ) : (
          <form onSubmit={onSubmit} className="glass-card reveal mt-10 rounded-2xl p-6 sm:p-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="recipient" className={labelClass}>
                  For
                </label>
                <input
                  id="recipient"
                  required
                  maxLength={60}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Their name"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="sender" className={labelClass}>
                  From
                </label>
                <input
                  id="sender"
                  maxLength={60}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your name (optional)"
                  className={fieldClass}
                />
              </div>
            </div>

            <div className="mt-5">
              <label htmlFor="message" className={labelClass}>
                Your message
              </label>
              <textarea
                id="message"
                required
                maxLength={5000}
                rows={7}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Dear friend…"
                className={`${fieldClass} resize-y font-display text-xl leading-relaxed`}
              />
            </div>

            <div className="mt-5">
              <label htmlFor="unlock" className={labelClass}>
                Opens on
              </label>
              <input
                id="unlock"
                type="datetime-local"
                required
                min={minLocal}
                value={unlockLocal}
                onChange={(e) => setUnlockLocal(e.target.value)}
                className={fieldClass}
              />
            </div>

            {error ? (
              <p role="alert" className="mt-4 text-sm text-destructive">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="btn-gold mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-medium uppercase tracking-[0.25em]"
            >
              <Lock className="size-4" aria-hidden="true" />
              {mutation.isPending ? "Sealing…" : "Seal the capsule"}
            </button>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              The message is kept safely online and stays hidden until the time you choose.
            </p>
          </form>
        )}

        {saved.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-center text-xs uppercase tracking-[0.4em] text-muted-foreground">
              Your capsules
            </h2>
            <ul className="mt-5 space-y-3">
              {saved.map((c) => (
                <li key={c.slug}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-card/50 px-5 py-4">
                    <span className="min-w-0">
                      <span className="block truncate font-display text-xl">For {c.recipientName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Opens {formatWhen(c.unlockAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-4 text-xs uppercase tracking-[0.2em] text-primary">
                      {c.editKey ? (
                        <Link
                          to="/edit/$slug"
                          params={{ slug: c.slug }}
                          aria-label={`Edit the capsule for ${c.recipientName}`}
                          className="py-2 underline-offset-4 hover:underline"
                        >
                          Edit
                        </Link>
                      ) : null}
                      <Link
                        to="/c/$slug"
                        params={{ slug: c.slug }}
                        aria-label={`View the capsule for ${c.recipientName}`}
                        className="py-2 underline-offset-4 hover:underline"
                      >
                        View
                      </Link>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  );
}

function SharePanel({ capsule, onAnother }: { capsule: Saved; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    setUrl(`${window.location.origin}/c/${capsule.slug}`);
  }, [capsule.slug]);

  const shareText = `✨ ${capsule.recipientName}, I've sealed a little gift for you. It opens when the time is right.\n${url}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="glass-card reveal mt-10 rounded-2xl p-6 text-center sm:p-8">
      <div className="seal-ring mx-auto flex size-16 items-center justify-center rounded-full text-primary">
        <Lock className="size-6" aria-hidden="true" />
      </div>
      <h2 className="mt-6 font-display text-4xl font-medium">Your capsule is sealed</h2>
      <p className="mt-3 text-muted-foreground">
        For <span className="text-foreground">{capsule.recipientName}</span> · opens{" "}
        {formatWhen(capsule.unlockAt)}
      </p>

      {capsule.editKey ? (
        <Link
          to="/edit/$slug"
          params={{ slug: capsule.slug }}
          className="btn-gold btn-glow mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-sm font-medium uppercase tracking-[0.2em]"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          Fill it with surprises
        </Link>
      ) : null}

      <label htmlFor="share-link" className={`${labelClass} mt-7 text-left`}>
        Capsule link
      </label>
      <input
        id="share-link"
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className={`${fieldClass} text-sm`}
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-primary/60 px-6 py-4 text-sm font-medium uppercase tracking-[0.2em] text-primary transition hover:bg-primary/10"
        >
          <MessageCircle className="size-4" aria-hidden="true" />
          Send on WhatsApp
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-primary/60 px-6 py-4 text-sm font-medium uppercase tracking-[0.2em] text-primary transition hover:bg-primary/10"
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
        <Link
          to="/c/$slug"
          params={{ slug: capsule.slug }}
          className="text-primary underline-offset-4 hover:underline"
        >
          See what they'll see
        </Link>
        <button
          type="button"
          onClick={onAnother}
          className="text-muted-foreground underline-offset-4 hover:underline"
        >
          Write another
        </button>
      </div>
    </section>
  );
}
