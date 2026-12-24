import { readFileSync } from "node:fs";

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { App } from "./App";
import type { AppConfig } from "./lib/panel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const html = document.documentElement;
const never = new Promise<never>(() => {});
const config = (locales: string[]): AppConfig => ({ locales, brandingSettings: { title: "" }, svgLibrary: {}, platforms: {} });
let root: Root;

beforeEach(() => {
  html.removeAttribute("lang");
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["ru-RU"]);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
});

const show = (loaded: Promise<AppConfig>) =>
  act(async () => root.render(<App boot={{ sub: null, config: loaded, extras: never }} />));

// a browser reads the language once, at load: a wrong one there makes it offer a translation
it("names no language until the config tells which one the page is in", async () => {
  expect(readFileSync("index.html", "utf8")).not.toMatch(/<html[^>]*\slang=/);
  await show(never);
  expect(html.hasAttribute("lang")).toBe(false);
});

it("names the language shown once the config is there", async () => {
  await show(Promise.resolve(config(["en", "ru"])));
  expect(html.lang).toBe("ru");
});

it("falls back to the visitor's language when the config fails", async () => {
  await show(Promise.reject(new Error("offline")));
  expect(html.lang).toBe("ru");
});
