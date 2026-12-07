import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import CreateStoryModal from "@/components/stories/CreateStoryModal";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useCreatePublicationModal } from "@/hooks/useCreatePublicationModal";
import { imageProcessor } from "@/utils/imageCompressor";
import { server } from "../../mocks/server";
import { buildMockStory } from "../../mocks/stories/factories";

vi.mock("@/utils/imageCompressor", () => ({
  imageProcessor: vi.fn()
}));

/**
 * Suite de integración para el modal de creación de historias
 * (`src/components/stories/CreateStoryModal.tsx` y `StoryColorPicker.tsx`).
 *
 * Propósito:
 *   Validar la visibilidad condicional según `useCreatePublicationModal`, la personalización
 *   de historias de texto (colores de fondo, texto y fondo de texto), la subida de imágenes con
 *   alternancia `cover` ↔ `contain`, la guarda de historia vacía, el límite dinámico de texto
 *   por altura y el estado de carga durante la publicación.
 *
 * Qué evalúa y alcance (SUT):
 *   - Apertura condicional: solo se muestra cuando `open === true && publicationType === "story"`.
 *   - Historia de texto y personalización: escritura, selección de fondo en `StoryColorPicker`,
 *     alternancia de color de texto (`#fff` ↔ `#000`) y ciclo completo de fondo de texto
 *     (`transparent` → `#fff` → `#000` → `transparent`), envío multipart `POST /api/stories/create`
 *     con `mediaType="text"`, invalidación de `["stories"]` y cierre del modal.
 *   - Historia de imagen: procesamiento con `imageProcessor`, preview en el lienzo, aparición del
 *     botón `"Contraer imagen"` / `"Expandir imagen"` (`cover` ↔ `contain`) y envío con
 *     `mediaType="image"`, archivo `media` y `imageSize` seleccionado.
 *   - Historia vacía: pulsar `"Publicar historia"` sin texto ni imagen no dispara peticiones HTTP.
 *   - Límite dinámico por altura: bloquea inserción adicional cuando `scrollHeight >= clientHeight - 120`
 *     (permitiendo borrar) y recorta texto pegado vía `onPaste`.
 *   - Cierre con `"Cancelar"` y bloqueo de controles mientras `isLoading === true`.
 */
