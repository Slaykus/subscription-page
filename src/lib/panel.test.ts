import { describe, expect, it, vi } from "vitest";

import { loadExtras, pick, readSubscription } from "./panel";

const encode = (value: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))));

describe("readSubscription", () => {
  it("decodes the server's base64 JSON, non-ASCII included", () => {
    const sub = readSubscription(
      encode({ response: { isFound: true, user: { username: "иван", userStatus: "ACTIVE" }, subscriptionUrl: "https://s.example/x" } }),
    );
    expect(sub).toMatchObject({ username: "иван", userStatus: "ACTIVE", subscriptionUrl: "https://s.example/x" });
  });

  it("is null for a link that points at no user", () => {
    expect(readSubscription(encode({ response: { isFound: false } }))).toBeNull();
  });
});

describe("pick", () => {
  it("takes the language, then English, then any", () => {
    expect(pick({ en: "Get", ru: "Скачать" }, "ru")).toBe("Скачать");
    expect(pick({ en: "Get", fa: "x" }, "ru")).toBe("Get");
    expect(pick({ fa: "x" }, "ru")).toBe("x");
  });
});

describe("loadExtras", () => {
  const serve = (body: unknown) => vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body))));

  it("trims the cabinet's address and takes a renew link only when set", async () => {
    serve({ cabinetUrl: "https://cabinet.example/" });
    expect(await loadExtras()).toMatchObject({ cabinetUrl: "https://cabinet.example", renewUrl: undefined });
    serve({ cabinetUrl: "https://cabinet.example", renewUrl: "https://pay.example" });
    expect((await loadExtras()).renewUrl).toBe("https://pay.example");
    serve({ cabinetUrl: "https://cabinet.example/", renewUrl: "https://cabinet.example/purchase" });
    expect((await loadExtras()).renewUrl).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it("leaves out a broken link", async () => {
    serve({ botUrl: "tg:nope", renewUrl: "javascript:alert(1)", cabinetUrl: "nope" });
    expect(await loadExtras()).toMatchObject({ botUrl: undefined, renewUrl: undefined, cabinetUrl: undefined });
    vi.unstubAllGlobals();
  });
});
