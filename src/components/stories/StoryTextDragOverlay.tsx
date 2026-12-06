import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { GripHorizontal } from "lucide-react";
import type {
  StoryAlignmentGuides,
  StoryLayoutMetrics,
  StorySafeMargins,
} from "@/types/storyTextPlacement";

interface Props {
  hasText: boolean;
  disabled: boolean;
  isDragging: boolean;
  pixelOffset: { x: number; y: number };
  layoutMetrics: StoryLayoutMetrics;
  safeMargins: StorySafeMargins;
  alignmentGuides: StoryAlignmentGuides;
  onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  onDoubleClick: () => void;
}

const HANDLE_GAP_PX = 20;
const HANDLE_HORIZONTAL_PADDING_PX = 36;

const StoryTextDragOverlay = ({
  hasText,
  disabled,
  isDragging,
  pixelOffset,
  layoutMetrics,
  safeMargins,
  alignmentGuides,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onKeyDown,
  onDoubleClick,
}: Props) => {
  const showHandle = !disabled && (hasText || isDragging);

  const { containerWidth, containerHeight, boxHeight } = layoutMetrics;

  // Si el texto se acerca al margen superior, colocar la píldora debajo de la caja
  const textTopEdge =
    containerHeight > 0
      ? containerHeight / 2 + pixelOffset.y - boxHeight / 2
      : safeMargins.top + 40;

  const placeBelow = textTopEdge < safeMargins.top + 32;
  const rawHandleOffsetY = placeBelow
    ? pixelOffset.y + boxHeight / 2 + HANDLE_GAP_PX
    : pixelOffset.y - boxHeight / 2 - HANDLE_GAP_PX;

  const maxAbsOffsetX =
    containerWidth > 0
      ? Math.max(0, containerWidth / 2 - safeMargins.left - HANDLE_HORIZONTAL_PADDING_PX)
      : 0;

  const handleOffsetX =
    containerWidth > 0
      ? Math.min(Math.max(pixelOffset.x, -maxAbsOffsetX), maxAbsOffsetX)
      : 0;

  return (
    <>
      {isDragging && (
        <>
          <div
            data-testid="story-safe-zone-guide"
            aria-hidden="true"
            style={{
              top: `${safeMargins.top}px`,
              right: `${safeMargins.right}px`,
              bottom: `${safeMargins.bottom}px`,
              left: `${safeMargins.left}px`,
            }}
            className="absolute border border-dashed border-white/40 rounded-md pointer-events-none z-[4]"
          />

          {alignmentGuides.verticalCenter && (
            <div
              data-testid="story-guide-vertical-center"
              aria-hidden="true"
              style={{
                top: `${safeMargins.top}px`,
                bottom: `${safeMargins.bottom}px`,
              }}
              className="absolute left-1/2 -translate-x-1/2 w-px bg-white/75 pointer-events-none z-[4]"
            />
          )}

          {alignmentGuides.horizontalCenter && (
            <div
              data-testid="story-guide-horizontal-center"
              aria-hidden="true"
              style={{
                left: `${safeMargins.left}px`,
                right: `${safeMargins.right}px`,
              }}
              className="absolute top-1/2 -translate-y-1/2 h-px bg-white/75 pointer-events-none z-[4]"
            />
          )}
        </>
      )}

      {showHandle && (
        <button
          type="button"
          title="Arrastra para mover el texto (doble clic para centrar)"
          style={{
            transform: `translate3d(calc(-50% + ${handleOffsetX}px), calc(-50% + ${rawHandleOffsetY}px), 0)`,
          }}
          className="absolute left-1/2 top-1/2 flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-white bg-black/55 hover:bg-black/75 backdrop-blur-xs border border-white/25 shadow-md touch-none select-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white z-20"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onKeyDown={onKeyDown}
          onDoubleClick={onDoubleClick}
        >
          <GripHorizontal className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">Mover texto</span>
        </button>
      )}
    </>
  );
};

export default StoryTextDragOverlay;