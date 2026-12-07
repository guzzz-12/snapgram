/**
 * Coordenadas normalizadas en porcentaje [0..100] respecto al ancho y alto
 * totales del lienzo de la historia (relación 1:1.7), representando el punto
 * central del bloque de texto.
 */
export interface StoryTextPosition {
  x: number;
  y: number;
}

/** Márgenes seguros en píxeles desde cada borde del lienzo de la historia */
export interface StorySafeMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Dimensiones medidas en píxeles del contenedor de la historia y la caja de texto */
export interface StoryLayoutMetrics {
  containerWidth: number;
  containerHeight: number;
  boxWidth: number;
  boxHeight: number;
}

/** Indicadores de alineación central activos durante el arrastre */
export interface StoryAlignmentGuides {
  verticalCenter: boolean;
  horizontalCenter: boolean;
}

/** Posición inicial centrada por defecto */
export const DEFAULT_STORY_TEXT_POSITION: Readonly<StoryTextPosition> = {
  x: 50,
  y: 50,
} as const;

/**
 * Márgenes seguros (en px) dentro de CreateStoryModal:
 * - top (64px): despeja el encabezado "Crear historia" y el botón de cancelar.
 * - bottom (112px): despeja el selector de colores y el botón "Publicar historia".
 * - left / right (20px): mantiene separación visual respecto a los bordes laterales.
 */
export const STORY_EDITOR_SAFE_MARGINS: Readonly<StorySafeMargins> = {
  top: 64,
  right: 20,
  bottom: 112,
  left: 20,
} as const;

/** Distancia mínima del puntero (en px) para distinguir un clic de edición de un arrastre */
export const STORY_DRAG_THRESHOLD_PX = 5;

/** Tolerancia (en %) para activar el imán (snap) hacia el centro horizontal/vertical (50%) */
export const STORY_CENTER_SNAP_TOLERANCE_PERCENT = 1.5;

/** Alineaciones horizontales soportadas para el texto de una historia */
export type StoryTextAlign = "left" | "center" | "right";

/** Ciclo ordenado de alineaciones al alternar desde la barra de herramientas */
export const STORY_TEXT_ALIGNMENTS: readonly StoryTextAlign[] = [
  "center",
  "left",
  "right",
] as const;

/** Alineación centrada por defecto (compatible con historias previas) */
export const DEFAULT_STORY_TEXT_ALIGN: StoryTextAlign = "center";

/** Rango ergonómico del tamaño de fuente en px (24px equivale a Tailwind text-2xl) */
export const STORY_TEXT_SIZE_MIN = 16;
export const STORY_TEXT_SIZE_MAX = 40;
export const DEFAULT_STORY_TEXT_SIZE = 24;
export const STORY_TEXT_SIZE_PAGE_STEP = 4;

/** Pasos de desplazamiento (en %) al mover el texto con el teclado */
export const STORY_KEYBOARD_STEP_PERCENT = 2;
export const STORY_KEYBOARD_FAST_STEP_PERCENT = 5;