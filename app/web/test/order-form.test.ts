import { describe, expect, it } from "vitest";
import { emptyOrderForm, toOrder, validateOrderForm } from "@/lib/order-form";

const ctx = { hasCake: false, total: 655, today: "2026-12-06" };
const ok = { ...emptyOrderForm, name: "Ana", phone: "638 116 5691", pickup_time: "13:30" };

describe("validateOrderForm", () => {
  it("para llevar exige nombre, teléfono y hora", () => {
    expect(validateOrderForm({ ...emptyOrderForm }, "pickup", ctx)).toEqual({ name: "err.name", phone: "err.phone", pickup_time: "err.pickupTime" });
    expect(validateOrderForm(ok, "pickup", ctx)).toEqual({});
  });
  it("a domicilio exige dirección y no hora", () => {
    expect(validateOrderForm({ ...ok, pickup_time: "" }, "delivery", ctx)).toEqual({ address: "err.address" });
  });
  it("comer aquí permite sin reservación (con mesa opcional) y exige folio u horario cuando es con reservación", () => {
    expect(validateOrderForm({ ...ok, pickup_time: "", dine_in_type: "without_reservation", party_size: 3 }, "dine_in", ctx)).toEqual({});
    expect(validateOrderForm({ ...ok, pickup_time: "", dine_in_type: "with_reservation", reservation_ref: "" }, "dine_in", ctx)).toEqual({
      reservation_ref: "err.reservationRef",
    });
    expect(validateOrderForm({ ...ok, pickup_time: "", dine_in_type: "with_reservation", reservation_ref: "R-004 · 14:30" }, "dine_in", ctx)).toEqual({});
  });
  it("con pastel exige fecha desde hoy", () => {
    expect(validateOrderForm(ok, "pickup", { ...ctx, hasCake: true })).toEqual({ cake_date: "err.cakeDate" });
    expect(validateOrderForm({ ...ok, cake_date: "2026-12-05T12:00" }, "pickup", { ...ctx, hasCake: true })).toEqual({ cake_date: "err.cakeDate" });
    expect(validateOrderForm({ ...ok, cake_date: "2026-12-06T18:00" }, "pickup", { ...ctx, hasCake: true })).toEqual({});
  });
  it("con cuánto pagas debe cubrir el total", () => {
    expect(validateOrderForm({ ...ok, pay_with: "500" }, "pickup", ctx)).toEqual({ pay_with: "err.payWith" });
    expect(validateOrderForm({ ...ok, pay_with: "1,000" }, "pickup", ctx)).toEqual({});
  });
});

describe("con cuánto pagas con punto decimal", () => {
  it("'500.00' son quinientos pesos, no cincuenta mil", () => {
    const lines = [{ itemId: 1, categorySlug: "desayunos", name_es: "Chilaquiles", name_en: "Chilaquiles", price: 355, qty: 1 }];
    expect(toOrder({ ...ok, pay_with: "500.00" }, "pickup", "es", lines, false).pay_with).toBe(500);
    expect(toOrder({ ...ok, pay_with: "$1,000.50" }, "pickup", "es", lines, false).pay_with).toBe(1000);
  });
  it("con decimales también se valida contra el total", () => {
    expect(validateOrderForm({ ...ok, pay_with: "600.00" }, "pickup", ctx)).toEqual({ pay_with: "err.payWith" });
    expect(validateOrderForm({ ...ok, pay_with: "700.50" }, "pickup", ctx)).toEqual({});
    expect(validateOrderForm({ ...ok, pay_with: "mil" }, "pickup", ctx)).toEqual({ pay_with: "err.payWith" });
  });
});

describe("toOrder", () => {
  it("normaliza teléfono, convierte pago y formatea la fecha del pastel", () => {
    const o = toOrder({ ...ok, pay_with: "1000", cake_date: "2026-12-24T15:00" }, "pickup", "en", [
      { itemId: 1, categorySlug: "pasteles", name_es: "Tres leches", name_en: "Tres leches", variant_es: "Mediano (10–15 personas)", price: 500, qty: 1, note: "Feliz cumple" },
    ], true);
    expect(o.customer.phone).toBe("526381165691");
    expect(o.pay_with).toBe(1000);
    expect(o.cake_date).toBe("24/12/2026 15:00");
    expect(o.items[0]).toEqual({ name: "Tres leches", variant: "Mediano (10–15 personas)", qty: 1, price: 500, note: "Mensaje: Feliz cumple" });
    expect(o.lang).toBe("en");
  });
});
