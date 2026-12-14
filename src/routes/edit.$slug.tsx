import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Eye, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { Atmosphere } from "@/components/Atmosphere";
import { Journey } from "@/components/Journey";
import { supabase } from "@/integrations/supabase/client";
import { getCapsuleEditor, requestPhotoUpload, saveCapsule } from "@/lib/capsules.functions";
import type { CapsuleEditorView } from "@/lib/capsules.server";
import { fieldClass, labelClass } from "@/lib/form-styles";
import { GIFT_LIMITS, type GiftPhotoView, type GiftView } from "@/lib/gift";
import { toUploadJpeg } from "@/lib/photo";
import { readSaved, rememberCapsule } from "@/lib/saved-capsules";

const TITLE = "Fill your capsule · Golden Hour Capsule";
const DESCRIPTION = "Add photos, notes and little surprises to the capsule you sealed.";

export const Route = createFileRoute("/edit/$slug")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditPage,
});

// Generic lines the sender can choose to start from; never added on their behalf.
const STARTER_WISHES = [
  "You make ordinary days feel lighter.",
  "Your kindness is noticed, even when nobody says so.",
  "You are braver than you give yourself credit for.",
  "Thank you for being exactly who you are.",
];

const SURPRISE_OBJECTS = ["The golden box", "The glowing key", "The hidden gem", "The feather note"];

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <Atmosphere />
      <main className="relative z-10 mx-auto w-full max-w-xl px-5 pb-40 pt-10 sm:pt-16">{children}</main>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Frame>
      <div className="glass-card mt-16 rounded-2xl p-8 text-center">
        <h1 className="font-display text-4xl font-medium">{title}</h1>
        <p className="mt-3 text-muted-foreground">{children}</p>
        <Link
          to="/"
          className="mt-6 inline-block text-xs uppercase tracking-[0.3em] text-primary underline-offset-4 hover:underline"
        >
          Back to the start
        </Link>
      </div>
    </Frame>
  );
}

function EditPage() {
  const { slug } = Route.useParams();
  // undefined until the browser has looked for the private key.
  const [editKey, setEditKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const fromLink = /^#k=([a-f0-9]{32})$/.exec(window.location.hash)?.[1];
    const stored = readSaved().find((c) => c.slug === slug)?.editKey;
    setEditKey(fromLink ?? stored ?? null);
  }, [slug]);

  const load = useServerFn(getCapsuleEditor);
  const query = useQuery({
    queryKey: ["capsule-edit", slug, editKey],
    queryFn: () => load({ data: { slug, editKey: editKey ?? "" } }),
    enabled: typeof editKey === "string" && /^[a-f0-9]{20}$/.test(slug),
    staleTime: Infinity,
  });

  if (editKey === undefined || (query.isPending && query.fetchStatus !== "idle")) {
    return (
      <Frame>
        <p className="mt-24 text-center text-muted-foreground">Opening your capsule…</p>
      </Frame>
    );
  }
  if (query.isError) {
    return <Notice title="The capsule didn't load">Please check your connection and reload the page.</Notice>;
  }
  if (!editKey || !query.data) {
    return (
      <Notice title="This capsule can't be edited here">
        Only the person who sealed it can change it. Open this page on the device you used to seal it, or use your
        private edit link.
      </Notice>
    );
  }
  return <Editor key={slug} slug={slug} editKey={editKey} initial={query.data} />;
}

function padTo(items: string[], length: number): string[] {
  return Array.from({ length }, (_, i) => items[i] ?? "");
}

type SaveState = "idle" | "saved" | "failed";

