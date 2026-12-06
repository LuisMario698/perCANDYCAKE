// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
const { QueueJoinPage } = await import("@/components/queue/QueueJoinPage");

const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("página para anotarse", () => {
  it("decide si la fila está abierta con una consulta en vivo, no con la config en caché", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        // La config viene del caché del service worker y dice "cerrada" (de anoche).
        if (url.startsWith("/api/config")) return json({ queue_open: false, whatsapp_number: "526381165691", minutes_per_party: 6 });
        if (url.startsWith("/api/queue/open")) return json({ open: true });
        return json({});
      }),
    );
    render(<QueueJoinPage />);
    expect(await screen.findByRole("button", { name: "Apartar mi lugar" })).toBeTruthy();
    expect(screen.queryByText("La fila está cerrada por ahora")).toBeNull();
  });
});
