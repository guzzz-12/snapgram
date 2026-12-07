import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  STORY_TEXT_SIZE_MAX,
  STORY_TEXT_SIZE_MIN,
  STORY_TEXT_SIZE_PAGE_STEP,
} from "@/types/storyTextPlacement";
import { cn } from "@/lib/utils";

interface Props {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  isTextDragging?: boolean;
  onChange: (nextSize: number) => void;
}

const clampValue = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max);
};

const StoryTextSizeSlider = ({
  value,
  min = STORY_TEXT_SIZE_MIN,
  max = STORY_TEXT_SIZE_MAX,
  disabled = false,
  isTextDragging = false,
  onChange,
}: Props) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [isAdjusting, setIsAdjusting] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const percentage =
    max > min ? ((clampValue(value, min, max) - min) / (max - min)) * 100 : 0;

  const updateValueFromClientY = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      if (rect.height <= 0) return;

      // Arriba = tamaño máximo, abajo = tamaño mínimo
      const ratioFromBottom = clampValue(
        (rect.bottom - clientY) / rect.height,
        0,
        1
      );
      const nextValue = Math.round(min + ratioFromBottom * (max - min));

      if (nextValue !== value) {
        onChange(nextValue);
      }
    },
    [max, min, onChange, value]
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (typeof e.button === "number" && e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();

      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;
      activePointerIdRef.current = pointerId;
      e.currentTarget.setPointerCapture?.(pointerId);
      setIsAdjusting(true);
      updateValueFromClientY(e.clientY);
    },
    [disabled, updateValueFromClientY]
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;
      if (activePointerIdRef.current !== pointerId) return;

      e.stopPropagation();
      updateValueFromClientY(e.clientY);
    },
    [updateValueFromClientY]
  );

  const finishInteraction = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const pointerId = typeof e.pointerId === "number" ? e.pointerId : 1;
    if (activePointerIdRef.current !== pointerId) return;

    if (e.currentTarget.hasPointerCapture?.(pointerId)) {
      e.currentTarget.releasePointerCapture?.(pointerId);
    }

    activePointerIdRef.current = null;
    setIsAdjusting(false);
  }, []);

  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;

      let nextValue: number | null = null;

      switch (e.key) {
        case "ArrowUp":
        case "ArrowRight":
          nextValue = clampValue(value + 1, min, max);
          break;
        case "ArrowDown":
        case "ArrowLeft":
          nextValue = clampValue(value - 1, min, max);
          break;
        case "PageUp":
          nextValue = clampValue(value + STORY_TEXT_SIZE_PAGE_STEP, min, max);
          break;
        case "PageDown":
          nextValue = clampValue(value - STORY_TEXT_SIZE_PAGE_STEP, min, max);
          break;
        case "Home":
          nextValue = min;
          break;
        case "End":
          nextValue = max;
          break;
        default:
          return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (nextValue !== value) {
        onChange(nextValue);
      }
    },
    [disabled, max, min, onChange, value]
  );

  return (
    <div
      data-testid="story-text-size-slider-container"
      className={cn(
        "absolute left-2.5 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 z-20 select-none transition-opacity",
        isTextDragging ? "opacity-25 pointer-events-none" : "opacity-100",
        disabled && "opacity-50 pointer-events-none"
      )}
    >
      <span
        aria-hidden="true"
        className="text-sm font-bold leading-none text-white/90 text-shadow-xs"
      >
        A
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Tamaño del texto"
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value}px`}
        aria-disabled={disabled}
        className="relative flex justify-center items-center w-6 h-44 py-1 touch-none cursor-ns-resize focus-visible:outline-none group"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={finishInteraction}
        onKeyDown={onKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      >
        {/* Pista translúcida */}
        <div className="relative w-1.5 h-full rounded-full bg-black/45 backdrop-blur-xs border border-white/25 overflow-hidden group-focus-visible:ring-2 group-focus-visible:ring-white">
          <div
            style={{ height: `${percentage}%` }}
            className="absolute bottom-0 left-0 w-full rounded-full bg-white"
          />
        </div>

        {/* Pulgar del slider */}
        <div
          style={{ bottom: `calc(${percentage}% - 8px)` }}
          className={cn(
            "absolute left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white shadow-md border border-black/20 transition-transform",
            isAdjusting && "scale-115"
          )}
        />

        {/* Indicador flotante del tamaño actual en px */}
        {(isAdjusting || isFocused) && (
          <span
            data-testid="story-text-size-badge"
            style={{ bottom: `calc(${percentage}% - 12px)` }}
            className="absolute left-full ml-2 px-2 py-0.5 rounded-full text-xs font-medium text-white bg-black/75 backdrop-blur-xs border border-white/20 whitespace-nowrap pointer-events-none shadow-sm"
          >
            {value}px
          </span>
        )}
      </div>

      <span
        aria-hidden="true"
        className="text-[10px] font-semibold leading-none text-white/80 text-shadow-xs"
      >
        A
      </span>
    </div>
  );
};

export default StoryTextSizeSlider;