function Editor({ slug, editKey, initial }: { slug: string; editKey: string; initial: CapsuleEditorView }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState(initial.message);
  const [welcome, setWelcome] = useState(initial.gift?.welcome ?? "");
  const [photos, setPhotos] = useState<GiftPhotoView[]>(initial.gift?.photos ?? []);
  const [envelopes, setEnvelopes] = useState<string[]>(initial.gift?.envelopes ?? []);
  const [stars, setStars] = useState<string[]>(initial.gift?.stars ?? []);
  const [surprises, setSurprises] = useState<string[]>(padTo(initial.gift?.surprises ?? [], GIFT_LIMITS.surprises));
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    rememberCapsule({ slug, recipientName: initial.recipientName, unlockAt: initial.unlockAt, editKey });
  }, [slug, editKey, initial.recipientName, initial.unlockAt]);

  function touch() {
    setDirty(true);
    setSaveState("idle");
  }

  const requestUpload = useServerFn(requestPhotoUpload);
  const save = useServerFn(saveCapsule);
  const mutation = useMutation({ mutationFn: save });

  async function onPickPhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, GIFT_LIMITS.photos - photos.length);
    e.target.value = "";
    if (files.length === 0) return;
    setPhotoError(null);
    setUploading(true);
    try {
      for (const file of files) {
        const blob = await toUploadJpeg(file);
        const slot = await requestUpload({ data: { slug, editKey } });
        if (!slot) throw new Error("not allowed");
        const { error } = await supabase.storage
          .from("capsule-photos")
          .uploadToSignedUrl(slot.path, slot.token, blob, { contentType: "image/jpeg" });
        if (error) throw error;
        setPhotos((prev) => [...prev, { path: slot.path, caption: "", url: URL.createObjectURL(blob) }]);
        touch();
      }
    } catch (err) {
      console.error(err);
      setPhotoError("That photo couldn't be added. Please try a JPG or PNG picture.");
    } finally {
      setUploading(false);
    }
  }

  function onSave() {
    if (message.trim().length === 0) {
      setSaveState("failed");
      return;
    }
    mutation.mutate(
      {
        data: {
          slug,
          editKey,
          message,
          gift: {
            welcome,
            photos: photos.map(({ path, caption }) => ({ path, caption })),
            envelopes,
            stars,
            surprises,
          },
        },
      },
      {
        onSuccess: (res) => {
          setSaveState(res.ok ? "saved" : "failed");
          if (res.ok) {
            setDirty(false);
            void queryClient.invalidateQueries({ queryKey: ["capsule", slug] });
            void queryClient.invalidateQueries({ queryKey: ["capsule-edit", slug] });
          }
        },
        onError: () => setSaveState("failed"),
      },
    );
  }

  async function copyEditLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/edit/${slug}#k=${editKey}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (preview) {
    const filled = (items: string[]) => items.map((s) => s.trim()).filter((s) => s.length > 0);
    const draft: GiftView = {
      welcome: welcome.trim(),
      photos,
      envelopes: filled(envelopes),
      stars: filled(stars),
      surprises: filled(surprises),
    };
    return (
      <Journey
        recipientName={initial.recipientName}
        senderName={initial.senderName}
        message={message}
        gift={draft}
        onClose={() => setPreview(false)}
      />
    );
  }

  return (
    <Frame>
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">Golden Hour Capsule</p>
        <h1 className="mt-4 font-display text-5xl font-medium leading-tight">
          Fill the gift for <span className="text-gold-gradient italic">{initial.recipientName}</span>
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-muted-foreground">
          Everything here stays hidden until the capsule opens. Rooms you leave empty are simply skipped.
        </p>
      </header>

      <Section title="The gift box" hint="A short welcome appears when the box opens, followed by your letter.">
        <label htmlFor="welcome" className={labelClass}>
          Welcome line
        </label>
        <input
          id="welcome"
          maxLength={GIFT_LIMITS.welcome}
          value={welcome}
          onChange={(e) => {
            setWelcome(e.target.value);
            touch();
          }}
          placeholder={`This little world was made for you, ${initial.recipientName}.`}
          className={fieldClass}
        />
        <label htmlFor="letter" className={`${labelClass} mt-5`}>
          Your letter
        </label>
        <textarea
          id="letter"
          required
          rows={6}
          maxLength={5000}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            touch();
          }}
          className={`${fieldClass} resize-y font-display text-xl leading-relaxed`}
        />
      </Section>

      <Section title="The memory garden" hint={`Up to ${GIFT_LIMITS.photos} photographs, each with a short caption.`}>
        {photos.length > 0 ? (
          <ul className="mb-4 space-y-3">
            {photos.map((photo, i) => (
              <li key={photo.path} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <img src={photo.url} alt="" className="size-16 rounded-md object-cover" />
                <input
                  aria-label={`Caption for photo ${i + 1}`}
                  maxLength={GIFT_LIMITS.caption}
                  value={photo.caption}
                  onChange={(e) => {
                    const caption = e.target.value;
                    setPhotos((prev) => prev.map((p, j) => (j === i ? { ...p, caption } : p)));
                    touch();
                  }}
                  placeholder="A short caption"
                  className={fieldClass}
                />
                <RemoveButton
                  label={`Remove photo ${i + 1}`}
                  onClick={() => {
                    setPhotos((prev) => prev.filter((_, j) => j !== i));
                    touch();
                  }}
                />
              </li>
            ))}
          </ul>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          onChange={onPickPhotos}
          aria-label="Choose photos"
          className="sr-only"
        />
        <AddButton
          disabled={uploading || photos.length >= GIFT_LIMITS.photos}
          onClick={() => fileInput.current?.click()}
          icon={<ImagePlus className="size-4" aria-hidden="true" />}
        >
          {uploading ? "Adding…" : "Add photos"}
        </AddButton>
        {photoError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {photoError}
          </p>
        ) : null}
      </Section>

      <Section title="The envelope garden" hint={`Up to ${GIFT_LIMITS.envelopes} short notes, one per envelope.`}>
        <NoteList
          name="Envelope note"
          items={envelopes}
          max={GIFT_LIMITS.envelopes}
          maxLength={GIFT_LIMITS.envelope}
          rows={3}
          placeholder="Something you'd like her to read…"
          addLabel="Add an envelope"
          onChange={(next) => {
            setEnvelopes(next);
            touch();
          }}
        />
      </Section>

      <Section title="The wishing stars" hint={`Up to ${GIFT_LIMITS.stars} stars, each hiding one kind line.`}>
        <NoteList
          name="Star wish"
          items={stars}
          max={GIFT_LIMITS.stars}
          maxLength={GIFT_LIMITS.star}
          rows={2}
          placeholder="A compliment or a thank-you…"
          addLabel="Add a star"
          onChange={(next) => {
            setStars(next);
            touch();
          }}
        />
        {stars.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              setStars(STARTER_WISHES);
              touch();
            }}
            className="mt-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-primary"
          >
            Start with a few example wishes to rewrite
          </button>
        ) : null}
      </Section>

      <Section title="The surprise room" hint="Four curious objects. Each one you fill in reveals its note when tapped.">
        <div className="space-y-4">
          {surprises.map((value, i) => (
            <div key={i}>
              <label htmlFor={`surprise-${i}`} className={labelClass}>
                {SURPRISE_OBJECTS[i]}
              </label>
              <textarea
                id={`surprise-${i}`}
                rows={2}
                maxLength={GIFT_LIMITS.surprise}
                value={value}
                onChange={(e) => {
                  const text = e.target.value;
                  setSurprises((prev) => prev.map((s, j) => (j === i ? text : s)));
                  touch();
                }}
                placeholder="A promise, an inside joke, a little plan…"
                className={`${fieldClass} resize-y`}
              />
            </div>
          ))}
        </div>
      </Section>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm">
        <button
          type="button"
          onClick={copyEditLink}
          className="inline-flex items-center gap-2 text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
        >
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Copied — keep it private" : "Copy my private edit link"}
        </button>
        <Link to="/" className="text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
          Back to the start
        </Link>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="glass-card w-full max-w-xl rounded-3xl p-3">
          <p role="status" className="mb-2 min-h-5 text-center text-xs text-muted-foreground">
            {saveState === "saved"
              ? "Saved. Your gift is up to date."
              : saveState === "failed"
                ? "Not saved. Check that your letter isn't empty, then try again."
                : dirty
                  ? "You have changes that aren't saved yet."
                  : ""}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPreview(true)}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-primary/60 px-4 py-3.5 text-xs font-medium uppercase tracking-[0.2em] text-primary transition hover:bg-primary/10"
            >
              <Eye className="size-4" aria-hidden="true" />
              Preview
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={mutation.isPending || uploading}
              className="btn-gold inline-flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-xs font-medium uppercase tracking-[0.2em]"
            >
              {mutation.isPending ? "Saving…" : "Save gift"}
            </button>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="glass-card mt-8 rounded-2xl p-6 sm:p-8">
      <h2 className="font-display text-3xl font-medium">{title}</h2>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">{hint}</p>
      {children}
    </section>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/15 hover:text-destructive"
    >
      <Trash2 className="size-4" aria-hidden="true" />
    </button>
  );
}

