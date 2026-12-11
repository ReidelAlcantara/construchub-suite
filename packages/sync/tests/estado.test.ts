/** Tests del estado observable del motor (src/estado.ts). */
import { describe, it, expect, vi, afterEach } from "vitest";
import { crearEstadoSync } from "../src/estado";

describe("crearEstadoSync", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("estado inicial por defecto (en línea, nada pendiente, sin error)", () => {
    const estado = crearEstadoSync();
    expect(estado.obtener()).toEqual({
      online: true,
      pendientes: 0,
      sincronizando: false,
      ultimoPush: null,
      ultimoPull: null,
      error: null,
    });
  });

  it("respeta el estado inicial dado", () => {
    const estado = crearEstadoSync({ online: false, pendientes: 7 });
    const s = estado.obtener();
    expect(s.online).toBe(false);
    expect(s.pendientes).toBe(7);
  });

  it("suscribir entrega el estado actual DE INMEDIATO y devuelve la baja", () => {
    const estado = crearEstadoSync({ pendientes: 3 });
    const fn = vi.fn();
    const baja = estado.suscribir(fn);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(expect.objectContaining({ pendientes: 3 }));

    estado.actualizar({ pendientes: 4 });
    expect(fn).toHaveBeenCalledTimes(2);

    baja();
    estado.actualizar({ pendientes: 5 });
    expect(fn).toHaveBeenCalledTimes(2); // ya no recibe nada
  });

  it("actualizar fusiona el parcial y notifica a TODOS los suscriptores", () => {
    const estado = crearEstadoSync();
    const a = vi.fn();
    const b = vi.fn();
    estado.suscribir(a);
    estado.suscribir(b);

    estado.actualizar({ sincronizando: true, error: "HTTP 502" });
    const s = estado.obtener();
    expect(s.sincronizando).toBe(true);
    expect(s.error).toBe("HTTP 502");
    expect(s.pendientes).toBe(0); // lo no tocado se conserva
    expect(a).toHaveBeenCalledTimes(2);
    expect(b).toHaveBeenCalledTimes(2);
    expect(a).toHaveBeenLastCalledWith(s);
  });

  it("obtener devuelve copias: mutar el resultado no corrompe el estado", () => {
    const estado = crearEstadoSync();
    const s1 = estado.obtener();
    s1.pendientes = 99;
    expect(estado.obtener().pendientes).toBe(0);
  });

  it("navigator.onLine = false arranca offline (Node SSR lo asume en línea)", () => {
    vi.stubGlobal("navigator", { onLine: false });
    const estado = crearEstadoSync();
    expect(estado.obtener().online).toBe(false);
  });
});
