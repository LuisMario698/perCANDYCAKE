// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validateOrderInput, validateReservationInput } from "@shared/validate";
import { ComandaBoard } from "@/components/comandas/ComandaBoard";
import { BagSheet } from "@/components/menu/BagSheet";
import { ItemRow } from "@/components/menu/ItemRow";
import { ProductSheet } from "@/components/menu/ProductSheet";
import type { MenuItem } from "@/lib/menu-types";

beforeEach(() => {
  localStorage.setItem("cc_lang", "es");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const chilaquiles: MenuItem = {
  id: 7,
  category_id: 1,
  name_es: "Chilaquiles",
  name_en: "Chilaquiles",
  desc_es: "Totopos bañados en salsa a elegir.",
  desc_en: "Crispy tortilla chips in salsa.",
  price: null,
  variants: [
    { label_es: "Sencillos", label_en: "Classic", price: 145 },
    { label_es: "Con arrachera", label_en: "With skirt steak", price: 235 },
  ],
  badge: "favorito",
  avail_days: null,
  avail_from: null,
  avail_to: null,
  image: "/img/p-desayunos-chilaquiles.jpg",
  sold_out: false,
};

describe("validateOrderInput y validateReservationInput", () => {
  it("calcula el total en el servidor y exige fecha si incluye pastel", () => {
    const badCake = validateOrderInput(
      {
        mode: "pickup",
        name: "Ana García",
        phone: "6381165691",
        pickup_time: "14:00",
        items: [{ itemId: 99, categorySlug: "pasteles", name_es: "Tres leches", qty: 1, price: 500 }],
      },
      "2026-12-06",
    );
    expect(badCake.ok).toBe(false);
    if (!badCake.ok) expect(badCake.fields).toContain("cake_date");

    const ok = validateOrderInput(
      {
        mode: "delivery",
        name: "Ana García",
        phone: "6381165691",
        address: "Av. Constitución 120, Centro",
        pay_with: 600,
        items: [{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", variant_es: "Con arrachera", qty: 2, price: 235, note: "sin cebolla" }],
      },
      "2026-12-06",
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.total).toBe(470);
      expect(ok.value.phone).toBe("526381165691");
    }

    const dineInNoRes = validateOrderInput(
      {
        mode: "dine_in",
        dine_in_type: "without_reservation",
        party_size: 4,
        table_note: "Mesa 6",
        name: "Ana García",
        phone: "6381165691",
        items: [{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", qty: 1, price: 145 }],
      },
      "2026-12-06",
    );
    expect(dineInNoRes.ok).toBe(true);

    const dineInMissingRes = validateOrderInput(
      {
        mode: "dine_in",
        dine_in_type: "with_reservation",
        party_size: 2,
        reservation_ref: "",
        name: "Ana García",
        phone: "6381165691",
        items: [{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", qty: 1, price: 145 }],
      },
      "2026-12-06",
    );
    expect(dineInMissingRes.ok).toBe(false);

    const dineInWithRes = validateOrderInput(
      {
        mode: "dine_in",
        dine_in_type: "with_reservation",
        party_size: 2,
        reservation_ref: "R-009",
        name: "Ana García",
        phone: "6381165691",
        items: [{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", qty: 1, price: 145 }],
      },
      "2026-12-06",
    );
    expect(dineInWithRes.ok).toBe(true);
  });

  it("valida horario vespertino en reservaciones", () => {
    const morning = validateReservationInput(
      { name: "Luis", phone: "6381165691", date: "2026-12-07", time: "09:30", party: "4" },
      "2026-12-06",
    );
    expect(morning.ok).toBe(false);

    const afternoon = validateReservationInput(
      { name: "Luis", phone: "6381165691", date: "2026-12-07", time: "15:30", party: "4", occasion: "birthday" },
      "2026-12-06",
    );
    expect(afternoon.ok).toBe(true);
  });
});

describe("ItemRow y ProductSheet: selección en Bottom Sheet", () => {
  it("la fila abre el sheet al tocarla", () => {
    const onOpen = vi.fn();
    render(
      <ul>
        <ItemRow item={chilaquiles} categorySlug="desayunos" isCake={false} onOpen={onOpen} />
      </ul>,
    );
    const trigger = screen.getByRole("button", { name: /Seleccionar: Chilaquiles/ });
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(trigger);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("el sheet agrega la variante seleccionada con cantidad y nota", () => {
    const onAdd = vi.fn();
    const onClose = vi.fn();
    render(<ProductSheet selection={{ item: chilaquiles, categorySlug: "desayunos", isCake: false }} onClose={onClose} onAdd={onAdd} />);

    expect(screen.getByRole("dialog", { name: "Chilaquiles" })).toBeTruthy();
    // Sin elegir variante no agrega.
    fireEvent.click(screen.getByRole("button", { name: /Agregar al pedido/ }));
    expect(onAdd).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText(/Con arrachera/));
    fireEvent.click(screen.getByRole("button", { name: "Agregar uno" }));
    fireEvent.change(screen.getByPlaceholderText(/sin cebolla/i), { target: { value: "salsa verde" } });
    fireEvent.click(screen.getByRole("button", { name: /Agregar al pedido/ }));

    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: 7,
        variant_es: "Con arrachera",
        price: 235,
        qty: 2,
        note: "salsa verde",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("BagSheet y ComandaBoard: pedidos directos + opción WhatsApp", () => {
  it("registra el pedido en /api/orders, muestra el folio y conserva opción de WhatsApp", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ code: "P-007", token: "tok-123", status: "new", total: 235 }), { status: 201 })),
    );

    const setLines = vi.fn();
    render(
      <BagSheet
        open={true}
        onClose={() => {}}
        lines={[{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", name_en: "Chilaquiles", variant_es: "Con arrachera", price: 235, qty: 1 }]}
        setLines={setLines}
        config={null}
      />,
    );

    fireEvent.change(screen.getByLabelText("Nombre completo"), { target: { value: "María Soto" } });
    fireEvent.change(screen.getByLabelText("Teléfono de contacto"), { target: { value: "6381165691" } });
    fireEvent.change(screen.getByLabelText("Hora de recolección"), { target: { value: "13:30" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirmar y enviar pedido/ }));

    expect(await screen.findByText("P-007")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Seguir estado en vivo/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Enviar copia por WhatsApp/ })).toBeTruthy();
    expect(setLines).toHaveBeenCalledWith([]);
  });

  it("permite ordenar para Comer aquí tanto sin reservación como con reservación", async () => {
    let sentBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.body) sentBody = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ code: "P-008", token: "tok-456", status: "new", total: 235 }), { status: 201 });
      }),
    );

    render(
      <BagSheet
        open={true}
        onClose={() => {}}
        lines={[{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", name_en: "Chilaquiles", variant_es: "Con arrachera", price: 235, qty: 1 }]}
        setLines={() => {}}
        config={null}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Comer aquí" }));
    expect(screen.getByRole("radio", { name: /Sin reservación/ }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: /Con reservación/ }));
    expect(screen.getByRole("radio", { name: /Con reservación/ }).getAttribute("aria-checked")).toBe("true");

    fireEvent.change(screen.getByLabelText("Folio u horario de tu reservación"), { target: { value: "R-012 · 15:00" } });
    fireEvent.change(screen.getByLabelText("Nombre completo"), { target: { value: "Luis Morales" } });
    fireEvent.change(screen.getByLabelText("Teléfono de contacto"), { target: { value: "6381165691" } });
    fireEvent.click(screen.getByRole("button", { name: /Confirmar y enviar pedido/ }));

    expect(await screen.findByText("P-008")).toBeTruthy();
    expect(sentBody).toMatchObject({
      mode: "dine_in",
      dine_in_type: "with_reservation",
      reservation_ref: "R-012 · 15:00",
      party_size: 2,
    });
  });

  it("el panel de comandas lista pedidos nuevos y avanza su estado a cocina", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit = {}) => {
        calls.push({ url, method: init.method ?? "GET" });
        return new Response(
          JSON.stringify({
            orders: [
              {
                id: 12,
                day: "2026-12-06",
                code: "P-001",
                mode: "pickup",
                name: "Carlos Ruiz",
                phone: "526381165691",
                lang: "es",
                items: [{ itemId: 7, categorySlug: "desayunos", name_es: "Chilaquiles", name_en: "Chilaquiles", variant_es: "Sencillos", variant_en: null, qty: 2, price: 145, note: "sin crema" }],
                total: 290,
                pickup_time: "10:15",
                cake_date: null,
                address: null,
                references_text: null,
                maps_url: null,
                pay_with: 500,
                notes: "",
                status: "new",
                created_at: new Date().toISOString(),
                preparing_at: null,
                ready_at: null,
                closed_at: null,
                elapsed_min: 3,
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );

    render(<ComandaBoard guard={(p) => p} offline={false} />);
    const codes = await screen.findAllByText("P-001");
    expect(codes.length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Pasar a cocina" })[0]);
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url.endsWith("/api/admin/orders/12"))).toBe(true));
  });
});
