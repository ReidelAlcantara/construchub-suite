/**
 * Render de los componentes base — F-C.3.
 *
 * Envoltorios finos: el contrato es «las clases correctas + los props
 * de HTML pasan». Lo que se prueba aquí es lo que las apps de F-C.5
 * van a asumir: variantes, tamaños, type="button" por defecto,
 * disabled y mezcla de className.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { Tarjeta } from "../src/Tarjeta";
import { Boton } from "../src/Boton";
import { Insignia, Kbd } from "../src/Insignia";

afterEach(cleanup);

describe("Tarjeta", () => {
  it("por defecto: variante cristal, sin interactiva, sin brillo", () => {
    render(<Tarjeta>contenido</Tarjeta>);
    const el = screen.getByText("contenido");
    expect(el.className).toBe("ui-tarjeta ui-tarjeta--cristal");
  });

  it("variantes fuerte y solida cambian la clase", () => {
    const { rerender } = render(<Tarjeta variante="fuerte">x</Tarjeta>);
    expect(screen.getByText("x").className).toContain("ui-tarjeta--fuerte");
    rerender(<Tarjeta variante="solida">x</Tarjeta>);
    expect(screen.getByText("x").className).toContain("ui-tarjeta--solida");
  });

  it("interactiva y brillo añaden sus clases", () => {
    render(
      <Tarjeta interactiva brillo>
        x
      </Tarjeta>,
    );
    expect(screen.getByText("x").className).toContain("ui-tarjeta--interactiva");
    expect(screen.getByText("x").className).toContain("ui-brillo");
  });

  it("mezcla la className de la app al final y pasa los props HTML", () => {
    render(
      <Tarjeta className="vista-ficha" data-testid="t" onClick={() => {}}>
        x
      </Tarjeta>,
    );
    const el = screen.getByTestId("t");
    expect(el.className).toMatch(/vista-ficha$/);
    expect(el.className).toContain("ui-tarjeta");
  });
});

describe("Boton", () => {
  it("type es \"button\" POR DEFECTO (nunca submit por accidente)", () => {
    render(<Boton>Guardar</Boton>);
    expect(screen.getByText("Guardar").getAttribute("type")).toBe("button");
  });

  it("respeta un type explícito", () => {
    render(<Boton type="submit">Enviar</Boton>);
    expect(screen.getByText("Enviar").getAttribute("type")).toBe("submit");
  });

  it("primaria + md por defecto; variante y tamaño cambian clases", () => {
    const { rerender } = render(<Boton>x</Boton>);
    expect(screen.getByText("x").className).toContain("ui-boton--primaria");
    expect(screen.getByText("x").className).toContain("ui-boton--md");
    rerender(<Boton variante="peligro" tamano="sm">x</Boton>);
    expect(screen.getByText("x").className).toContain("ui-boton--peligro");
    expect(screen.getByText("x").className).toContain("ui-boton--sm");
  });

  it("disabled sale al DOM (el CSS lo apaga)", () => {
    render(<Boton disabled>x</Boton>);
    expect((screen.getByText("x") as HTMLButtonElement).disabled).toBe(true);
  });

  it("onClick dispara y la className de la app se mezcla", () => {
    const clicks = vi.fn();
    render(
      <Boton className="accion-obra" onClick={clicks}>
        aplicar
      </Boton>,
    );
    fireEvent.click(screen.getByText("aplicar"));
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(screen.getByText("aplicar").className).toContain("accion-obra");
  });
});

describe("Insignia y Kbd", () => {
  it("insignia: neutro por defecto, tonos cambian la clase", () => {
    const { rerender } = render(<Insignia>borrador</Insignia>);
    expect(screen.getByText("borrador").className).toContain("ui-insignia--neutro");
    rerender(<Insignia tono="exito">aprobado</Insignia>);
    expect(screen.getByText("aprobado").className).toContain("ui-insignia--exito");
  });

  it("kbd: clase fija con mezcla", () => {
    render(<Kbd className="atajo">Ctrl</Kbd>);
    const el = screen.getByText("Ctrl");
    expect(el.className).toContain("ui-kbd");
    expect(el.className).toContain("atajo");
    expect(el.tagName).toBe("KBD");
  });
});
