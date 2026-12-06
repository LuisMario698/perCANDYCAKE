import { describe, expect, it } from "vitest";
import { emptyReservation, timeSlots, toReservation, validateReservation } from "@/lib/reservation";

const ok = { ...emptyReservation, name: "Ana", phone: "6381165691", date: "2026-12-06", time: "14:00", party: "4" };

describe("reservación", () => {
  it("horas de 13:00 a 21:00 cada 15 minutos", () => {
    const s = timeSlots();
    expect(s).toHaveLength(33);
    expect(s[0]).toBe("13:00");
    expect(s[1]).toBe("13:15");
    expect(s.at(-1)).toBe("21:00");
  });

  it("valida fecha desde hoy, teléfono, hora y personas", () => {
    expect(validateReservation(ok, "2026-12-06")).toEqual([]);
    expect(validateReservation({ ...ok, date: "2026-12-05" }, "2026-12-06")).toEqual(["date"]);
    expect(validateReservation({ ...ok, phone: "123" }, "2026-12-06")).toContain("phone");
    expect(validateReservation({ ...ok, time: "09:00" }, "2026-12-06")).toEqual(["time"]);
    expect(validateReservation({ ...emptyReservation }, "2026-12-06")).toEqual(["name", "phone", "date", "time", "party"]);
  });

  it("arma la reservación con teléfono normalizado y textos en español", () => {
    const r = toReservation({ ...ok, party: "7-10", occasion: "birthday" }, "en");
    expect(r.phone).toBe("526381165691");
    expect(r.party).toBe("7 a 10");
    expect(r.occasion).toBe("Cumpleaños");
    expect(r.date).toBe("06/12/2026");
  });
});