describe("CreateStoryModal", () => {
  let queryClient: QueryClient;
  let mockContainerClientHeight = 600;
  let mockTextareaScrollHeight = 40;
  let compressedImageFile: File;

  const renderModal = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <CreateStoryModal />
        </TooltipProvider>
      </QueryClientProvider>
    );
  };

  beforeEach(() => {
    mockContainerClientHeight = 600;
    mockTextareaScrollHeight = 40;

    // En JSDOM clientHeight y scrollHeight son 0 por defecto, lo cual dispararía
    // erróneamente `0 >= 0 - 120` en el cálculo de límite de altura de CreateStoryModal.
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
      () => mockContainerClientHeight
    );
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(
      () => mockTextareaScrollHeight
    );

    compressedImageFile = new File(["compressed-img"], "story-compressed.webp", {
      type: "image/webp"
    });

    vi.mocked(imageProcessor).mockImplementation(async (_file, format) => {
      if (format === "base64") {
        return "data:image/webp;base64,STORY_PREVIEW";
      }
      return compressedImageFile;
    });

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false }
      }
    });

    useCreatePublicationModal.setState({
      open: true,
      publicationType: "story",
      isRepost: false,
      repostedPostId: null
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    queryClient.clear();
    useCreatePublicationModal.setState({
      open: false,
      publicationType: null,
      isRepost: false,
      repostedPostId: null
    });
  });

  it("se abre únicamente cuando open=true y publicationType='story', permaneciendo cerrado para 'post'", () => {
    useCreatePublicationModal.setState({ open: true, publicationType: "post" });

    const { rerender } = renderModal();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => {
      useCreatePublicationModal.setState({ open: true, publicationType: "story" });
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <CreateStoryModal />
        </TooltipProvider>
      </QueryClientProvider>
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Crear historia", { selector: "p" })).toBeInTheDocument();
  });

  it("permite escribir texto, personalizar colores de fondo/fuente/fondo de texto y publicar con mediaType='text'", async () => {
    const user = userEvent.setup();
    let capturedRawBody = "";
    let postRequests = 0;

    server.use(
      http.post("/api/stories/create", async ({ request }) => {
        postRequests += 1;
        capturedRawBody = await request.text();
        return HttpResponse.json({
          data: buildMockStory({
            content: "Buenos días Snapgram",
            mediaType: "text"
          })
        });
      })
    );

    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    renderModal();

    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    const canvas = textarea.parentElement as HTMLDivElement;

    await user.type(textarea, "Buenos días Snapgram");
    expect(textarea).toHaveValue("Buenos días Snapgram");

    // 1. Cambiar color de fondo del lienzo mediante StoryColorPicker (Morado = #3A0CA3)
    await user.click(screen.getByRole("button", { name: "Seleccionar color Morado" }));
    expect(canvas.style.backgroundColor).toBe("rgb(58, 12, 163)");

    // 2. Alternar color del texto (#fff -> #000 -> #fff -> #000)
    const textColorBtn = screen.getByRole("button", { name: "Cambiar color del texto" });
    expect(textarea.style.color).toBe("rgb(255, 255, 255)");
    await user.click(textColorBtn);
    expect(textarea.style.color).toBe("rgb(0, 0, 0)");
    await user.click(textColorBtn);
    expect(textarea.style.color).toBe("rgb(255, 255, 255)");
    await user.click(textColorBtn);
    expect(textarea.style.color).toBe("rgb(0, 0, 0)");

    // 3. Ciclar color del fondo del texto: transparent -> #fff -> #000 -> transparent -> #fff
    const textBgBtn = screen.getByRole("button", {
      name: "Cambiar color del fondo del texto"
    });
    expect(textarea.style.backgroundColor).toBe("transparent");
    await user.click(textBgBtn);
    expect(textarea.style.backgroundColor).toBe("rgb(255, 255, 255)");
    await user.click(textBgBtn);
    expect(textarea.style.backgroundColor).toBe("rgb(0, 0, 0)");
    await user.click(textBgBtn);
    expect(textarea.style.backgroundColor).toBe("transparent");
    await user.click(textBgBtn);
    expect(textarea.style.backgroundColor).toBe("rgb(255, 255, 255)");

    // 4. Publicar historia
    await user.click(screen.getByRole("button", { name: "Publicar historia" }));

    await waitFor(() => {
      expect(useCreatePublicationModal.getState().open).toBe(false);
    });

    expect(postRequests).toBe(1);
    expect(capturedRawBody).not.toMatch(/Content-Disposition: form-data; name="media"/);
    expect(capturedRawBody).toMatch(/name="mediaType"\r?\n\r?\ntext\b/);
    expect(capturedRawBody).toMatch(/name="content"\r?\n\r?\nBuenos días Snapgram\b/);
    expect(capturedRawBody).toMatch(/name="backgroundColor"\r?\n\r?\n#3A0CA3\b/);
    expect(capturedRawBody).toMatch(/name="textColor"\r?\n\r?\n#000\b/);
    expect(capturedRawBody).toMatch(/name="textBgColor"\r?\n\r?\n#fff\b/);
    expect(capturedRawBody).toMatch(/name="imageSize"\r?\n\r?\ncover\b/);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["stories"] });
    expect(useCreatePublicationModal.getState().publicationType).toBeNull();
  });

  it("muestra el botón de ajuste cover/contain al subir una imagen y publica con mediaType='image' y el imageSize elegido", async () => {
    const user = userEvent.setup();
    let capturedRawBody = "";

    server.use(
      http.post("/api/stories/create", async ({ request }) => {
        capturedRawBody = await request.text();
        return HttpResponse.json({
          data: buildMockStory({ mediaType: "image", imageSize: "contain" })
        });
      })
    );

    const appendSpy = vi.spyOn(FormData.prototype, "append");

    renderModal();

    // Antes de elegir imagen no aparece el botón de expandir/contraer
    expect(
      screen.queryByRole("button", { name: /Contraer imagen|Expandir imagen/i })
    ).not.toBeInTheDocument();

    const dialog = screen.getByRole("dialog");
    const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement;
    const rawFile = new File(["raw-photo"], "foto.png", { type: "image/png" });

    await user.upload(fileInput, rawFile);

    // Aparece el botón "Contraer imagen" (estado inicial cover) y el preview en el lienzo
    const shrinkBtn = await screen.findByRole("button", { name: "Contraer imagen" });
    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    const canvas = textarea.parentElement as HTMLDivElement;

    expect(canvas.style.backgroundImage).toContain("data:image/webp;base64,STORY_PREVIEW");
    expect(canvas.style.backgroundSize).toBe("cover");

    // Alternar cover -> contain -> cover -> contain
    await user.click(shrinkBtn);
    const expandBtn = screen.getByRole("button", { name: "Expandir imagen" });
    expect(canvas.style.backgroundSize).toBe("contain");

    await user.click(expandBtn);
    expect(screen.getByRole("button", { name: "Contraer imagen" })).toBeInTheDocument();
    expect(canvas.style.backgroundSize).toBe("cover");

    await user.click(screen.getByRole("button", { name: "Contraer imagen" }));
    expect(canvas.style.backgroundSize).toBe("contain");

    // Publicar historia con imagen sin texto
    await user.click(screen.getByRole("button", { name: "Publicar historia" }));

    await waitFor(() => {
      expect(useCreatePublicationModal.getState().open).toBe(false);
    });

    expect(appendSpy).toHaveBeenCalledWith("media", compressedImageFile);
    expect(capturedRawBody).toMatch(/Content-Disposition: form-data; name="media"/);
    expect(capturedRawBody).toMatch(/name="mediaType"\r?\n\r?\nimage\b/);
    expect(capturedRawBody).toMatch(/name="imageSize"\r?\n\r?\ncontain\b/);
  });

  it("no dispara la mutación al pulsar 'Publicar historia' si no hay texto ni imagen seleccionada", async () => {
    const user = userEvent.setup();
    let postRequests = 0;

    server.use(
      http.post("/api/stories/create", () => {
        postRequests += 1;
        return HttpResponse.json({ data: buildMockStory() });
      })
    );

    renderModal();

    await user.click(screen.getByRole("button", { name: "Publicar historia" }));
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(postRequests).toBe(0);
    expect(useCreatePublicationModal.getState().open).toBe(true);
    expect(useCreatePublicationModal.getState().publicationType).toBe("story");
  });

  it("bloquea la escritura al alcanzar el límite de altura (permitiendo borrar) y recorta texto largo al pegar", async () => {
    const user = userEvent.setup();

    renderModal();

    const textarea = screen.getByPlaceholderText(
      "¿Qué estás pensando?"
    ) as HTMLTextAreaElement;

    // 1. Escribir normalmente por debajo del límite (scrollHeight=40 < 600-120=480)
    await user.type(textarea, "Hola");
    expect(textarea).toHaveValue("Hola");

    // Simular que el texto alcanzó el límite de altura (scrollHeight >= 480)
    mockTextareaScrollHeight = 500;
    await user.type(textarea, "!");
    expect(textarea).toHaveValue("Hola!");

    // Con charLimitReached=true, intentar agregar más caracteres queda bloqueado
    await user.type(textarea, "XYZ");
    expect(textarea).toHaveValue("Hola!");

    // Pero borrar caracteres sí está permitido
    mockTextareaScrollHeight = 40;
    await user.type(textarea, "{Backspace}");
    expect(textarea).toHaveValue("Hola");

    // 2. Pegar texto en la posición del caret y recortar el excedente sin borrar el texto existente
    // Con containerHeight=600, maxSafeHeight=424px y 100px por carácter => caben 4 caracteres en total.
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(
      function (this: HTMLTextAreaElement) {
        return this.value.length * 100;
      }
    );

    // Borrar "la" dejando "Ho" (200px) y pegar "ABCDEFGHIJ" al final del caret (índice 2)
    await user.type(textarea, "{Backspace}{Backspace}");
    expect(textarea).toHaveValue("Ho");
    textarea.setSelectionRange(2, 2);

    const pasteAppendEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(pasteAppendEvent, "clipboardData", {
      value: { getData: () => "ABCDEFGHIJ" }
    });
    fireEvent(textarea, pasteAppendEvent);

    // onPaste debe prevenir el pegado nativo del navegador e insertar solo lo que cabe tras "Ho"
    expect(pasteAppendEvent.defaultPrevented).toBe(true);

    await waitFor(() => {
      expect(textarea).toHaveValue("HoAB");
    });
    expect(textarea.selectionStart).toBe(4);
    expect(textarea.selectionEnd).toBe(4);

    // Seleccionar todo [0, 4] y pegar "ABCDEFGHIJ" reemplaza la selección y recorta a "ABCD"
    textarea.setSelectionRange(0, 4);
    const pasteReplaceEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(pasteReplaceEvent, "clipboardData", {
      value: { getData: () => "ABCDEFGHIJ" }
    });
    fireEvent(textarea, pasteReplaceEvent);

    await waitFor(() => {
      expect(textarea).toHaveValue("ABCD");
    });

    // Al agregar un 5to carácter (500px >= 424px) alcanza el límite y bloquea el 6to, pero permite borrar y volver a escribir
    await user.type(textarea, "E");
    expect(textarea).toHaveValue("ABCDE");

    await user.type(textarea, "F");
    expect(textarea).toHaveValue("ABCDE");

    await user.type(textarea, "{Backspace}");
    expect(textarea).toHaveValue("ABCD");

    // Al bajar de 424px (400px < 424px) se desbloquea nuevamente la escritura
    await user.type(textarea, "Z");
    expect(textarea).toHaveValue("ABCDZ");
  });

  it("deshabilita los controles mientras se publica y cierra el modal al pulsar 'Cancelar'", async () => {
    const user = userEvent.setup();

    let markStarted!: () => void;
    const requestStarted = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    let releasePost!: () => void;
    const postGate = new Promise<void>((resolve) => {
      releasePost = resolve;
    });

    server.use(
      http.post("/api/stories/create", async () => {
        markStarted();
        await postGate;
        return HttpResponse.json({ data: buildMockStory() });
      })
    );

    renderModal();

    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    const publishBtn = screen.getByRole("button", { name: "Publicar historia" });
    const cancelBtn = screen.getByRole("button", { name: "Cancelar" });
    const fileInput = screen
      .getByRole("dialog")
      .querySelector('input[type="file"]') as HTMLInputElement;

    await user.type(textarea, "Publicando...");
    await user.click(publishBtn);

    await requestStarted;

    expect(publishBtn).toBeDisabled();
    expect(cancelBtn).toBeDisabled();
    expect(textarea).toBeDisabled();
    expect(fileInput).toBeDisabled();

    await act(async () => {
      releasePost();
    });

    await waitFor(() => {
      expect(useCreatePublicationModal.getState().open).toBe(false);
    });

    // Reabrir modal y verificar cierre con botón "Cancelar"
    act(() => {
      useCreatePublicationModal.setState({ open: true, publicationType: "story" });
    });

    await user.click(await screen.findByRole("button", { name: "Cancelar" }));

    expect(useCreatePublicationModal.getState().open).toBe(false);
    expect(useCreatePublicationModal.getState().publicationType).toBeNull();
  });

  it("permite reposicionar el texto en 2D con el manejador respetando márgenes seguros y envía textPosition en FormData", async () => {
    const user = userEvent.setup();
    let capturedTextPosition = "";

    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(HTMLTextAreaElement.prototype, "offsetWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLTextAreaElement.prototype, "offsetHeight", "get").mockReturnValue(60);

    server.use(
      http.post("/api/stories/create", async ({ request }) => {
        const rawBody = await request.text();
        const match = rawBody.match(/name="textPosition"\r?\n\r?\n([^\r\n]*)/);
        capturedTextPosition = match?.[1] ?? "";
        return HttpResponse.json({ data: buildMockStory() });
      })
    );

    renderModal();

    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    await user.type(textarea, "Hola mundo");

    const dragHandle = screen.getByRole("button", { name: "Mover texto" });

    // 1. Arrastrar dentro del área segura (+60px en X => +15% => 65%, -90px en Y => -15% => 35%)
    fireEvent.pointerDown(dragHandle, { pointerId: 1, button: 0, clientX: 200, clientY: 300 });
    expect(screen.getByTestId("story-safe-zone-guide")).toBeInTheDocument();

    fireEvent.pointerMove(dragHandle, { pointerId: 1, clientX: 260, clientY: 210 });
    fireEvent.pointerUp(dragHandle, { pointerId: 1, clientX: 260, clientY: 210 });

    expect(screen.queryByTestId("story-safe-zone-guide")).not.toBeInTheDocument();
    expect(textarea).toHaveAttribute("data-position-x", "65");
    expect(textarea).toHaveAttribute("data-position-y", "35");

    // 2. Intentar arrastrar fuera de los bordes (extremo inferior-derecho):
    // maxCenterX = 400 - 20 - 50 = 330px (82.5%), maxCenterY = 600 - 112 - 30 = 458px (76.33%)
    fireEvent.pointerDown(dragHandle, { pointerId: 1, button: 0, clientX: 260, clientY: 210 });
    fireEvent.pointerMove(dragHandle, { pointerId: 1, clientX: 9999, clientY: 9999 });
    fireEvent.pointerUp(dragHandle, { pointerId: 1, clientX: 9999, clientY: 9999 });

    expect(textarea).toHaveAttribute("data-position-x", "82.5");
    expect(textarea).toHaveAttribute("data-position-y", "76.33");

    // 3. Publicar historia y verificar las coordenadas serializadas en FormData
    await user.click(screen.getByRole("button", { name: "Publicar historia" }));

    await waitFor(() => {
      expect(useCreatePublicationModal.getState().open).toBe(false);
    });

    expect(JSON.parse(capturedTextPosition)).toEqual({ x: 82.5, y: 76.33 });
  });

  it("distingue clic de edición (< 5px) frente a arrastre directo (>= 5px) sobre el textarea desenfocado", async () => {
    const user = userEvent.setup();

    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(HTMLTextAreaElement.prototype, "offsetWidth", "get").mockReturnValue(120);
    vi.spyOn(HTMLTextAreaElement.prototype, "offsetHeight", "get").mockReturnValue(50);

    renderModal();

    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    const canvas = screen.getByTestId("story-canvas");

    await user.type(textarea, "Texto movible");

    // Desenfocar haciendo pointerDown sobre el lienzo vacío
    fireEvent.pointerDown(canvas);
    expect(document.activeElement).not.toBe(textarea);

    // Movimiento menor a 5px no debe alterar la posición inicial (50, 50)
    fireEvent.pointerDown(textarea, { pointerId: 2, button: 0, clientX: 200, clientY: 300 });
    fireEvent.pointerMove(textarea, { pointerId: 2, clientX: 202, clientY: 303 });
    fireEvent.pointerUp(textarea, { pointerId: 2, clientX: 202, clientY: 303 });

    expect(textarea).toHaveAttribute("data-position-x", "50");
    expect(textarea).toHaveAttribute("data-position-y", "50");

    // Movimiento >= 5px con el textarea desenfocado reposiciona directamente (-80px X => 30%, +60px Y => 60%)
    fireEvent.pointerDown(textarea, { pointerId: 3, button: 0, clientX: 200, clientY: 300 });
    fireEvent.pointerMove(textarea, { pointerId: 3, clientX: 120, clientY: 360 });
    fireEvent.pointerUp(textarea, { pointerId: 3, clientX: 120, clientY: 360 });

    expect(textarea).toHaveAttribute("data-position-x", "30");
    expect(textarea).toHaveAttribute("data-position-y", "60");
  });

  it("auto-ajusta la posición hacia adentro cuando el texto crece cerca de un margen y soporta teclado, doble clic y reset al cerrar", async () => {
    const user = userEvent.setup();
    let dynamicWidth = 80;

    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(HTMLTextAreaElement.prototype, "offsetWidth", "get").mockImplementation(
      () => dynamicWidth
    );

    renderModal();

    const textarea = screen.getByPlaceholderText("¿Qué estás pensando?");
    await user.type(textarea, "Corto");

    const dragHandle = screen.getByRole("button", { name: "Mover texto" });

    // Empujar al extremo inferior-derecho con texto pequeño (width=80, scrollHeight=40):
    // maxCenterX = 400 - 20 - 40 = 340 (85%), maxCenterY = 600 - 112 - 20 = 468 (78%)
    fireEvent.pointerDown(dragHandle, { pointerId: 1, button: 0, clientX: 200, clientY: 300 });
    fireEvent.pointerMove(dragHandle, { pointerId: 1, clientX: 900, clientY: 900 });
    fireEvent.pointerUp(dragHandle, { pointerId: 1, clientX: 900, clientY: 900 });

    expect(textarea).toHaveAttribute("data-position-x", "85");
    expect(textarea).toHaveAttribute("data-position-y", "78");

    // Al escribir más contenido y crecer la caja (width=240, scrollHeight=200), se auto-ajusta hacia adentro:
    // nuevo maxCenterX = 400 - 20 - 120 = 260 (65%), nuevo maxCenterY = 600 - 112 - 100 = 388 (64.67%)
    dynamicWidth = 240;
    mockTextareaScrollHeight = 200;
    await user.type(textarea, " más líneas");

    expect(textarea).toHaveAttribute("data-position-x", "65");
    expect(textarea).toHaveAttribute("data-position-y", "64.67");

    // Navegación por teclado en el manejador: ArrowLeft (-2%) y Shift+ArrowUp (-5%)
    fireEvent.keyDown(dragHandle, { key: "ArrowLeft" });
    expect(textarea).toHaveAttribute("data-position-x", "63");

    fireEvent.keyDown(dragHandle, { key: "ArrowUp", shiftKey: true });
    expect(textarea).toHaveAttribute("data-position-y", "59.67");

    // Doble clic en el manejador restablece al centro (50, 50)
    fireEvent.doubleClick(dragHandle);
    expect(textarea).toHaveAttribute("data-position-x", "50");
    expect(textarea).toHaveAttribute("data-position-y", "50");

    // Mover con tecla ArrowLeft y verificar que al cerrar y reabrir el modal vuelve a (50, 50)
    fireEvent.keyDown(dragHandle, { key: "ArrowLeft", shiftKey: true });
    expect(textarea).toHaveAttribute("data-position-x", "45");

    act(() => {
      useCreatePublicationModal.setState({ open: false, publicationType: null });
    });
    act(() => {
      useCreatePublicationModal.setState({ open: true, publicationType: "story" });
    });

    const reopenedTextarea = await screen.findByPlaceholderText("¿Qué estás pensando?");
    expect(reopenedTextarea).toHaveValue("");
    expect(reopenedTextarea).toHaveAttribute("data-position-x", "50");
    expect(reopenedTextarea).toHaveAttribute("data-position-y", "50");
  });

  it("permite escalar el tamaño de fuente con el slider vertical, alternar alineaciones y enviar textSize y textAlign en FormData", async () => {
    const user = userEvent.setup();
    let capturedRawBody = "";

    server.use(
      http.post("/api/stories/create", async ({ request }) => {
        capturedRawBody = await request.text();
        return HttpResponse.json({ data: buildMockStory() });
      })
    );

    renderModal();

    const textarea = screen.getByPlaceholderText(
      "¿Qué estás pensando?"
    ) as HTMLTextAreaElement;
    const sizeSlider = screen.getByRole("slider", { name: "Tamaño del texto" });
    const alignBtn = screen.getByRole("button", {
      name: "Cambiar alineación del texto",
    });

    // Valores iniciales: 24px y centrado
    expect(textarea.style.fontSize).toBe("24px");
    expect(textarea.style.textAlign).toBe("center");
    expect(sizeSlider).toHaveAttribute("aria-orientation", "vertical");
    expect(sizeSlider).toHaveAttribute("aria-valuemin", "16");
    expect(sizeSlider).toHaveAttribute("aria-valuemax", "40");
    expect(sizeSlider).toHaveAttribute("aria-valuenow", "24");

    await user.type(textarea, "Texto adaptable");

    // Escalar con arrastre vertical en el slider (pista de 200px: y=100 top => 40px, y=300 bottom => 16px)
    vi.spyOn(sizeSlider, "getBoundingClientRect").mockReturnValue({
      top: 100,
      bottom: 300,
      left: 10,
      right: 34,
      width: 24,
      height: 200,
      x: 10,
      y: 100,
      toJSON: () => ({}),
    });

    // Click en el 75% desde abajo (y=150) => 16 + 0.75 * 24 = 34px
    fireEvent.pointerDown(sizeSlider, { pointerId: 1, button: 0, clientY: 150 });
    expect(screen.getByTestId("story-text-size-badge")).toHaveTextContent("34px");
    expect(textarea.style.fontSize).toBe("34px");

    // Intentar superar los límites con puntero y teclado: debe respetarse [16, 40]
    fireEvent.pointerMove(sizeSlider, { pointerId: 1, clientY: -200 });
    expect(textarea.style.fontSize).toBe("40px");
    fireEvent.pointerUp(sizeSlider, { pointerId: 1, clientY: -200 });

    fireEvent.keyDown(sizeSlider, { key: "Home" });
    expect(textarea.style.fontSize).toBe("16px");
    fireEvent.keyDown(sizeSlider, { key: "PageUp" });
    expect(textarea.style.fontSize).toBe("20px");
    fireEvent.keyDown(sizeSlider, { key: "ArrowUp" });
    expect(textarea.style.fontSize).toBe("21px");

    // Ciclar alineación: center -> left -> right -> center -> left
    await user.click(alignBtn);
    expect(textarea.style.textAlign).toBe("left");
    await user.click(alignBtn);
    expect(textarea.style.textAlign).toBe("right");
    await user.click(alignBtn);
    expect(textarea.style.textAlign).toBe("center");
    await user.click(alignBtn);
    expect(textarea.style.textAlign).toBe("left");

    // Publicar y verificar textSize y textAlign en FormData
    await user.click(screen.getByRole("button", { name: "Publicar historia" }));

    await waitFor(() => {
      expect(useCreatePublicationModal.getState().open).toBe(false);
    });

    expect(capturedRawBody).toMatch(/name="textSize"\r?\n\r?\n21\b/);
    expect(capturedRawBody).toMatch(/name="textAlign"\r?\n\r?\nleft\b/);
  });

  it("limita el incremento de fuente sin borrar texto si el reflow desborda la altura segura e inserta texto pegado desde el caret", async () => {
    const user = userEvent.setup();

    renderModal();

    const textarea = screen.getByPlaceholderText(
      "¿Qué estás pensando?"
    ) as HTMLTextAreaElement;
    const sizeSlider = screen.getByRole("slider", { name: "Tamaño del texto" });

    // Escribir texto y pegar exactamente en medio desde el caret sin reemplazar el resto
    await user.type(textarea, "Hola mundo");
    textarea.setSelectionRange(5, 5);

    const midPasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(midPasteEvent, "clipboardData", {
      value: { getData: () => "gran " },
    });
    fireEvent(textarea, midPasteEvent);

    await waitFor(() => {
      expect(textarea).toHaveValue("Hola gran mundo");
    });
    expect(textarea.selectionStart).toBe(10);
    expect(textarea.selectionEnd).toBe(10);

    // Simular scrollHeight dependiente del fontSize (fontSize * 14):
    // Con maxSafeHeight=424, 30px (420px) cabe, pero 40px (560px) desborda -> debe ajustarse a 30px sin perder texto
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(
      function (this: HTMLTextAreaElement) {
        const currentFontSize = Number.parseInt(this.style.fontSize || "24", 10);
        return currentFontSize * 14;
      }
    );

    fireEvent.keyDown(sizeSlider, { key: "End" });

    await waitFor(() => {
      expect(textarea.style.fontSize).toBe("30px");
    });
    expect(textarea).toHaveValue("Hola gran mundo");
  });
});
