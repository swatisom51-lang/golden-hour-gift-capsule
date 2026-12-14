import { z } from "zod";

export const GIFT_LIMITS = {
  welcome: 240,
  photos: 8,
  caption: 120,
  envelopes: 6,
  envelope: 400,
  stars: 9,
  star: 160,
  surprises: 4,
  surprise: 240,
} as const;

const text = (max: number) => z.string().trim().max(max);

export const giftSchema = z.object({
  welcome: text(GIFT_LIMITS.welcome),
  photos: z
    .array(
      z.object({
        path: z.string().regex(/^[a-f0-9]{20}\/[a-f0-9-]{36}\.jpg$/),
        caption: text(GIFT_LIMITS.caption),
      }),
    )
    .max(GIFT_LIMITS.photos),
  envelopes: z.array(text(GIFT_LIMITS.envelope)).max(GIFT_LIMITS.envelopes),
  stars: z.array(text(GIFT_LIMITS.star)).max(GIFT_LIMITS.stars),
  surprises: z.array(text(GIFT_LIMITS.surprise)).max(GIFT_LIMITS.surprises),
});

export type Gift = z.infer<typeof giftSchema>;
export type GiftPhotoView = { path: string; caption: string; url: string };
export type GiftView = Omit<Gift, "photos"> & { photos: GiftPhotoView[] };

export const EMPTY_GIFT: Gift = { welcome: "", photos: [], envelopes: [], stars: [], surprises: [] };

/** Reads a stored gift; anything malformed counts as no gift. */
export function parseGift(raw: unknown): Gift | null {
  const result = giftSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Drops blank entries and any photo that does not belong to this capsule. */
export function cleanGift(gift: Gift, slug: string): Gift {
  const filled = (items: string[]) => items.filter((s) => s.length > 0);
  return {
    welcome: gift.welcome,
    photos: gift.photos.filter((p) => p.path.startsWith(`${slug}/`)),
    envelopes: filled(gift.envelopes),
    stars: filled(gift.stars),
    surprises: filled(gift.surprises),
  };
}

export type SceneId = "entrance" | "gift" | "memories" | "envelopes" | "stars" | "surprises" | "sky";

/** The rooms of the journey, in order. A room the sender left empty is skipped, never filled in. */
export function sceneList(gift: Pick<Gift, "envelopes" | "stars" | "surprises"> & { photos: unknown[] } | null): SceneId[] {
  const scenes: SceneId[] = ["entrance", "gift"];
  if (gift) {
    if (gift.photos.length > 0) scenes.push("memories");
    if (gift.envelopes.length > 0) scenes.push("envelopes");
    if (gift.stars.length > 0) scenes.push("stars");
    if (gift.surprises.length > 0) scenes.push("surprises");
  }
  scenes.push("sky");
  return scenes;
}
