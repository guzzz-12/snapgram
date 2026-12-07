import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Expand,
  Image,
  Minimize,
  Palette,
  Plus,
  TypeOutline,
} from "lucide-react";
import StoryColorPicker, { COLORS } from "./StoryColorPicker";
import StoryTextDragOverlay from "./StoryTextDragOverlay";
import StoryTextSizeSlider from "./StoryTextSizeSlider";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
} from "../ui/dialog";
import { Textarea } from "../ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { useCreateStory } from "@/services/stories";
import useImagePicker from "@/hooks/useImagePicker";
import { useCreatePublicationModal } from "@/hooks/useCreatePublicationModal";
import { useStoryTextPlacement } from "@/hooks/useStoryTextPlacement";
import {
  DEFAULT_STORY_TEXT_ALIGN,
  DEFAULT_STORY_TEXT_SIZE,
  STORY_TEXT_ALIGNMENTS,
  type StoryTextAlign,
} from "@/types/storyTextPlacement";
import { cn } from "@/lib/utils";

const TEXT_BG_COLORS: ("transparent" | "#fff" | "#000")[] = [
  "transparent",
  "#fff",
  "#000",
];

const TEXT_ALIGN_LABELS: Record<StoryTextAlign, string> = {
  left: "Izquierda",
  center: "Centrada",
  right: "Derecha",
};

