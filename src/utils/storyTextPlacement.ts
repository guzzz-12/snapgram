import {
  DEFAULT_STORY_TEXT_ALIGN,
  DEFAULT_STORY_TEXT_POSITION,
  DEFAULT_STORY_TEXT_SIZE,
  STORY_CENTER_SNAP_TOLERANCE_PERCENT,
  STORY_EDITOR_SAFE_MARGINS,
  STORY_TEXT_ALIGNMENTS,
  STORY_TEXT_SIZE_MAX,
  STORY_TEXT_SIZE_MIN,
  type StoryAlignmentGuides,
  type StoryLayoutMetrics,
  type StorySafeMargins,
  type StoryTextAlign,
  type StoryTextPosition,
} from "@/types/storyTextPlacement";

const clampNumber = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max);
};

/** Redondea una coordenada porcentual a 2 decimales para evitar ruido de punto flotante */
export const roundPositionCoordinate = (value: number): number => {
  return Math.round(value * 100) / 100;
};

/**
 * Normaliza una posición parcial o indefinida devolviendo siempre coordenadas
 * finitas dentro de [0, 100], con fallback a { x: 50, y: 50 }.
 */
export const resolveStoryTextPosition = (
  position?: Partial<StoryTextPosition> | null
): StoryTextPosition => {
  if (!position || typeof position !== "object") {
    return { ...DEFAULT_STORY_TEXT_POSITION };
  }

  const isValidX = typeof position.x === "number" && Number.isFinite(position.x);
  const isValidY = typeof position.y === "number" && Number.isFinite(position.y);

  return {
    x: isValidX
      ? roundPositionCoordinate(clampNumber(position.x!, 0, 100))
      : DEFAULT_STORY_TEXT_POSITION.x,
    y: isValidY
      ? roundPositionCoordinate(clampNumber(position.y!, 0, 100))
      : DEFAULT_STORY_TEXT_POSITION.y,
  };
};

/**
 * Parsea de forma segura un valor desconocido (JSON string u objeto) en un StoryTextPosition válido.
 */
export const parseStoryTextPosition = (raw: unknown): StoryTextPosition => {
  if (!raw) {
    return { ...DEFAULT_STORY_TEXT_POSITION };
  }

  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return resolveStoryTextPosition(parsed as Partial<StoryTextPosition>);
      }
    } catch {
      return { ...DEFAULT_STORY_TEXT_POSITION };
    }

    return { ...DEFAULT_STORY_TEXT_POSITION };
  }

  if (typeof raw === "object") {
    return resolveStoryTextPosition(raw as Partial<StoryTextPosition>);
  }

  return { ...DEFAULT_STORY_TEXT_POSITION };
};

/** Calcula el ancho y alto máximos disponibles dentro de los márgenes seguros */
export const getMaxSafeDimensions = (
  containerWidth: number,
  containerHeight: number,
  margins: StorySafeMargins = STORY_EDITOR_SAFE_MARGINS
): { maxWidth: number; maxHeight: number } => {
  return {
    maxWidth: Math.max(0, containerWidth - margins.left - margins.right),
    maxHeight: Math.max(0, containerHeight - margins.top - margins.bottom),
  };
};

/**
 * Restringe la posición porcentual { x, y } del centro de la caja de texto para que
 * ninguno de sus cuatro bordes desborde los márgenes seguros del contenedor.
 */
export const clampStoryTextPosition = (
  position: StoryTextPosition,
  metrics: StoryLayoutMetrics,
  margins: StorySafeMargins = STORY_EDITOR_SAFE_MARGINS
): StoryTextPosition => {
  const safePosition = resolveStoryTextPosition(position);
  const { containerWidth, containerHeight, boxWidth, boxHeight } = metrics;
  const { maxWidth, maxHeight } = getMaxSafeDimensions(
    containerWidth,
    containerHeight,
    margins
  );

  let nextX = safePosition.x;
  let nextY = safePosition.y;

  if (containerWidth > 0) {
    const effectiveWidth = clampNumber(Math.max(0, boxWidth), 0, maxWidth);
    const minCenterX = margins.left + effectiveWidth / 2;
    const maxCenterX = containerWidth - margins.right - effectiveWidth / 2;
    const desiredCenterX = (safePosition.x / 100) * containerWidth;

    const clampedCenterX =
      minCenterX >= maxCenterX
        ? (margins.left + (containerWidth - margins.right)) / 2
        : clampNumber(desiredCenterX, minCenterX, maxCenterX);

    nextX = roundPositionCoordinate((clampedCenterX / containerWidth) * 100);
  }

  if (containerHeight > 0) {
    const effectiveHeight = clampNumber(Math.max(0, boxHeight), 0, maxHeight);
    const minCenterY = margins.top + effectiveHeight / 2;
    const maxCenterY = containerHeight - margins.bottom - effectiveHeight / 2;
    const desiredCenterY = (safePosition.y / 100) * containerHeight;

    const clampedCenterY =
      minCenterY >= maxCenterY
        ? (margins.top + (containerHeight - margins.bottom)) / 2
        : clampNumber(desiredCenterY, minCenterY, maxCenterY);

    nextY = roundPositionCoordinate((clampedCenterY / containerHeight) * 100);
  }

  return {
    x: clampNumber(nextX, 0, 100),
    y: clampNumber(nextY, 0, 100),
  };
};

