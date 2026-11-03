import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { server } from "./server";

beforeAll(() => {
  server.listen();
});

beforeEach(() => {
  const interceptedFetch = globalThis.fetch.bind(globalThis);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const request = typeof input === "string" && input.startsWith("/")
      ? new URL(input, window.location.origin)
      : input;
    return interceptedFetch(request, init);
  });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.unstubAllGlobals();
});

afterAll(() => {
  server.close();
});
