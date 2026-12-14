import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  createPhotoUpload,
  fetchCapsule,
  fetchCapsuleForEdit,
  insertCapsule,
  saveCapsuleContent,
} from "./capsules.server";
import { giftSchema } from "./gift";

const createSchema = z.object({
  recipientName: z.string().trim().min(1).max(60),
  senderName: z.string().trim().max(60),
  message: z.string().trim().min(1).max(5000),
  unlockAt: z.iso.datetime(),
});

const editorSchema = z.object({
  slug: z.string().regex(/^[a-f0-9]{20}$/),
  editKey: z.string().regex(/^[a-f0-9]{32}$/),
});

export const createCapsule = createServerFn({ method: "POST" })
  .inputValidator((d) => createSchema.parse(d))
  .handler(async ({ data }) => {
    if (new Date(data.unlockAt).getTime() <= Date.now()) {
      return { ok: false as const, error: "Please choose an unlock time in the future." };
    }
    const { slug, editKey } = await insertCapsule(data);
    return { ok: true as const, slug, editKey };
  });

export const getCapsule = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => fetchCapsule(data.slug));

// The three functions below are open to anyone, so each one checks the capsule's private edit key.
export const getCapsuleEditor = createServerFn({ method: "POST" })
  .inputValidator((d) => editorSchema.parse(d))
  .handler(async ({ data }) => fetchCapsuleForEdit(data.slug, data.editKey));

export const saveCapsule = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    editorSchema.extend({ message: z.string().trim().min(1).max(5000), gift: giftSchema }).parse(d),
  )
  .handler(async ({ data }) => ({
    ok: await saveCapsuleContent(data.slug, data.editKey, data.message, data.gift),
  }));

export const requestPhotoUpload = createServerFn({ method: "POST" })
  .inputValidator((d) => editorSchema.parse(d))
  .handler(async ({ data }) => createPhotoUpload(data.slug, data.editKey));
