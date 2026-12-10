// @vitest-environment happy-dom
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SwRegister } from "@/components/SwRegister";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("SwRegister", () => {
  it("le pasa al service worker los archivos que la página ya cargó, para guardarlos en la primera visita", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const postMessage = vi.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: vi.fn(async () => ({})), ready: Promise.resolve({ active: { postMessage } }), addEventListener: vi.fn(), removeEventListener: vi.fn() },
    });
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { name: "http://localhost:3000/_next/static/chunks/app-page.js" },
      { name: "http://localhost:3000/img/g-pizzas.jpg" },
    ] as PerformanceEntryList);
    render(<SwRegister />);
    await waitFor(() => expect(postMessage).toHaveBeenCalled());
    const msg = postMessage.mock.calls[0][0];
    expect(msg.type).toBe("warm");
    expect(msg.urls).toEqual(expect.arrayContaining(["http://localhost:3000/_next/static/chunks/app-page.js", "http://localhost:3000/img/g-pizzas.jpg"]));
  });

  it("al tomar control vuelve a pasar la lista, para incluir lo que se cargó tarde (chunks diferidos)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const postMessage = vi.fn();
    const target = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        register: vi.fn(async () => ({})),
        ready: Promise.resolve({ active: { postMessage } }),
        controller: null,
        addEventListener: target.addEventListener.bind(target),
        removeEventListener: target.removeEventListener.bind(target),
      },
    });
    const entries = vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ name: "http://localhost:3000/_next/static/chunks/a.js" }] as PerformanceEntryList);
    render(<SwRegister />);
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    entries.mockReturnValue([{ name: "http://localhost:3000/_next/static/chunks/a.js" }, { name: "http://localhost:3000/_next/static/chunks/tarde.js" }] as PerformanceEntryList);
    target.dispatchEvent(new Event("controllerchange"));
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2));
    expect(postMessage.mock.calls[1][0].urls).toContain("http://localhost:3000/_next/static/chunks/tarde.js");
  });

  it("si ya existía un service worker previo, recarga la página al activarse una versión nueva", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    const target = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        register: vi.fn(async () => ({ update: vi.fn(async () => {}) })),
        ready: Promise.resolve({ active: { postMessage: vi.fn() } }),
        controller: { scriptURL: "/sw.js" },
        addEventListener: target.addEventListener.bind(target),
        removeEventListener: target.removeEventListener.bind(target),
      },
    });
    render(<SwRegister />);
    target.dispatchEvent(new Event("controllerchange"));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
