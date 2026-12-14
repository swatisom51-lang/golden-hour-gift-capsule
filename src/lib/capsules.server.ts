import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type CapsuleView = {
  recipientName: string;
  senderName: string;
  unlockAt: string;
  serverNow: string;
  unlocked: boolean;
  /** null until the database says the unlock time has passed. */
  message: string | null;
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

export async function insertCapsule(input: {
  recipientName: string;
  senderName: string;
  message: string;
  unlockAt: string;
}): Promise<string> {
  const { data, error } = await publicClient().rpc("create_capsule", {
    p_recipient: input.recipientName,
    p_sender: input.senderName,
    p_message: input.message,
    p_unlock_at: input.unlockAt,
  });
  if (error || !data) {
    console.error("create_capsule failed", error);
    throw new Error("Could not save the capsule");
  }
  return data;
}

export async function fetchCapsule(slug: string): Promise<CapsuleView | null> {
  const { data, error } = await publicClient().rpc("get_capsule", { p_slug: slug });
  if (error) {
    console.error("get_capsule failed", error);
    throw new Error("Could not load the capsule");
  }
  const row = data?.[0];
  if (!row) return null;
  return {
    recipientName: row.recipient_name,
    senderName: row.sender_name,
    unlockAt: new Date(row.unlock_at).toISOString(),
    serverNow: new Date(row.server_now).toISOString(),
    unlocked: row.unlocked,
    message: row.unlocked ? (row.message ?? null) : null,
  };
}
