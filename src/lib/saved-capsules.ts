/** Capsules sealed on this device, kept in the browser so the sender can find and edit them again. */
export type SavedCapsule = { slug: string; recipientName: string; unlockAt: string; editKey?: string };

const STORAGE_KEY = "ghc:capsules";

export function readSaved(): SavedCapsule[] {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (x): x is SavedCapsule =>
        typeof x === "object" &&
        x !== null &&
        typeof (x as SavedCapsule).slug === "string" &&
        typeof (x as SavedCapsule).recipientName === "string" &&
        typeof (x as SavedCapsule).unlockAt === "string",
    );
  } catch {
    return [];
  }
}

/** Adds or refreshes one capsule at the top of the list and returns the new list. */
export function rememberCapsule(entry: SavedCapsule): SavedCapsule[] {
  const next = [entry, ...readSaved().filter((c) => c.slug !== entry.slug)].slice(0, 20);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: the capsule itself is still saved online
  }
  return next;
}
