import { createClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";

import { cleanGift, parseGift, type Gift, type GiftView } from "./gift";

const PHOTO_BUCKET = "capsule-photos";
const PHOTO_URL_SECONDS = 60 * 60 * 24;

export type CapsuleView = {
  recipientName: string;
  senderName: string;
  unlockAt: string;
  serverNow: string;
  unlocked: boolean;
  /** null until the database says the unlock time has passed. */
  message: string | null;
  /** null until unlocked, or when the sender added nothing. */
  gift: GiftView | null;
};

export type CapsuleEditorView = {
  recipientName: string;
  senderName: string;
  unlockAt: string;
  message: string;
  gift: GiftView | null;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

/** Photos live in a private bucket; the page gets short-lived links only once the gift may be shown. */
async function withPhotoUrls(gift: Gift): Promise<GiftView> {
  if (gift.photos.length === 0) return { ...gift, photos: [] };
  const { data, error } = await supabaseAdmin.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(
      gift.photos.map((p) => p.path),
      PHOTO_URL_SECONDS,
    );
  if (error || !data) {
    console.error("signing capsule photos failed", error);
    return { ...gift, photos: [] };
  }
  const serverBase = process.env["SUPABASE_URL"] ?? "";
  const browserBase = process.env["VITE_SUPABASE_URL"] ?? serverBase;
  const photos = gift.photos.flatMap((p, i) => {
    const signed = data[i]?.signedUrl;
    if (!signed) return [];
    const url = serverBase && signed.startsWith(serverBase) ? browserBase + signed.slice(serverBase.length) : signed;
    return [{ ...p, url }];
  });
  return { ...gift, photos };
}

async function toGiftView(raw: unknown, slug: string): Promise<GiftView | null> {
  const gift = parseGift(raw);
  return gift ? withPhotoUrls(cleanGift(gift, slug)) : null;
}

export async function insertCapsule(input: {
  recipientName: string;
  senderName: string;
  message: string;
  unlockAt: string;
}): Promise<{ slug: string; editKey: string }> {
  const { data, error } = await publicClient().rpc("create_capsule_with_key", {
    p_recipient: input.recipientName,
    p_sender: input.senderName,
    p_message: input.message,
    p_unlock_at: input.unlockAt,
  });
  const row = data?.[0];
  if (error || !row) {
    console.error("create_capsule_with_key failed", error);
    throw new Error("Could not save the capsule");
  }
  return { slug: row.capsule_slug, editKey: row.capsule_key };
}

export async function fetchCapsule(slug: string): Promise<CapsuleView | null> {
  const client = publicClient();
  const { data, error } = await client.rpc("get_capsule", { p_slug: slug });
  if (error) {
    console.error("get_capsule failed", error);
    throw new Error("Could not load the capsule");
  }
  const row = data?.[0];
  if (!row) return null;

  let gift: GiftView | null = null;
  if (row.unlocked) {
    // The database returns the gift only after the unlock time, like the message.
    const res = await client.rpc("get_capsule_gift", { p_slug: slug });
    if (res.error) console.error("get_capsule_gift failed", res.error);
    else gift = await toGiftView(res.data, slug);
  }

  return {
    recipientName: row.recipient_name,
    senderName: row.sender_name,
    unlockAt: new Date(row.unlock_at).toISOString(),
    serverNow: new Date(row.server_now).toISOString(),
    unlocked: row.unlocked,
    message: row.unlocked ? (row.message ?? null) : null,
    gift,
  };
}

/** Returns null unless the edit key matches the capsule. */
async function fetchEditRow(slug: string, editKey: string) {
  const { data, error } = await publicClient().rpc("get_capsule_for_edit", { p_slug: slug, p_key: editKey });
  if (error) {
    console.error("get_capsule_for_edit failed", error);
    throw new Error("Could not load the capsule");
  }
  return data?.[0] ?? null;
}

export async function fetchCapsuleForEdit(slug: string, editKey: string): Promise<CapsuleEditorView | null> {
  const row = await fetchEditRow(slug, editKey);
  if (!row) return null;
  return {
    recipientName: row.recipient_name,
    senderName: row.sender_name,
    unlockAt: new Date(row.unlock_at).toISOString(),
    message: row.message,
    gift: await toGiftView(row.gift, slug),
  };
}

export async function saveCapsuleContent(
  slug: string,
  editKey: string,
  message: string,
  gift: Gift,
): Promise<boolean> {
  const before = await fetchEditRow(slug, editKey);
  if (!before) return false;
  const next = cleanGift(gift, slug);
  const { data, error } = await publicClient().rpc("save_capsule_content", {
    p_slug: slug,
    p_key: editKey,
    p_message: message,
    p_gift: next as unknown as Json,
  });
  if (error) {
    console.error("save_capsule_content failed", error);
    throw new Error("Could not save the capsule");
  }
  if (!data) return false;

  const kept = new Set(next.photos.map((p) => p.path));
  const removed = (parseGift(before.gift)?.photos ?? [])
    .map((p) => p.path)
    .filter((path) => path.startsWith(`${slug}/`) && !kept.has(path));
  if (removed.length > 0) {
    const res = await supabaseAdmin.storage.from(PHOTO_BUCKET).remove(removed);
    if (res.error) console.error("removing capsule photos failed", res.error);
  }
  return true;
}

/** A one-time upload slot for one photo, given only to the holder of the edit key. */
export async function createPhotoUpload(
  slug: string,
  editKey: string,
): Promise<{ path: string; token: string } | null> {
  const row = await fetchEditRow(slug, editKey);
  if (!row) return null;
  const path = `${slug}/${crypto.randomUUID()}.jpg`;
  const { data, error } = await supabaseAdmin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("createSignedUploadUrl failed", error);
    throw new Error("Could not prepare the photo upload");
  }
  return { path, token: data.token };
}
