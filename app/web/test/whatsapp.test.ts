import { describe, expect, it } from "vitest";
import { buildOrderMessage, buildReservationMessage, buildTableReadyMessage, waLink, type Order } from "@/lib/whatsapp";
import { money, normalizePhone } from "@/lib/format";

const base: Order = {
  mode: "pickup",
  items: [
    { name: "Chilaquiles", variant: "Con huevo", qty: 2, price: 150, note: "sin cebolla" },
    { name: "Arrachera Sonora", qty: 1, price: 355 },
  ],
  customer: { name: "Pan & café ñ #1", phone: "526381165691" },
  pickup_time: "13:30",
  lang: "es",
};

describe("buildOrderMessage", () => {
  it("suma el total, calcula el cambio y conserva caracteres especiales", () => {
    const msg = buildOrderMessage({ ...base, pay_with: 1000 });
    expect(msg).toContain("Cliente: Pan & café ñ #1 · 526381165691");
    expect(msg).toContain("• 2 × Chilaquiles (Con huevo) — $300");
    expect(msg).toContain("  Nota: sin cebolla");
    expect(msg).toContain("Total: $655");
    expect(msg).toContain("Modo: Para llevar");
    expect(msg).toContain("Recoger a las: 13:30");
    expect(msg).toContain("Idioma del cliente: ES");
    expect(msg).toContain("Pago: efectivo, paga con $1,000 (cambio $345)");
    expect(msg).not.toMatch(/demo|vibe/i);
  });

  it("a domicilio incluye dirección, referencias y ubicación", () => {
    const msg = buildOrderMessage({
      ...base,
      mode: "delivery",
      pickup_time: undefined,
      address: "Calle 13 #45, Centro",
      references: "Portón azul",
      maps_url: "https://maps.app.goo.gl/x?y=1&z=2",
      lang: "en",
    });
    expect(msg).toContain("Modo: A domicilio");
    expect(msg).toContain("Dirección: Calle 13 #45, Centro");
    expect(msg).toContain("Referencias: Portón azul");
    expect(msg).toContain("Ubicación: https://maps.app.goo.gl/x?y=1&z=2");
    expect(msg).toContain("Idioma del cliente: EN");
    expect(msg).toContain("Pago: efectivo");
    expect(msg).not.toContain("Recoger a las");
  });

  it("con pastel muestra la fecha del pastel", () => {
    expect(buildOrderMessage({ ...base, cake_date: "2026-12-24 15:00" })).toContain("Pastel para: 2026-12-24 15:00");
  });
});

describe("waLink", () => {
  it("el texto viaja intacto, con saltos de línea, # y ?", () => {
    const msg = buildOrderMessage({ ...base, notes: "¿Sin hielo? #2\nGracias" });
    const link = waLink("526381165691", msg);
    expect(link.startsWith("https://wa.me/526381165691?text=")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1])).toBe(msg);
  });
});

describe("otros mensajes", () => {
  it("reservación y mesa lista", () => {
    const r = buildReservationMessage({ name: "Ana", phone: "526381165691", date: "2026-12-24", time: "14:00", party: "4", occasion: "Cumpleaños", lang: "en" });
    expect(r).toContain("Reservación");
    expect(r).toContain("Personas: 4");
    expect(r).toContain("Idioma del cliente: EN");
    expect(r).not.toMatch(/demo|vibe/i);
    expect(buildTableReadyMessage("en", "A-003", "Ana")).toBe("Hi Ana! Your table at Candy Cake is ready. Show your code A-003 when you arrive.");
    expect(buildTableReadyMessage("es", "A-003", "Ana")).toBe("¡Hola Ana! Tu mesa en Candy Cake está lista. Muestra tu código A-003 al llegar.");
  });
});

describe("format", () => {
  it("dinero en es-MX y teléfono con la misma regla del Worker", () => {
    expect(money(1234)).toBe("$1,234");
    expect(money(0)).toBe("$0");
    expect(normalizePhone("+52 1 638-116-5691")).toBe("526381165691");
  });
});