/** Convierte un desplazamiento de puntero en píxeles (deltaX, deltaY) a coordenadas en % */
export const pointerDeltaToPosition = (
  startPosition: StoryTextPosition,
  deltaX: number,
  deltaY: number,
  containerWidth: number,
  containerHeight: number
): StoryTextPosition => {
  return {
    x:
      containerWidth > 0
        ? startPosition.x + (deltaX / containerWidth) * 100
        : startPosition.x,
    y:
      containerHeight > 0
        ? startPosition.y + (deltaY / containerHeight) * 100
        : startPosition.y,
  };
};

/**
 * Aplica imán (snap) suave al 50% en ambos ejes seguido de clampStoryTextPosition,
 * activando las guías centrales solo cuando la posición resultante coincide con el eje central.
 */
export const resolveDragPosition = (
  candidatePosition: StoryTextPosition,
  metrics: StoryLayoutMetrics,
  margins: StorySafeMargins = STORY_EDITOR_SAFE_MARGINS,
  snapTolerancePercent: number = STORY_CENTER_SNAP_TOLERANCE_PERCENT
): { position: StoryTextPosition; guides: StoryAlignmentGuides } => {
  const snappedCandidate: StoryTextPosition = {
    x:
      Math.abs(candidatePosition.x - 50) <= snapTolerancePercent
        ? 50
        : candidatePosition.x,
    y:
      Math.abs(candidatePosition.y - 50) <= snapTolerancePercent
        ? 50
        : candidatePosition.y,
  };

  const clamped = clampStoryTextPosition(snappedCandidate, metrics, margins);

  return {
    position: clamped,
    guides: {
      verticalCenter: Math.abs(clamped.x - 50) <= 0.05,
      horizontalCenter: Math.abs(clamped.y - 50) <= 0.05,
    },
  };
};

/**
 * Convierte coordenadas porcentuales { x, y } en el desplazamiento en píxeles
 * respecto al centro (50%, 50%) del contenedor para usar en translate3d.
 */
export const computePixelOffsetFromCenter = (
  position: StoryTextPosition,
  containerWidth: number,
  containerHeight: number
): { x: number; y: number } => {
  return {
    x: containerWidth > 0 ? ((position.x - 50) / 100) * containerWidth : 0,
    y: containerHeight > 0 ? ((position.y - 50) / 100) * containerHeight : 0,
  };
};

/**
 * Normaliza un tamaño de fuente (número o cadena numérica) dentro del rango
 * ergonómico [STORY_TEXT_SIZE_MIN, STORY_TEXT_SIZE_MAX], con fallback a 24px.
 */
export const resolveStoryTextSize = (size?: unknown): number => {
  if (typeof size === "number" && Number.isFinite(size)) {
    return Math.round(clampNumber(size, STORY_TEXT_SIZE_MIN, STORY_TEXT_SIZE_MAX));
  }

  if (typeof size === "string" && size.trim().length > 0) {
    const parsed = Number(size.trim());
    if (Number.isFinite(parsed)) {
      return Math.round(clampNumber(parsed, STORY_TEXT_SIZE_MIN, STORY_TEXT_SIZE_MAX));
    }
  }

  return DEFAULT_STORY_TEXT_SIZE;
};

/**
 * Normaliza la alineación horizontal del texto, con fallback seguro a "center".
 */
export const resolveStoryTextAlign = (align?: unknown): StoryTextAlign => {
  if (
    typeof align === "string" &&
    (STORY_TEXT_ALIGNMENTS as readonly string[]).includes(align)
  ) {
    return align as StoryTextAlign;
  }

  return DEFAULT_STORY_TEXT_ALIGN;
};

