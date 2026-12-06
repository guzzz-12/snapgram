import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DEFAULT_STORY_TEXT_POSITION,
  STORY_DRAG_THRESHOLD_PX,
  STORY_EDITOR_SAFE_MARGINS,
  STORY_KEYBOARD_FAST_STEP_PERCENT,
  STORY_KEYBOARD_STEP_PERCENT,
  type StoryAlignmentGuides,
  type StoryLayoutMetrics,
  type StorySafeMargins,
  type StoryTextPosition,
} from "@/types/storyTextPlacement";
import {
  clampStoryTextPosition,
  computePixelOffsetFromCenter,
  getMaxSafeDimensions,
  pointerDeltaToPosition,
  resolveDragPosition,
  truncateTextToMaxHeight,
} from "@/utils/storyTextPlacement";

interface DragSession {
  pointerId: number;
  source: "handle" | "textarea";
  startClientX: number;
  startClientY: number;
  startPosition: StoryTextPosition;
  canDragFromTextarea: boolean;
  hasExceededThreshold: boolean;
}

interface UseStoryTextPlacementParams {
  isOpen: boolean;
  storyTextContent: string;
  setStoryTextContent: (value: string) => void;
  disabled?: boolean;
  safeMargins?: StorySafeMargins;
}

const INITIAL_GUIDES: StoryAlignmentGuides = {
  verticalCenter: false,
  horizontalCenter: false,
};

const INITIAL_METRICS: StoryLayoutMetrics = {
  containerWidth: 0,
  containerHeight: 0,
  boxWidth: 0,
  boxHeight: 0,
};

const getElementSize = (element: HTMLElement): { width: number; height: number } => {
  const rect = element.getBoundingClientRect();
  return {
    width: rect.width > 0 ? rect.width : element.clientWidth,
    height: rect.height > 0 ? rect.height : element.clientHeight,
  };
};

const getTextareaBoxSize = (
  textarea: HTMLTextAreaElement,
  maxSafeHeight: number
): { width: number; height: number } => {
  const rect = textarea.getBoundingClientRect();
  const renderedWidth = rect.width > 0 ? rect.width : textarea.offsetWidth;
  const renderedHeight = rect.height > 0 ? rect.height : textarea.offsetHeight;
  const cappedScrollHeight =
    maxSafeHeight > 0
      ? Math.min(textarea.scrollHeight, maxSafeHeight)
      : textarea.scrollHeight;

  return {
    width: renderedWidth,
    height: Math.max(renderedHeight, cappedScrollHeight),
  };
};

