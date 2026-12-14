import { describe, expect, it } from "vitest";

import { cleanGift, EMPTY_GIFT, parseGift, sceneList } from "@/lib/gift";

const SLUG = "0123456789abcdef0123";
const OTHER = "ffffffffffffffffffff";
const ID = "11111111-2222-3333-4444-555555555555";

describe("gift contents", () => {
  it("skips every room the sender left empty", () => {
    expect(sceneList(null)).toEqual(["entrance", "gift", "sky"]);
    expect(sceneList(EMPTY_GIFT)).toEqual(["entrance", "gift", "sky"]);
    expect(sceneList({ ...EMPTY_GIFT, stars: ["You shine"] })).toEqual(["entrance", "gift", "stars", "sky"]);
  });

  it("keeps only photos that belong to the capsule and drops blank notes", () => {
    const cleaned = cleanGift(
      {
        ...EMPTY_GIFT,
        photos: [
          { path: `${SLUG}/${ID}.jpg`, caption: "ours" },
          { path: `${OTHER}/${ID}.jpg`, caption: "not ours" },
        ],
        envelopes: ["", "hello"],
      },
      SLUG,
    );
    expect(cleaned.photos.map((p) => p.caption)).toEqual(["ours"]);
    expect(cleaned.envelopes).toEqual(["hello"]);
  });

  it("treats a malformed stored gift as no gift", () => {
    expect(parseGift({ welcome: "hi" })).toBeNull();
    expect(parseGift({ ...EMPTY_GIFT, stars: Array.from({ length: 10 }, () => "x") })).toBeNull();
  });
});
