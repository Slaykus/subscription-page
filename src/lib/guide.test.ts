import { describe, expect, it } from "vitest";

import { appBuilding, chooseApp, deepLink, detectPlatform, formatBytes, guideSteps } from "./guide";
import type { PanelBlock, PanelButton } from "./panel";

const button = (type: PanelButton["type"], link = "https://x.example"): PanelButton => ({ type, link, text: { en: link } });
const block = (...buttons: PanelButton[]): PanelBlock => ({ title: { en: "t" }, description: { en: "d" }, buttons });

describe("guideSteps", () => {
  const own = block(button("copyButton", "{{SUBSCRIPTION_LINK}}"));
  const get = block(button("external"));
  const add = block(button("subscriptionLink", "app://{{SUBSCRIPTION_LINK}}"));
  const text = block();
  const kinds = (blocks: PanelBlock[]) => guideSteps(blocks, own).map((s) => s.kind);

  it("keeps every block as its own step, in order", () => {
    const blocks = [get, text, add, text, text];
    expect(guideSteps(blocks, own).map((s) => s.block)).toEqual(blocks);
    expect(kinds(blocks)).toEqual(["install", "text", "add", "text", "text"]);
  });

  it("does not take a link after the adding for an install", () => {
    expect(kinds([get, add, get])).toEqual(["install", "add", "text"]);
  });

  it("adds where a block has both a store and an app link", () => {
    const both = block(button("external"), button("subscriptionLink", "app://{{SUBSCRIPTION_LINK}}"));
    expect(kinds([both])).toEqual(["add"]);
    expect(guideSteps([both], own)[0]).toMatchObject({ external: [both.buttons[0]], deepLinks: [both.buttons[1]] });
  });

  it("inserts the adding after the install when no block adds", () => {
    expect(kinds([text, get, get, text])).toEqual(["text", "install", "add", "text", "text"]);
    expect(guideSteps([get], own)[1].block).toBe(own);
  });

  it("adds at the end when there is nothing to install", () => {
    expect(kinds([text])).toEqual(["text", "add"]);
    expect(kinds([])).toEqual(["add"]);
  });
});

describe("deepLink", () => {
  it("builds the app link from the template", () => {
    expect(deepLink("happ://add/{{SUBSCRIPTION_LINK}}", "https://sub.example/abc")).toBe("happ://add/https://sub.example/abc");
  });
});

describe("chooseApp", () => {
  const apps = [{ name: "A", blocks: [] }, { name: "B", featured: true, blocks: [] }];
  it("prefers the remembered app, then the featured one", () => {
    expect(chooseApp(apps, "A")?.name).toBe("A");
    expect(chooseApp(apps, "gone")?.name).toBe("B");
  });
});

describe("detectPlatform", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "ios"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8)", "android"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "windows"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", "macos"],
  ])("%s → %s", (ua, platform) => expect(detectPlatform(ua)).toBe(platform));

  it("tells an iPad from a Mac by touch", () => expect(detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", 5)).toBe("ios"));
});

describe("formatBytes", () => {
  it("scales to the largest unit", () => {
    expect(formatBytes(0, "en")).toBe("0 B");
    expect(formatBytes(0, "ru")).toBe("0 Б");
    expect(formatBytes(13_314_398_618, "en")).toBe("12.4 GB");
  });
});

describe("appBuilding", () => {
  const happ = { name: "Happ", blocks: [block(button("external"), button("subscriptionLink", "happ://add/{{SUBSCRIPTION_LINK}}"))] };
  const config = { locales: ["en"], brandingSettings: { title: "" }, svgLibrary: {}, platforms: { android: { displayName: { en: "Android" }, apps: [happ] } } };

  it("finds the app only for a link its button builds from this subscription", () => {
    expect(appBuilding(config, "https://sub.example/abc", "happ://add/https://sub.example/abc")).toBe(happ);
    expect(appBuilding(config, "https://sub.example/abc", "happ://add/https://evil.example/x")).toBeUndefined();
    expect(appBuilding(config, "https://sub.example/abc", "https://x.example")).toBeUndefined();
  });
});
