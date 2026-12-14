import { describe, expect, it } from "vitest";

import { splitRemaining } from "@/lib/countdown";

describe("splitRemaining", () => {
  it("shows days, hours, minutes and seconds remaining", () => {
    const ms = ((1 * 24 + 2) * 3600 + 3 * 60 + 4) * 1000;
    expect(splitRemaining(ms)).toEqual({ days: 1, hours: 2, minutes: 3, seconds: 4 });
  });

  it("stays at zero once the unlock time has passed", () => {
    expect(splitRemaining(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});
