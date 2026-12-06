// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("t=token-de-prueba"),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const { QueueStatusPage } = await import("@/components/queue/QueueStatusPage");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("estado en la fila", () => {
  it("si la primera consulta falla por red, sigue intentando y muestra el lugar cuando vuelve", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let online = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        if (!online) throw new TypeError("Failed to fetch");
        return new Response(JSON.stringify({ code: "A-004", status: "waiting", position: 2, ahead: 1, wait_min: 10 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );
    render(<QueueStatusPage />);
    expect(await screen.findByText("Sin conexión, reintentando…")).toBeTruthy();
    online = true;
    await act(async () => {
      vi.advanceTimersByTime(10_500);
    });
    expect(await screen.findByText("A-004")).toBeTruthy();
  });
});
