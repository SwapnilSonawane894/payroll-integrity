import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

describe("globals.css theme", () => {
  it("defines colours only as variables inside :root", () => {
    const outsideRoot = css.replace(/:root\s*\{[^}]*\}/, "");
    expect(outsideRoot).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(outsideRoot).not.toMatch(/rgba?\(/);
  });

  it("does not import Tailwind", () => {
    expect(css).not.toMatch(/@import\s+["']tailwindcss["']/);
  });
});
