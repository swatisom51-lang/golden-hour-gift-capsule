import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { fetchCapsule, insertCapsule } from "./capsules.server";

const createSchema = z.object({
  recipientName: z.string().trim().min(1).max(60),
  senderName: z.string().trim().max(60),
  message: z.string().trim().min(1).max(5000),
  unlockAt: z.iso.datetime(),
});

export const createCapsule = createServerFn({ method: "POST" })
  .inputValidator((d) => createSchema.parse(d))
  .handler(async ({ data }) => {
    if (new Date(data.unlockAt).getTime() <= Date.now()) {
      return { ok: false as const, error: "Please choose an unlock time in the future." };
    }
    const slug = await insertCapsule(data);
    return { ok: true as const, slug };
  });

export const getCapsule = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => fetchCapsule(data.slug));
