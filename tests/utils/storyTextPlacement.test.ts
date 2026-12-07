import { describe, it, expect, afterEach, vi } from "vitest";
import { STORY_EDITOR_SAFE_MARGINS } from "@/types/storyTextPlacement";
import {
  clampStoryTextPosition,
  computePixelOffsetFromCenter,
  findMaxFittingFontSize,
  fitPastedTextAtSelection,
  getMaxSafeDimensions,
  parseStoryTextPosition,
  pointerDeltaToPosition,
  resolveDragPosition,
  resolveStoryTextAlign,
  resolveStoryTextPosition,
  resolveStoryTextSize,
  truncateTextToMaxHeight,
} from "@/utils/storyTextPlacement";

describe("storyTextPlacement utils", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("resolveStoryTextPosition y parseStoryTextPosition", () => {
    it("retorna { x: 50, y: 50 } ante undefined, null, valores no finitos o JSON inválido", () => {
      expect(resolveStoryTextPosition(undefined)).toEqual({ x: 50, y: 50 });
      expect(resolveStoryTextPosition(null)).toEqual({ x: 50, y: 50 });
      expect(resolveStoryTextPosition({ x: Number.NaN, y: Infinity })).toEqual({
        x: 50,
        y: 50,
      });
      expect(parseStoryTextPosition("no-es-json")).toEqual({ x: 50, y: 50 });
      expect(parseStoryTextPosition(null)).toEqual({ x: 50, y: 50 });
    });

    it("normaliza al rango [0, 100] y redondea a 2 decimales tanto objetos como JSON strings", () => {
      expect(resolveStoryTextPosition({ x: -15, y: 140 })).toEqual({
        x: 0,
        y: 100,
      });
      expect(parseStoryTextPosition('{"x":24.678,"y":73.124}')).toEqual({
        x: 24.68,
        y: 73.12,
      });
    });
  });

  describe("getMaxSafeDimensions", () => {
    it("calcula el área máxima disponible descontando márgenes y evita negativos", () => {
      expect(getMaxSafeDimensions(360, 600, STORY_EDITOR_SAFE_MARGINS)).toEqual({
        maxWidth: 320, // 360 - 20 - 20
        maxHeight: 424, // 600 - 64 - 112
      });
      expect(getMaxSafeDimensions(10, 50, STORY_EDITOR_SAFE_MARGINS)).toEqual({
        maxWidth: 0,
        maxHeight: 0,
      });
    });
  });

  describe("clampStoryTextPosition", () => {
    const metrics = {
      containerWidth: 400,
      containerHeight: 600,
      boxWidth: 100,
      boxHeight: 80,
    };

    it("conserva intacta una posición válida dentro de los márgenes seguros", () => {
      expect(clampStoryTextPosition({ x: 50, y: 50 }, metrics)).toEqual({
        x: 50,
        y: 50,
      });
    });

    it("restringe el texto contra los 4 márgenes seguros (left=20, right=20, top=64, bottom=112)", () => {
      // Borde superior-izquierdo: minCenterX = 20 + 50 = 70 (17.5%), minCenterY = 64 + 40 = 104 (17.33%)
      expect(clampStoryTextPosition({ x: 0, y: 0 }, metrics)).toEqual({
        x: 17.5,
        y: 17.33,
      });

      // Borde inferior-derecho: maxCenterX = 400 - 20 - 50 = 330 (82.5%), maxCenterY = 600 - 112 - 40 = 448 (74.67%)
      expect(clampStoryTextPosition({ x: 100, y: 100 }, metrics)).toEqual({
        x: 82.5,
        y: 74.67,
      });
    });

    it("fija el eje en el centro exacto de la zona segura cuando la caja alcanza el tamaño máximo permitido", () => {
      // Con containerHeight=600, top=64, bottom=112 => zona segura [64, 488], centro = 276px (46%)
      const fullSizeMetrics = {
        containerWidth: 400,
        containerHeight: 600,
        boxWidth: 360,
        boxHeight: 424,
      };

      expect(clampStoryTextPosition({ x: 90, y: 90 }, fullSizeMetrics)).toEqual({
        x: 50,
        y: 46,
      });
    });

    it("maneja dimensiones de contenedor en 0 (JSDOM sin layout) sin producir NaN", () => {
      expect(
        clampStoryTextPosition(
          { x: 35, y: 65 },
          { containerWidth: 0, containerHeight: 0, boxWidth: 0, boxHeight: 0 }
        )
      ).toEqual({ x: 35, y: 65 });
    });
  });

  describe("resolveDragPosition, pointerDeltaToPosition y computePixelOffsetFromCenter", () => {
    it("activa el snap y las guías centrales dentro de ±1.5%, pero prioriza el margen seguro si la caja es alta", () => {
      const normalMetrics = {
        containerWidth: 400,
        containerHeight: 600,
        boxWidth: 100,
        boxHeight: 60,
      };

      const snapped = resolveDragPosition({ x: 48.8, y: 51.2 }, normalMetrics);
      expect(snapped.position).toEqual({ x: 50, y: 50 });
      expect(snapped.guides).toEqual({
        verticalCenter: true,
        horizontalCenter: true,
      });

      // Si boxHeight=424 (máximo seguro), y=50% desbordaría el margen inferior (112px),
      // por lo que debe ajustarse a y=46% y desactivar horizontalCenter
      const tallResult = resolveDragPosition(
        { x: 49.2, y: 50 },
        { ...normalMetrics, boxHeight: 424 }
      );
      expect(tallResult.position).toEqual({ x: 50, y: 46 });
      expect(tallResult.guides).toEqual({
        verticalCenter: true,
        horizontalCenter: false,
      });
    });

    it("convierte deltas de puntero a porcentaje y porcentajes a offsets en píxeles desde el centro", () => {
      expect(pointerDeltaToPosition({ x: 50, y: 50 }, 80, -60, 400, 600)).toEqual({
        x: 70,
        y: 40,
      });
      expect(computePixelOffsetFromCenter({ x: 70, y: 40 }, 400, 600)).toEqual({
        x: 80,
        y: -60,
      });
    });
  });

  describe("truncateTextToMaxHeight", () => {
    it("recorta con búsqueda binaria sin partir emojis compuestos (surrogate pairs)", () => {
      const textarea = document.createElement("textarea");
      vi.spyOn(textarea, "scrollHeight", "get").mockImplementation(() => {
        return Array.from(textarea.value).length * 100;
      });

      // maxSafeHeight = 424 => caben exactamente 4 puntos de código (400 < 424)
      const result = truncateTextToMaxHeight(textarea, "A🔥B🚀C🎉", 424);
      expect(result).toBe("A🔥B🚀");
      expect(Array.from(result)).toHaveLength(4);
    });
  });

  describe("resolveStoryTextSize y resolveStoryTextAlign", () => {
    it("normaliza el tamaño de fuente al rango [16, 40] con fallback a 24px", () => {
      expect(resolveStoryTextSize(undefined)).toBe(24);
      expect(resolveStoryTextSize("invalido")).toBe(24);
      expect(resolveStoryTextSize(8)).toBe(16);
      expect(resolveStoryTextSize(99)).toBe(40);
      expect(resolveStoryTextSize("31.6")).toBe(32);
    });

    it("normaliza la alineación aceptando left, center y right con fallback a center", () => {
      expect(resolveStoryTextAlign("left")).toBe("left");
      expect(resolveStoryTextAlign("center")).toBe("center");
      expect(resolveStoryTextAlign("right")).toBe("right");
      expect(resolveStoryTextAlign("justify")).toBe("center");
      expect(resolveStoryTextAlign(undefined)).toBe("center");
    });
  });

  describe("fitPastedTextAtSelection", () => {
    it("inserta el texto pegado en la posición del caret y reemplaza únicamente el rango seleccionado", () => {
      const textarea = document.createElement("textarea");
      vi.spyOn(textarea, "scrollHeight", "get").mockReturnValue(80);

      // Inserción en medio de "Hola mundo" en índice 5 ("Hola |mundo")
      expect(
        fitPastedTextAtSelection(textarea, "Hola mundo", "gran ", 5, 5, 424)
      ).toEqual({
        text: "Hola gran mundo",
        caretPosition: 10,
      });

      // Reemplazo de selección "mundo" [5, 10]
      expect(
        fitPastedTextAtSelection(textarea, "Hola mundo", "Snapgram", 5, 10, 424)
      ).toEqual({
        text: "Hola Snapgram",
        caretPosition: 13,
      });
    });

    it("recorta únicamente el texto pegado al alcanzar el límite sin borrar el texto existente alrededor", () => {
      const textarea = document.createElement("textarea");
      vi.spyOn(textarea, "scrollHeight", "get").mockImplementation(() => {
        return Array.from(textarea.value).length * 100;
      });

      // "H!" mide 200px; con maxSafeHeight=424 caben exactamente 2 caracteres pegados en medio
      expect(
        fitPastedTextAtSelection(textarea, "H!", "🔥🚀🎉XYZ", 1, 1, 424)
      ).toEqual({
        text: "H🔥🚀!",
        caretPosition: 5,
      });
    });
  });

  describe("findMaxFittingFontSize", () => {
    it("encuentra el mayor tamaño de fuente que cabe sin desbordar maxSafeHeight", () => {
      const textarea = document.createElement("textarea");
      vi.spyOn(textarea, "scrollHeight", "get").mockImplementation(() => {
        const size = Number.parseInt(textarea.style.fontSize || "24", 10);
        return size * 14;
      });

      // maxSafeHeight = 424 => 30 * 14 = 420 <= 424, pero 31 * 14 = 434 > 424
      expect(findMaxFittingFontSize(textarea, 24, 40, 424)).toBe(30);
      expect(textarea.style.fontSize).toBe("30px");
    });
  });
});