export const useStoryTextPlacement = ({
  isOpen,
  storyTextContent,
  setStoryTextContent,
  disabled = false,
  safeMargins = STORY_EDITOR_SAFE_MARGINS,
}: UseStoryTextPlacementParams) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevTextRef = useRef("");
  const isPastedRef = useRef(false);
  const dragSessionRef = useRef<DragSession | null>(null);
  const textPositionRef = useRef<StoryTextPosition>({ ...DEFAULT_STORY_TEXT_POSITION });

  const [textPosition, setTextPosition] = useState<StoryTextPosition>({
    ...DEFAULT_STORY_TEXT_POSITION,
  });
  const [charLimitReached, setCharLimitReached] = useState(false);
  const [pasteRevision, setPasteRevision] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [alignmentGuides, setAlignmentGuides] =
    useState<StoryAlignmentGuides>(INITIAL_GUIDES);
  const [layoutMetrics, setLayoutMetrics] =
    useState<StoryLayoutMetrics>(INITIAL_METRICS);

  const updatePositionIfChanged = useCallback((next: StoryTextPosition) => {
    textPositionRef.current = next;
    setTextPosition((prev) => {
      if (Math.abs(prev.x - next.x) <= 0.01 && Math.abs(prev.y - next.y) <= 0.01) {
        return prev;
      }
      return next;
    });
  }, []);

  const updateMetricsIfChanged = useCallback((next: StoryLayoutMetrics) => {
    setLayoutMetrics((prev) => {
      if (
        prev.containerWidth === next.containerWidth &&
        prev.containerHeight === next.containerHeight &&
        prev.boxWidth === next.boxWidth &&
        prev.boxHeight === next.boxHeight
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const measureCurrentMetrics = useCallback((): StoryLayoutMetrics => {
    const container = containerRef.current;
    const textarea = textareaRef.current;

    if (!container || !textarea) {
      return INITIAL_METRICS;
    }

    const { width: containerWidth, height: containerHeight } =
      getElementSize(container);
    const { maxHeight: maxSafeHeight } = getMaxSafeDimensions(
      containerWidth,
      containerHeight,
      safeMargins
    );
    const { width: boxWidth, height: boxHeight } = getTextareaBoxSize(
      textarea,
      maxSafeHeight
    );

    return {
      containerWidth,
      containerHeight,
      boxWidth,
      boxHeight,
    };
  }, [safeMargins]);

  const syncLayoutAndClamp = useCallback(() => {
    if (!containerRef.current || !textareaRef.current) return;

    const metrics = measureCurrentMetrics();
    updateMetricsIfChanged(metrics);

    const clamped = clampStoryTextPosition(
      textPositionRef.current,
      metrics,
      safeMargins
    );
    updatePositionIfChanged(clamped);
  }, [measureCurrentMetrics, safeMargins, updateMetricsIfChanged, updatePositionIfChanged]);

  const resetPlacement = useCallback(() => {
    const centered = { ...DEFAULT_STORY_TEXT_POSITION };
    prevTextRef.current = "";
    isPastedRef.current = false;
    dragSessionRef.current = null;
    textPositionRef.current = centered;

    setTextPosition(centered);
    setCharLimitReached(false);
    setIsDragging(false);
    setIsFocused(false);
    setAlignmentGuides(INITIAL_GUIDES);
    setLayoutMetrics(INITIAL_METRICS);
  }, []);

  // Evaluar límite de caracteres, truncado al pegar y auto-clamp de posición antes del repintado
  useLayoutEffect(() => {
    if (!isOpen || !containerRef.current || !textareaRef.current) {
      return;
    }

    const container = containerRef.current;
    const textarea = textareaRef.current;
    const { width: containerWidth, height: containerHeight } =
      getElementSize(container);
    const { maxHeight: maxSafeHeight } = getMaxSafeDimensions(
      containerWidth,
      containerHeight,
      safeMargins
    );

    if (isPastedRef.current) {
      isPastedRef.current = false;

      const fittedText = truncateTextToMaxHeight(
        textarea,
        storyTextContent,
        maxSafeHeight
      );
      const reached = maxSafeHeight > 0 && textarea.scrollHeight >= maxSafeHeight;

      prevTextRef.current = fittedText;
      setCharLimitReached(reached);

      if (fittedText !== storyTextContent) {
        setStoryTextContent(fittedText);
        return;
      }
    } else {
      const reached = maxSafeHeight > 0 && textarea.scrollHeight >= maxSafeHeight;
      setCharLimitReached(reached);
      prevTextRef.current = storyTextContent;
    }

    syncLayoutAndClamp();
  }, [
    isOpen,
    storyTextContent,
    pasteRevision,
    safeMargins,
    setStoryTextContent,
    syncLayoutAndClamp,
  ]);

  // Observar redimensionamientos del lienzo o del textarea mientras el modal esté abierto
  useEffect(() => {
    if (!isOpen) {
      resetPlacement();
      return;
    }

    const container = containerRef.current;
    const textarea = textareaRef.current;
    if (!container || !textarea || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      syncLayoutAndClamp();
    });

    observer.observe(container);
    observer.observe(textarea);

    return () => {
      observer.disconnect();
    };
  }, [isOpen, resetPlacement, syncLayoutAndClamp]);

  const onChangeHandler = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      isPastedRef.current = false;

      if (
        charLimitReached &&
        e.target.value.length > prevTextRef.current.length
      ) {
        setStoryTextContent(prevTextRef.current);
        return;
      }

      setStoryTextContent(e.target.value);
    },
    [charLimitReached, setStoryTextContent]
  );

  const onPasteHandler = useCallback(
    (e: ClipboardEvent<HTMLTextAreaElement>) => {
      e.preventDefault();
      if (disabled) return;

      const text = e.clipboardData.getData("text/plain");
      isPastedRef.current = true;
      prevTextRef.current = text;
      setStoryTextContent(text);
      setPasteRevision((rev) => rev + 1);
    },
    [disabled, setStoryTextContent]
  );

  const onHandlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (typeof e.button === "number" && e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();

      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;
      e.currentTarget.setPointerCapture?.(pointerId);

      dragSessionRef.current = {
        pointerId,
        source: "handle",
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPosition: textPositionRef.current,
        canDragFromTextarea: true,
        hasExceededThreshold: true,
      };

      setIsDragging(true);
    },
    [disabled]
  );

  const onTextareaPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLTextAreaElement>) => {
      if (disabled) return;
      if (typeof e.button === "number" && e.button !== 0) return;

      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;
      const wasAlreadyFocused = document.activeElement === textareaRef.current;
      const canDragDirectly = !wasAlreadyFocused || storyTextContent.length === 0;

      dragSessionRef.current = {
        pointerId,
        source: "textarea",
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPosition: textPositionRef.current,
        canDragFromTextarea: canDragDirectly,
        hasExceededThreshold: false,
      };
    },
    [disabled, storyTextContent.length]
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const session = dragSessionRef.current;
      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;

      if (!session || session.pointerId !== pointerId) return;

      const deltaX = e.clientX - session.startClientX;
      const deltaY = e.clientY - session.startClientY;

      if (session.source === "textarea") {
        if (!session.canDragFromTextarea) return;

        if (!session.hasExceededThreshold) {
          if (Math.hypot(deltaX, deltaY) < STORY_DRAG_THRESHOLD_PX) {
            return;
          }

          session.hasExceededThreshold = true;
          e.currentTarget.setPointerCapture?.(pointerId);
          textareaRef.current?.blur();
          window.getSelection?.()?.removeAllRanges?.();
          setIsDragging(true);
        }
      }

      const metrics = measureCurrentMetrics();
      updateMetricsIfChanged(metrics);

      const candidate = pointerDeltaToPosition(
        session.startPosition,
        deltaX,
        deltaY,
        metrics.containerWidth,
        metrics.containerHeight
      );

      const { position: nextPos, guides } = resolveDragPosition(
        candidate,
        metrics,
        safeMargins
      );

      updatePositionIfChanged(nextPos);
      setAlignmentGuides(guides);
    },
    [measureCurrentMetrics, safeMargins, updateMetricsIfChanged, updatePositionIfChanged]
  );

  const finishPointerSession = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const session = dragSessionRef.current;
      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;

      if (!session || session.pointerId !== pointerId) return;

      if (session.hasExceededThreshold && e.currentTarget.hasPointerCapture?.(pointerId)) {
        e.currentTarget.releasePointerCapture?.(pointerId);
      }

      dragSessionRef.current = null;
      setIsDragging(false);
      setAlignmentGuides(INITIAL_GUIDES);
    },
    []
  );

  const onCanvasPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.target === containerRef.current && document.activeElement === textareaRef.current) {
        textareaRef.current?.blur();
      }
    },
    []
  );

  const onResetPosition = useCallback(() => {
    if (disabled) return;

    const metrics = measureCurrentMetrics();
    const centered = clampStoryTextPosition(
      DEFAULT_STORY_TEXT_POSITION,
      metrics,
      safeMargins
    );
    updatePositionIfChanged(centered);
  }, [disabled, measureCurrentMetrics, safeMargins, updatePositionIfChanged]);

  const onHandleKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;

      const step = e.shiftKey
        ? STORY_KEYBOARD_FAST_STEP_PERCENT
        : STORY_KEYBOARD_STEP_PERCENT;

      let candidate: StoryTextPosition | null = null;

      switch (e.key) {
        case "ArrowLeft":
          candidate = {
            x: textPositionRef.current.x - step,
            y: textPositionRef.current.y,
          };
          break;
        case "ArrowRight":
          candidate = {
            x: textPositionRef.current.x + step,
            y: textPositionRef.current.y,
          };
          break;
        case "ArrowUp":
          candidate = {
            x: textPositionRef.current.x,
            y: textPositionRef.current.y - step,
          };
          break;
        case "ArrowDown":
          candidate = {
            x: textPositionRef.current.x,
            y: textPositionRef.current.y + step,
          };
          break;
        case "Home":
          candidate = { ...DEFAULT_STORY_TEXT_POSITION };
          break;
        default:
          return;
      }

      e.preventDefault();
      e.stopPropagation();

      const metrics = measureCurrentMetrics();
      const clamped = clampStoryTextPosition(candidate, metrics, safeMargins);
      updatePositionIfChanged(clamped);
    },
    [disabled, measureCurrentMetrics, safeMargins, updatePositionIfChanged]
  );

  const maxSafeDimensions = useMemo(
    () =>
      getMaxSafeDimensions(
        layoutMetrics.containerWidth,
        layoutMetrics.containerHeight,
        safeMargins
      ),
    [layoutMetrics.containerWidth, layoutMetrics.containerHeight, safeMargins]
  );

  const pixelOffset = useMemo(
    () =>
      computePixelOffsetFromCenter(
        textPosition,
        layoutMetrics.containerWidth,
        layoutMetrics.containerHeight
      ),
    [textPosition, layoutMetrics.containerWidth, layoutMetrics.containerHeight]
  );

  return {
    containerRef,
    textareaRef,
    textPosition,
    pixelOffset,
    maxSafeHeight: maxSafeDimensions.maxHeight,
    layoutMetrics,
    safeMargins,
    isDragging,
    isFocused,
    alignmentGuides,
    setIsFocused,
    resetPlacement,
    onChangeHandler,
    onPasteHandler,
    onCanvasPointerDown,
    onTextareaPointerDown,
    onHandlePointerDown,
    onPointerMove,
    onPointerUp: finishPointerSession,
    onPointerCancel: finishPointerSession,
    onHandleKeyDown,
    onResetPosition,
  };
};