/** Tests de los disparadores automáticos (src/auto.ts). */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { iniciarAutoSync } from "../src/auto";

describe("iniciarAutoSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { onLine: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sincroniza UNA vez al arrancar y luego con la cadencia dada", () => {
    const sincronizar = vi.fn();
    iniciarAutoSync({ sincronizar, intervaloMs: 60_000 });
    expect(sincronizar).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(sincronizar).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(60_000);
    expect(sincronizar).toHaveBeenCalledTimes(3);
  });

  it("el chequeo periódico NO dispara sin conexión", () => {
    const sincronizar = vi.fn();
    iniciarAutoSync({ sincronizar, intervaloMs: 60_000 });
    expect(sincronizar).toHaveBeenCalledTimes(1);

    vi.stubGlobal("navigator", { onLine: false });
    vi.advanceTimersByTime(180_000);
    expect(sincronizar).toHaveBeenCalledTimes(1); // solo el arranque
  });

  it("stop() limpia el intervalo: no vuelve a disparar", () => {
    const sincronizar = vi.fn();
    const parar = iniciarAutoSync({ sincronizar, intervaloMs: 60_000 });
    parar();
    vi.advanceTimersByTime(600_000);
    expect(sincronizar).toHaveBeenCalledTimes(1);
  });

  it("dispara al volver la conexión y al volver a la pestaña (window/document)", () => {
    const listeners = new Map<string, () => void>();
    const window = {
      addEventListener: (_e: string, fn: () => void) => listeners.set("online", fn),
      removeEventListener: () => void 0,
    };
    const document = {
      visibilityState: "visible",
      addEventListener: (_e: string, fn: () => void) => listeners.set("visibilitychange", fn),
      removeEventListener: () => void 0,
    };
    vi.stubGlobal("window", window);
    vi.stubGlobal("document", document);

    const sincronizar = vi.fn();
    iniciarAutoSync({ sincronizar, intervaloMs: 60_000 });
    expect(sincronizar).toHaveBeenCalledTimes(1);

    listeners.get("online")!();
    expect(sincronizar).toHaveBeenCalledTimes(2);

    listeners.get("visibilitychange")!();
    expect(sincronizar).toHaveBeenCalledTimes(3);
  });

  it("la pestaña que vuelve oculta NO dispara (solo la visible)", () => {
    let alVolver: (() => void) | undefined;
    vi.stubGlobal("window", {
      addEventListener: () => void 0,
      removeEventListener: () => void 0,
    });
    vi.stubGlobal("document", {
      get visibilityState() {
        return "hidden";
      },
      addEventListener: (_e: string, fn: () => void) => {
        alVolver = fn;
      },
      removeEventListener: () => void 0,
    });
    const sincronizar = vi.fn();
    iniciarAutoSync({ sincronizar });
    expect(sincronizar).toHaveBeenCalledTimes(1);
    alVolver?.();
    expect(sincronizar).toHaveBeenCalledTimes(1);
  });
});
