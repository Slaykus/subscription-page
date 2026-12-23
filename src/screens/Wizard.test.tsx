import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LangContext, pluralTranslator, translator } from "../lib/i18n";
import type { AppConfig, PanelApp, PanelBlock, PanelButton, Subscription } from "../lib/panel";
import { Wizard } from "./Wizard";

const button = (type: PanelButton["type"], text: string, link = "https://x.example"): PanelButton => ({ type, link, text: { ru: text } });
const block = (title: string, ...buttons: PanelButton[]): PanelBlock => ({ title: { ru: title }, description: { ru: `Текст: ${title}` }, buttons });
const store = button("external", "Скачать", "https://store.example/a");
const open = button("subscriptionLink", "Добавить", "app://add/{{SUBSCRIPTION_LINK}}");

const LONG: PanelApp = {
  name: "Long",
  featured: true,
  blocks: [block("Установите", store), block("Разрешите запуск"), block("Добавьте", open), block("Включите TUN"), block("Подключитесь")],
};
const SHORT: PanelApp = { name: "Short", blocks: [block("Поставьте Short", store), block("Добавьте в Short", open)] };
const SUB = { userStatus: "ACTIVE", subscriptionUrl: "https://sub.example/abc" } as Subscription;

let root: Root;
let host: HTMLDivElement;
const onExit = vi.fn();
const writeText = vi.fn().mockResolvedValue(undefined);

function show(apps: PanelApp[], here = true) {
  const config: AppConfig = { locales: ["ru"], brandingSettings: { title: "" }, svgLibrary: {}, platforms: { linux: { displayName: { ru: "Linux" }, apps } } };
  act(() =>
    root.render(
      <LangContext.Provider value={{ lang: "ru", t: translator("ru"), tn: pluralTranslator("ru") }}>
        <Wizard config={config} links={{ canBuy: true }} sub={SUB} platform="linux" here={here} onExit={onExit} onLang={() => undefined} />
      </LangContext.Provider>,
    ),
  );
}
const heading = () => host.querySelector("h1")?.textContent;
// by its whole text, a part of it (a step's title beside its number) or its label
const labelled = (text: string) =>
  [...host.querySelectorAll<HTMLElement>("button, a")].filter(
    (el) => [el, ...el.querySelectorAll("*")].some((part) => part.textContent === text) || el.getAttribute("aria-label") === text,
  );