/**
 * Inserta texto pegado desde la posición actual del caret (o reemplazando únicamente
 * el rango seleccionado [selectionStart, selectionEnd]) sin sobrescribir el resto del
 * texto existente. Si el resultado desborda maxSafeHeight, recorta únicamente el tramo
 * pegado con búsqueda binaria O(log N) sobre puntos de código Unicode.
 */
export const fitPastedTextAtSelection = (
  textarea: HTMLTextAreaElement,
  currentText: string,
  pastedText: string,
  selectionStart: number,
  selectionEnd: number,
  maxSafeHeight: number
): { text: string; caretPosition: number } => {
  const safeStart = clampNumber(selectionStart, 0, currentText.length);
  const safeEnd = clampNumber(selectionEnd, safeStart, currentText.length);
  const before = currentText.slice(0, safeStart);
  const after = currentText.slice(safeEnd);

  if (maxSafeHeight <= 0) {
    textarea.value = "";
    return { text: "", caretPosition: 0 };
  }

  const fullCandidate = `${before}${pastedText}${after}`;
  textarea.value = fullCandidate;
  if (textarea.scrollHeight < maxSafeHeight) {
    return {
      text: fullCandidate,
      caretPosition: before.length + pastedText.length,
    };
  }

  // Verificar si el texto base sin la porción pegada todavía cabe en el área segura
  const baseWithoutPaste = `${before}${after}`;
  textarea.value = baseWithoutPaste;
  if (textarea.scrollHeight >= maxSafeHeight) {
    // Si el texto previo ya estaba al límite, preservarlo intacto sin perder caracteres
    textarea.value = currentText;
    return {
      text: currentText,
      caretPosition: safeEnd,
    };
  }

  const pastedCodePoints = Array.from(pastedText);
  let low = 0;
  let high = pastedCodePoints.length - 1;
  let bestLength = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const partialPaste = pastedCodePoints.slice(0, mid).join("");
    textarea.value = `${before}${partialPaste}${after}`;

    if (textarea.scrollHeight < maxSafeHeight) {
      bestLength = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const fittedPaste = pastedCodePoints.slice(0, bestLength).join("");
  const finalText = `${before}${fittedPaste}${after}`;
  textarea.value = finalText;

  return {
    text: finalText,
    caretPosition: before.length + fittedPaste.length,
  };
};

/**
 * Encuentra mediante búsqueda binaria el mayor tamaño de fuente entero dentro de
 * [minFittingSize, targetSize] que no desborda maxSafeHeight, evitando recortar o
 * eliminar texto del usuario al escalar hacia arriba.
 */
export const findMaxFittingFontSize = (
  textarea: HTMLTextAreaElement,
  minFittingSize: number,
  targetSize: number,
  maxSafeHeight: number
): number => {
  const safeMin = resolveStoryTextSize(minFittingSize);
  const safeTarget = resolveStoryTextSize(targetSize);

  if (maxSafeHeight <= 0 || safeTarget <= safeMin) {
    return safeTarget;
  }

  textarea.style.fontSize = `${safeTarget}px`;
  if (textarea.scrollHeight <= maxSafeHeight) {
    return safeTarget;
  }

  let low = safeMin;
  let high = safeTarget - 1;
  let bestSize = safeMin;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    textarea.style.fontSize = `${mid}px`;

    if (textarea.scrollHeight <= maxSafeHeight) {
      bestSize = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  textarea.style.fontSize = `${bestSize}px`;
  return bestSize;
};

/**
 * Recorta el texto mediante búsqueda binaria O(log N) sobre puntos de código Unicode
 * (preservando emojis compuestos) hasta que scrollHeight sea estrictamente menor a maxSafeHeight.
 */
export const truncateTextToMaxHeight = (
  textarea: HTMLTextAreaElement,
  text: string,
  maxSafeHeight: number
): string => {
  if (!text || maxSafeHeight <= 0) {
    textarea.value = "";
    return "";
  }

  textarea.value = text;
  if (textarea.scrollHeight < maxSafeHeight) {
    return text;
  }

  const codePoints = Array.from(text);
  let low = 0;
  let high = codePoints.length - 1;
  let bestLength = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    textarea.value = codePoints.slice(0, mid).join("");

    if (textarea.scrollHeight < maxSafeHeight) {
      bestLength = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const truncated = codePoints.slice(0, bestLength).join("");
  textarea.value = truncated;
  return truncated;
};