import { describe, expect, it } from "vitest";
import { nextTrapIndex } from "@/lib/focusTrap";

describe("nextTrapIndex", () => {
  it("wraps Tab from the last control to the first", () => {
    expect(nextTrapIndex(3, 2, false)).toBe(0);
  });
  it("wraps Shift+Tab from the first control to the last", () => {
    expect(nextTrapIndex(3, 0, true)).toBe(2);
  });
  it("leaves moves inside the dialog to the browser", () => {
    expect(nextTrapIndex(3, 1, false)).toBeNull();
    expect(nextTrapIndex(3, 1, true)).toBeNull();
  });
  it("pulls focus back in when it is outside the dialog", () => {
    expect(nextTrapIndex(3, -1, false)).toBe(0);
    expect(nextTrapIndex(3, -1, true)).toBe(2);
  });
  it("does nothing without focusable controls", () => {
    expect(nextTrapIndex(0, -1, false)).toBeNull();
  });
});
