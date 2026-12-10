// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("al arrastrar hacia abajo para cerrar continúa deslizándose hacia abajo sin rebotar arriba", () => {
    const onClose = vi.fn();
    const { container, getByRole, rerender } = render(
      <Sheet open onClose={onClose} label="Platillo" alwaysBottom>
        <div>Contenido</div>
      </Sheet>,
    );
    const grab = container.querySelector(".sheet-grab")!;
    const dialog = getByRole("dialog", { name: "Platillo" });

    fireEvent.pointerDown(grab, { clientY: 100, clientX: 160, pointerId: 1 });
    fireEvent.pointerMove(grab, { clientY: 220, clientX: 160, pointerId: 1 });
    expect(dialog.style.transform).toContain("translateY(120px)");

    fireEvent.pointerUp(grab, { pointerId: 1 });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog.style.transform).toContain("translateY(105%)");

    rerender(
      <Sheet open={false} onClose={onClose} label="Platillo" alwaysBottom>
        <div>Contenido</div>
      </Sheet>,
    );
    expect(dialog.classList.contains("is-drag-closing")).toBe(true);
    expect(dialog.classList.contains("is-closing")).toBe(false);
  });
});
