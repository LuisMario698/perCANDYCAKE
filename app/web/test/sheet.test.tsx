// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sheet } from "@/components/Sheet";

afterEach(cleanup);

function Form({ tick }: { tick: number }) {
  // onClose nuevo en cada render, como pasa cuando el panel se refresca cada 5 s.
  return (
    <Sheet open onClose={() => void tick} label="Agregar a la fila">
      <input aria-label="Nombre" />
      <input aria-label="Teléfono" />
    </Sheet>
  );
}

describe("Sheet", () => {
  it("no mueve el foco cuando el padre se vuelve a pintar mientras escriben", () => {
    const { getByLabelText, rerender } = render(<Form tick={0} />);
    const phone = getByLabelText("Teléfono") as HTMLInputElement;
    act(() => phone.focus());
    rerender(<Form tick={1} />);
    expect(document.activeElement).toBe(phone);
  });

  it("al abrir enfoca el primer campo", () => {
    const { getByLabelText } = render(<Form tick={0} />);
    expect(document.activeElement).toBe(getByLabelText("Nombre"));
  });
});