const press = (text: string) => act(() => labelled(text)[0].click());
const hrefs = () => [...host.querySelectorAll("a")].map((a) => a.getAttribute("href"));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // a promise, as new Chrome answers: an effect must not hand it to React as its clean-up
  vi.stubGlobal("scrollTo", vi.fn().mockResolvedValue(undefined));
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  localStorage.clear();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("Wizard", () => {
  it("walks every step of the guide", () => {
    show([LONG]);
    const seen = [heading()];
    for (let n = 1; n < 5; n++) {
      expect(host.textContent).toContain(`Шаг ${n} из 5`);
      press("Дальше");
      seen.push(heading());
    }
    expect(seen).toEqual(["Установите", "Разрешите запуск", "Добавьте", "Включите TUN", "Подключитесь"]);
    expect(labelled("Дальше")).toHaveLength(0);
    press("Готово");
    expect(onExit).toHaveBeenCalledOnce();
  });

  it("shows the text of an added step", () => {
    show([LONG]);
    press("Дальше");
    expect(host.textContent).toContain("Текст: Разрешите запуск");
  });

  it("starts over when the app changes", () => {
    show([LONG, SHORT]);
    press("Дальше");
    press("Включите TUN");
    expect(heading()).toBe("Включите TUN");
    press("Сменить");
    press("Short");
    expect(heading()).toBe("Поставьте Short");
    expect(host.textContent).toContain("Шаг 1 из 3");
    expect(localStorage.getItem("subpage_app_linux")).toBe("Short");
  });

  // the phone's line under the progress and the computer's row
  it("names the app and changes it from any step", () => {
    show([LONG, SHORT]);
    expect(labelled("Сменить")).toHaveLength(2);
    press("Дальше");
    expect(labelled("Сменить")).toHaveLength(2);
  });

  it("keeps what is under the step in place from step to step", () => {
    show([LONG]);
    const whole = labelled("Вся инструкция")[0];
    press("Дальше");
    expect(labelled("Вся инструкция")[0]).toBe(whole);
  });

  it("offers no app choice for a single app", () => {
    show([LONG]);
    expect(labelled("Сменить")).toHaveLength(0);
  });

  it("lists apps plainly when none is recommended", () => {
    localStorage.setItem("subpage_app_linux", "gone");
    show([{ ...LONG, featured: false }, SHORT]);
    expect(heading()).toBe("Установите");
    press("Сменить");
    expect(heading()).toBe("Выберите приложение");
    expect(host.textContent).not.toMatch(/[Рр]екоменд|Другие приложения/);
  });

  it("puts the recommended app first and names it so", () => {
    show([SHORT, LONG]);
    press("Сменить");
    const text = host.textContent!;
    expect(text).toContain("Берите рекомендуемое");
    expect(text.lastIndexOf("Long")).toBeLessThan(text.lastIndexOf("Short"));
  });

  it("offers every one of six downloads", () => {
    const files = [1, 2, 3, 4, 5, 6].map((n) => button("external", `Файл ${n}`, `https://store.example/${n}`));
    show([{ name: "Many", blocks: [block("Установите", ...files), block("Добавьте", open)] }]);
    expect(hrefs()).toEqual(files.map((f) => f.link));
  });

  it("copies when the app link can't be built", () => {
    show([{ name: "Odd", blocks: [block("Добавьте", button("subscriptionLink", "Добавить", "app://{{UNKNOWN}}"))] }]);
    expect(host.querySelectorAll("a")).toHaveLength(0);
    press("Скопировать ссылку");
    expect(writeText).toHaveBeenCalledWith(SUB.subscriptionUrl);
  });

  it("gives another device the code and the links to carry over", () => {
    show([LONG], false);
    expect(host.querySelectorAll("a")).toHaveLength(0);
    press("Скачать");
    expect(writeText).toHaveBeenCalledWith("https://store.example/a");
    press("Дальше");
    press("Дальше");
    expect(hrefs().filter((h) => h?.startsWith("app:"))).toEqual([]);
    expect(host.textContent).toContain("Отсканируйте код в Long");
    expect(labelled("Скопировать ссылку")).toHaveLength(1);
  });

  it("returns from the whole guide to the same step", () => {
    show([LONG]);
    press("Дальше");
    press("Вся инструкция");
    expect(host.textContent).toContain("Текст: Подключитесь");
    press("←");
    expect(heading()).toBe("Разрешите запуск");
    press("←");
    expect(heading()).toBe("Установите");
    press("←");
    expect(onExit).toHaveBeenCalledOnce();
  });

  it("opens no app here from another device's whole guide", () => {
    show([LONG], false);
    press("Вся инструкция");
    expect(host.querySelector('a[href^="app:"]')).toBeNull();
    expect(labelled("Скопировать ссылку").length).toBeGreaterThan(0);
  });

  it("copies a store link of the adding step for another device, in the whole guide too", () => {
    show([{ ...LONG, blocks: [block("Установите и добавьте", store, open), block("Подключитесь")] }], false);
    expect(hrefs()).toEqual([]);
    expect(host.textContent).toMatch(/установите Long[^]*Отсканируйте код в Long/);
    press("Скачать");
    expect(writeText).toHaveBeenLastCalledWith("https://store.example/a");
    press("Вся инструкция");
    expect(hrefs()).toEqual([]);
    writeText.mockClear();
    press("Скачать");
    expect(writeText).toHaveBeenLastCalledWith("https://store.example/a");
  });

  it("ends with turning the VPN on when the guide stops at the adding", () => {
    show([{ name: "One", blocks: [block("Добавьте", open)] }]);
    expect(labelled("Готово")).toHaveLength(0);
    press("Дальше");
    expect(heading()).toBe("Включите VPN");
    expect(host.textContent).toContain("в приложении One");
    press("Готово");
    expect(onExit).toHaveBeenCalledOnce();
  });

  // the panel requires a description: a step saved without one carries its title there
  it("shows a step's title once when its description repeats it", () => {
    const bare: PanelBlock = { ...block("Включите режим"), description: { ru: "Включите режим" } };
    show([{ ...LONG, blocks: [bare, block("Добавьте", open), block("Подключитесь")] }]);
    // the step itself and the list beside it
    const times = () => host.textContent!.split("Включите режим").length - 1;
    expect(times()).toBe(2);
    press("Вся инструкция");
    expect(times()).toBe(2);
  });
});