const CreateStoryModal = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [storyTextContent, setStoryTextContent] = useState("");
  const [storyTextColor, setStoryTextColor] = useState<"#fff" | "#000">("#fff");
  const [storyTextBgColor, setStoryTextBgColor] = useState<
    "transparent" | "#fff" | "#000"
  >(TEXT_BG_COLORS[0]);
  const [storyTextSize, setStoryTextSize] = useState<number>(
    DEFAULT_STORY_TEXT_SIZE
  );
  const [storyTextAlign, setStoryTextAlign] = useState<StoryTextAlign>(
    DEFAULT_STORY_TEXT_ALIGN
  );
  const [selectdBgColor, setSelectedBgColor] = useState<{
    name: string;
    value: string;
  }>(COLORS[0]);
  const [imageSize, setImageSize] = useState<"cover" | "contain">("cover");

  const {
    selectedImageFiles,
    selectedImagePreviews,
    setSelectedImageFiles,
    setSelectedImagePreviews,
    onImagePickHandler,
  } = useImagePicker({ fileInputRef });

  const { open: isOpen, publicationType, setOpen } = useCreatePublicationModal();
  const isStoryModalOpen = isOpen && publicationType === "story";

  const {
    containerRef,
    textareaRef,
    textPosition,
    pixelOffset,
    maxSafeHeight,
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
    onPointerUp,
    onPointerCancel,
    onHandleKeyDown,
    onResetPosition,
  } = useStoryTextPlacement({
    isOpen: isStoryModalOpen,
    storyTextContent,
    setStoryTextContent,
    storyTextSize,
    onStoryTextSizeChange: setStoryTextSize,
    storyTextAlign,
  });

  // Limpiar todo el estado del creador al cerrar el modal
  useEffect(() => {
    if (!isStoryModalOpen) {
      setStoryTextContent("");
      setStoryTextColor("#fff");
      setStoryTextBgColor(TEXT_BG_COLORS[0]);
      setStoryTextSize(DEFAULT_STORY_TEXT_SIZE);
      setStoryTextAlign(DEFAULT_STORY_TEXT_ALIGN);
      setSelectedBgColor(COLORS[0]);
      setImageSize("cover");
      setSelectedImageFiles([]);
      setSelectedImagePreviews([]);
      resetPlacement();

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [
    isStoryModalOpen,
    resetPlacement,
    setSelectedImageFiles,
    setSelectedImagePreviews,
  ]);

  // Alternar el color de fondo del texto (transparente, blanco o negro)
  const toggleTextBgColor = () => {
    const index = TEXT_BG_COLORS.indexOf(storyTextBgColor);
    if (index === -1) return;

    const nextIndex = index + 1 === TEXT_BG_COLORS.length ? 0 : index + 1;
    setStoryTextBgColor(TEXT_BG_COLORS[nextIndex]);
  };

  // Alternar la alineación horizontal del texto (centrada -> izquierda -> derecha)
  const toggleTextAlign = () => {
    const index = STORY_TEXT_ALIGNMENTS.indexOf(storyTextAlign);
    if (index === -1) return;

    const nextIndex = index + 1 === STORY_TEXT_ALIGNMENTS.length ? 0 : index + 1;
    setStoryTextAlign(STORY_TEXT_ALIGNMENTS[nextIndex]);
  };

  // Crear la historia
  const { createStory, isLoading } = useCreateStory({
    storyTextContent,
    selectedImageFiles,
    selectdBgColor,
    storyTextColor,
    storyTextBgColor,
    imageSize,
    storyTextPosition: textPosition,
    storyTextSize,
    storyTextAlign,
  });

  return (
    <Dialog
      open={isStoryModalOpen}
      onOpenChange={() => {
        if (isLoading) return;
        setOpen({ open: false, publicationType: null });
      }}
    >
      <DialogOverlay className="bg-black/80 backdrop-blur-sm" />

      <DialogContent className="flex flex-col justify-start w-auto h-[95vh] p-0 aspect-[1/1.7] rounded-lg bg-transparent text-white border-none shadow-none [&>button]:hidden overflow-hidden">
        <DialogTitle className="sr-only">Crear historia</DialogTitle>

        <DialogHeader className="absolute top-0 left-0 w-full p-4 bg-linear-to-b from-black to-transparent z-10">
          <div className="relative w-full py-1">
            <DialogClose asChild>
              <Button
                type="button"
                className="absolute top-[50%] left-0 translate-y-[-50%] hover:bg-transparent cursor-pointer"
                variant="ghost"
                size="icon"
                disabled={isLoading}
              >
                <ArrowLeft className="size-6 shrink-0 text-white stroke-2" aria-hidden />
                <span className="sr-only">Cancelar</span>
              </Button>
            </DialogClose>

            <p className="w-full text-xl text-white text-center">Crear historia</p>
          </div>
        </DialogHeader>

        <div
          ref={containerRef}
          data-testid="story-canvas"
          style={{
            backgroundColor: selectdBgColor.value,
            backgroundImage: selectedImagePreviews[0]
              ? `url(${selectedImagePreviews[0]})`
              : undefined,
            backgroundPosition: "center",
            backgroundSize: imageSize,
            backgroundRepeat: "no-repeat",
          }}
          className="relative flex justify-center items-center w-full h-full grow p-0 rounded-md overflow-hidden"
          onPointerDown={onCanvasPointerDown}
        >
          {selectedImagePreviews[0] && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-black overflow-hidden pointer-events-none z-0"
            >
              {/* Fondo desenfocado y atenuado para áreas fuera de la imagen */}
              <div
                style={{
                  backgroundImage: `url(${selectedImagePreviews[0]})`,
                }}
                className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-125 blur-2xl brightness-50"
              />

              {/* Imagen real de la historia */}
              <div
                style={{
                  backgroundImage: `url(${selectedImagePreviews[0]})`,
                  backgroundSize: imageSize,
                }}
                className="absolute inset-0 bg-center bg-no-repeat"
              />
            </div>
          )}

          <StoryTextDragOverlay
            hasText={storyTextContent.length > 0}
            disabled={isLoading}
            isDragging={isDragging}
            pixelOffset={pixelOffset}
            layoutMetrics={layoutMetrics}
            safeMargins={safeMargins}
            alignmentGuides={alignmentGuides}
            onPointerDown={onHandlePointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onKeyDown={onHandleKeyDown}
            onDoubleClick={onResetPosition}
          />

          <Textarea
            ref={textareaRef}
            data-position-x={textPosition.x}
            data-position-y={textPosition.y}
            data-text-size={storyTextSize}
            data-text-align={storyTextAlign}
            style={{
              color: storyTextColor,
              backgroundColor: storyTextBgColor,
              fontSize: `${storyTextSize}px`,
              textAlign: storyTextAlign,
              maxHeight: maxSafeHeight > 0 ? `${maxSafeHeight}px` : "100%",
              transform: `translate3d(${pixelOffset.x}px, ${pixelOffset.y}px, 0)`,
            }}
            className={cn(
              "flex justify-center items-center w-[auto] max-w-[calc(100%-2.5rem)] min-h-0 p-0! leading-tight text-shadow-lg font-semibold resize-none bg-transparent shadow-none border-none [overflow-wrap:anywhere] overflow-y-hidden focus:outline-none focus:border-none focus-visible:outline-none focus-visible:ring-0 placeholder:text-white scrollbar scrollbar-track-transparent scrollbar-thumb-transparent z-[5]",
              isDragging
                ? "cursor-grabbing select-none touch-none ring-1 ring-white/60"
                : !isFocused && !isLoading
                  ? "cursor-grab touch-none"
                  : "cursor-text"
            )}
            placeholder="¿Qué estás pensando?"
            rows={1}
            disabled={isLoading}
            value={storyTextContent}
            onChange={onChangeHandler}
            onPaste={onPasteHandler}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onPointerDown={onTextareaPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        </div>

        <StoryTextSizeSlider
          value={storyTextSize}
          disabled={isLoading}
          isTextDragging={isDragging}
          onChange={setStoryTextSize}
        />

        <div className="absolute left-0 bottom-0 flex flex-col gap-3 w-full p-4 bg-linear-to-t from-black to-transparent z-10">
          {selectedImageFiles[0] && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="absolute top-0 left-4 -translate-y-[100%] p-2 rounded-full text-white bg-black/30 cursor-pointer z-10"
                  onClick={() =>
                    setImageSize(imageSize === "contain" ? "cover" : "contain")
                  }
                >
                  {imageSize === "contain" && (
                    <Expand className="size-6 stroke-1" aria-hidden />
                  )}

                  {imageSize === "cover" && (
                    <Minimize className="size-6 stroke-1" aria-hidden />
                  )}

                  <span className="sr-only">
                    {imageSize === "contain" ? "Expandir imagen" : "Contraer imagen"}
                  </span>
                </button>
              </TooltipTrigger>

              <TooltipContent>
                <span>
                  {imageSize === "contain" ? "Expandir imagen" : "Contraer imagen"}
                </span>
              </TooltipContent>
            </Tooltip>
          )}

          <div className="flex justify-between gap-4 w-full">
            <StoryColorPicker onSelect={(color) => setSelectedBgColor(color)} />

            <div className="flex items-center gap-1.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    className="flex justify-center items-center gap-1 w-8 h-8 rounded-full text-neutral-900 bg-white hover:bg-neutral-100 cursor-pointer"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Image className="size-5 text-neutral-600" aria-hidden />
                    <span className="sr-only">Seleccionar Imagen</span>
                  </Button>
                </TooltipTrigger>

                <TooltipContent>
                  <p>Seleccionar imagen</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    data-align={storyTextAlign}
                    className="flex justify-center items-center gap-1 w-8 h-8 rounded-full text-neutral-900 bg-white hover:bg-neutral-100 cursor-pointer"
                    size="icon"
                    disabled={isLoading}
                    onClick={toggleTextAlign}
                  >
                    {storyTextAlign === "left" && (
                      <AlignLeft className="size-5 text-neutral-600" aria-hidden />
                    )}
                    {storyTextAlign === "center" && (
                      <AlignCenter className="size-5 text-neutral-600" aria-hidden />
                    )}
                    {storyTextAlign === "right" && (
                      <AlignRight className="size-5 text-neutral-600" aria-hidden />
                    )}
                    <span className="sr-only">Cambiar alineación del texto</span>
                  </Button>
                </TooltipTrigger>

                <TooltipContent>
                  <p>Alineación: {TEXT_ALIGN_LABELS[storyTextAlign]}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    className="flex justify-center items-center gap-1 w-8 h-8 rounded-full text-neutral-900 bg-white hover:bg-neutral-100 cursor-pointer"
                    size="icon"
                    onClick={() => {
                      setStoryTextColor(storyTextColor === "#fff" ? "#000" : "#fff");
                    }}
                  >
                    <TypeOutline className="size-5 text-neutral-600" aria-hidden />
                    <span className="sr-only">Cambiar color del texto</span>
                  </Button>
                </TooltipTrigger>

                <TooltipContent>
                  <p>Cambiar color del texto</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    className="flex justify-center items-center gap-1 w-8 h-8 rounded-full text-neutral-900 bg-white hover:bg-neutral-100 cursor-pointer"
                    size="icon"
                    onClick={toggleTextBgColor}
                  >
                    <Palette className="size-5 text-neutral-600" aria-hidden />
                    <span className="sr-only">Cambiar color del fondo del texto</span>
                  </Button>
                </TooltipTrigger>

                <TooltipContent>
                  <p>Cambiar color del fondo del texto</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          <Button
            type="button"
            className="gap-1 text-base font-light bg-[#4F39F6] hover:bg-[#331fcf] transition-colors cursor-pointer"
            size="sm"
            disabled={isLoading}
            onClick={() => {
              if (!storyTextContent && !selectedImageFiles[0]) return;
              createStory();
            }}
          >
            <Plus className="size-6" aria-hidden />
            <span>Publicar historia</span>
          </Button>
        </div>

        {/* Input oculto del selector de imagen */}
        <input
          ref={fileInputRef}
          type="file"
          hidden
          multiple={false}
          disabled={isLoading}
          accept="image/png, image/jpg, image/jpeg, image/webp"
          onChange={onImagePickHandler}
        />
      </DialogContent>
    </Dialog>
  );
};

export default CreateStoryModal;