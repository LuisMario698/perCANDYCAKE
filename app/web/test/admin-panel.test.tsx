// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApp } from "@/components/admin/AdminApp";
import { MenuTab } from "@/components/admin/MenuTab";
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

  it("muestra notificación Liquid Glass al iniciar sesión manualmente", async () => {
    mockFetch((url, init) => {
      if (url.endsWith("/api/admin/me")) return json({ error: "unauthorized" }, 401);
      if (url.endsWith("/api/admin/login") && init.method === "POST") return json({ email: "admin@candy.com" });
      return json(queue);
    });
    render(<AdminApp />);
    await screen.findByRole("button", { name: "Entrar" });
    fireEvent.change(screen.getByLabelText("Correo"), { target: { value: "admin@candy.com" } });
    fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "secreto123" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Sesión iniciada")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: /Fila de hoy/ })).toBeTruthy();
  });
});

describe("panel: menú en acordeón por categoría", () => {
  it("inicia con las categorías cerradas y despliega los platillos solo al abrir una categoría o buscar", async () => {
    mockFetch(() =>
      json({
        categories: [
          {
            id: 1,
            slug: "desayunos",
            name_es: "Desayunos",
            name_en: "Breakfast",
            note_es: "",
            note_en: "",
            visible: true,
            sort: 1,
            items: [
              {
                id: 10,
                category_id: 1,
                name_es: "Chilaquiles divorciados",
                name_en: "Chilaquiles",
                desc_es: "",
                desc_en: "",
                price: 155,
                variants: [],
                badge: "",
                avail_days: null,
                avail_from: null,
                avail_to: null,
                image: "/img/p-desayunos-chilaquiles.jpg",
                visible: true,
                sold_out: false,
                sort: 1,
              },
            ],
          },
          {
            id: 2,
            slug: "pasteles",
            name_es: "Pasteles",
            name_en: "Cakes",
            note_es: "",
            note_en: "",
            visible: true,
            sort: 2,
            items: [
              {
                id: 20,
                category_id: 2,
                name_es: "Tres leches clásico",
                name_en: "Tres leches",
                desc_es: "",
                desc_en: "",
                price: 500,
                variants: [],
                badge: "",
                avail_days: null,
                avail_from: null,
                avail_to: null,
                image: "/img/cat-pasteles.jpg",
                visible: true,
                sold_out: false,
                sort: 1,
              },
            ],
          },
        ],
      }),
    );

    render(<MenuTab guard={(p) => p} offline={false} />);
    const btnDes = await screen.findByRole("button", { name: /Desayunos/ });
    const btnPas = screen.getByRole("button", { name: /Pasteles/ });

    // Ambas categorías aparecen cerradas por defecto
    expect(btnDes.getAttribute("aria-expanded")).toBe("false");
    expect(btnPas.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Chilaquiles divorciados")).toBeNull();
    expect(screen.queryByText("Tres leches clásico")).toBeNull();

    // Al tocar Desayunos solo se abre esa categoría
    fireEvent.click(btnDes);
    expect(btnDes.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Chilaquiles divorciados")).toBeTruthy();
    expect(screen.queryByText("Tres leches clásico")).toBeNull();
  });
});