function AddButton({
  children,
  onClick,
  disabled,
  icon,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2 rounded-full border border-primary/60 px-5 py-3 text-xs font-medium uppercase tracking-[0.2em] text-primary transition hover:bg-primary/10 disabled:opacity-50"
    >
      {icon ?? <Plus className="size-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

function NoteList({
  name,
  items,
  max,
  maxLength,
  rows,
  placeholder,
  addLabel,
  onChange,
}: {
  name: string;
  items: string[];
  max: number;
  maxLength: number;
  rows: number;
  placeholder: string;
  addLabel: string;
  onChange: (next: string[]) => void;
}) {
  return (
    <>
      {items.length > 0 ? (
        <ul className="mb-4 space-y-3">
          {items.map((value, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <textarea
                aria-label={`${name} ${i + 1}`}
                rows={rows}
                maxLength={maxLength}
                value={value}
                onChange={(e) => onChange(items.map((s, j) => (j === i ? e.target.value : s)))}
                placeholder={placeholder}
                className={`${fieldClass} resize-y`}
              />
              <RemoveButton label={`Remove ${name.toLowerCase()} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))} />
            </li>
          ))}
        </ul>
      ) : null}
      <AddButton disabled={items.length >= max} onClick={() => onChange([...items, ""])}>
        {addLabel}
      </AddButton>
    </>
  );
}
