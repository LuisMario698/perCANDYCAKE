// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApp } from "@/components/admin/AdminApp";
import { QueueTab } from "@/components/admin/QueueTab";

type Handler = (url: string, init: RequestInit) => Promise<Response> | Response;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
let calls: { url: string; method: string }[] = [];

function mockFetch(handler: Handler) {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, method: init.method ?? "GET" });
      return handler(url, init);
    }),
  );
}

beforeEach(() => {
  vi.stubGlobal("open", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const queue = { open: true, minutes_per_party: 6, entries: [] };

describe("panel: agregar a la fila", () => {
  it("un doble toque en Agregar crea un solo lugar", async () => {
    let release!: (r: Response) => void;
    mockFetch((url, init) => {
      if (init.method === "POST") return new Promise<Response>((r) => (release = r));
      return json(queue);
    });
    render(<QueueTab guard={(p) => p} offline={false} />);
    fireEvent.click(await screen.findByRole("button", { name: "Agregar a la fila" }));
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Familia López" } });
    const submit = screen.getByRole("button", { name: "Agregar" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await act(async () => release(json({ id: 1, code: "A-001" }, 201)));
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });
});

describe("panel: abierto sin red", () => {
  it("al volver la red, el inicio de sesión se habilita sin recargar", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let online = false;
    mockFetch((url) => {
      if (!online) return Promise.reject(new TypeError("Failed to fetch"));
      if (url.endsWith("/api/admin/me")) return json({ error: "unauthorized" }, 401);
      return json({});
    });
    render(<AdminApp />);
    await screen.findByRole("button", { name: "Entrar" });
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "admin@candy.com" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "x" } });
    expect(screen.getByRole("button", { name: "Entrar" })).toHaveProperty("disabled", true);
    online = true;
    await act(async () => {
      vi.advanceTimersByTime(5500);
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toHaveProperty("disabled", false));
  });

  it("si la sesión seguía viva, entra directo al panel cuando vuelve la red", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let online = false;
    mockFetch((url) => {
      if (!online) return Promise.reject(new TypeError("Failed to fetch"));
      if (url.endsWith("/api/admin/me")) return json({ email: "admin@candy.com" });
      return json(queue);
    });
    render(<AdminApp />);
    await screen.findByRole("button", { name: "Entrar" });
    online = true;
    await act(async () => {
      vi.advanceTimersByTime(5500);
    });
    expect(await screen.findByRole("heading", { name: /Fila de hoy/ })).toBeTruthy();
  });
});
