# SnapGram — Frontend

[![React](https://img.shields.io/badge/React-19.1-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7.1-646CFF?logo=vite&logoColor=fff)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?logo=tailwindcss&logoColor=fff)](https://tailwindcss.com/)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query-5.90-FF4154?logo=reactquery&logoColor=fff)](https://tanstack.com/query)
[![Zustand](https://img.shields.io/badge/Zustand-5.0-443E38)](https://zustand.docs.pmnd.rs/)
[![Vitest](https://img.shields.io/badge/Vitest-4.1-6E9F18?logo=vitest&logoColor=fff)](https://vitest.dev/)
<!-- [![CI](https://img.shields.io/badge/CI-PENDIENTE_DE_CONFIGURAR-lightgrey)](TODO_CI_WORKFLOW_URL) -->

Cliente web SPA de **SnapGram**, una red social con mensajería privada y grupal cifrada de extremo a extremo (**Web Crypto API**), comunicación en tiempo real mediante **Socket.io** nativo, historias efímeras interactivas y sistema de temas claro/oscuro. Construido sobre una arquitectura por capas (**Repository-Entity-Service-View**) que separa acceso a datos, caché de servidor y estado de interfaz.

[Demo en vivo](https://snapgram-jegq.vercel.app/) · [Repositorio Backend](https://github.com/guzzz-12/snapgram-backend)

![Vista principal de autenticación y presentación de SnapGram](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/1e3f06242284039.6969a806a08e0.png)

---

## Tabla de Contenidos

1. [Stack Tecnológico](#stack-tecnológico)
2. [Arquitectura Frontend](#arquitectura-frontend-repository-entity-service-view)
3. [Características y Decisiones de Ingeniería](#características-y-decisiones-de-ingeniería)
4. [Estrategia de Testing](#estrategia-de-testing)
5. [Demo Visual](#demo-visual)
6. [Instalación Local, Variables de Entorno y Scripts](#instalación-local-variables-de-entorno-y-scripts)

---

## Stack Tecnológico

| Capa | Tecnología y versión | Rol en la arquitectura |
| :--- | :--- | :--- |
| **Core y Build** | React `^19.1.1`, TypeScript `~5.8.3`, Vite `^7.1.2` | Renderizado SPA con rutas en *lazy loading*, tipado estricto (`strict: true`) y empaquetado con alias `@/`. |
| **Enrutamiento** | React Router `^7.8.1` | Navegación declarativa, guardas de sesión (`ProtectedRoute`, `NoAuthRoute`) y sincronización con `searchParams`. |
| **Estado de Servidor y HTTP** | TanStack React Query `^5.90.2`, Axios `^1.12.2` | Paginación infinita, caché por *query keys*, mutaciones optimistas e inyección automática de JWT vía interceptores. |
| **Estado Global de UI** | Zustand `^5.0.8` | 15 stores atómicos para sesión local, presencia en tiempo real, contadores de no leídos, modales y estado de claves E2EE. |
| **Tiempo Real** | Socket.io Client `^4.8.1` | Conexión WebSocket autenticada (`path: "/api/socket/"`) con contratos tipados `ServerEvents` / `ClientEvents`. |
| **Seguridad y Criptografía** | Clerk (`@clerk/clerk-react` `^5.43.1`, `@clerk/themes` `^2.4.57`, `@clerk/localizations` `^3.23.0`), Web Crypto API | Autenticación OAuth/email en español (`esMX`), re-verificación para acciones destructivas y cifrado híbrido RSA-OAEP + AES-GCM + PBKDF2 en el navegador. |
| **UI, Estilos y Theming** | Tailwind CSS `^4.1.12` (`@tailwindcss/vite`), Shadcn UI (`radix-ui` `^1.4.3`), `next-themes` `^0.4.6`, Lucide React `^0.541.0`, React Icons `^5.5.0`, Vaul `^1.1.2`, Sonner `^2.0.7` | Diseño *Mobile-First* con tokens OKLCH, modo claro/oscuro/sistema, primitivas accesibles, *drawer* móvil y notificaciones *toast*. |
| **Formularios y Validación** | React Hook Form `^7.62.0`, Zod `^4.1.11`, `@hookform/resolvers` `^5.2.1`, `input-otp` `^1.4.2`, `cmdk` `^1.1.1` | Validación tipada de edición de perfil, captura de PIN de 6 dígitos y paleta de autocompletado de hashtags. |
| **Multimedia** | `@imagekit/react` `^5.0.1`, `browser-image-compression` `^2.0.2`, `react-image-crop` `^11.1.2`, `yet-another-react-lightbox` `^3.27.0`, `react-slick` `^0.31.0`, `embla-carousel-react` `^8.6.0` | Subida directa firmada a ImageKit, compresión WebP en Web Worker, recorte en Canvas, visor *lightbox* y carruseles de posts/historias. |
| **Resiliencia y Utilidades** | `react-error-boundary` `^6.0.0`, Day.js `^1.11.13`, `uuid` `^13.0.0`, `emoji-mart` `^5.6.0`, `react-emoji-render` `^2.0.1` | Recuperación de errores acoplada a `QueryErrorResetBoundary`, fechas relativas en español, emojis y nombres de archivos de audio. |
| **Testing** | Vitest `^4.1.5`, `@vitest/coverage-v8` `^4.1.5`, JSDOM `^29.0.2`, React Testing Library `^16.3.2`, `@testing-library/user-event` `^14.6.1`, MSW `^2.13.6`, `@faker-js/faker` `^10.4.0`, `jsdom-testing-mocks` `^1.16.0` | Pruebas unitarias y de integración con interceptación HTTP real a nivel de red, mocks de WebSockets/DOM y cobertura V8. |

> La persistencia de datos, el servidor Socket.io, la firma de tokens de subida y la expiración programada de historias a las 24 horas viven en el [Repositorio Backend](https://github.com/guzzz-12/snapgram-backend).

---

## Arquitectura Frontend (Repository-Entity-Service-View)

El código desacopla la capa presentacional de los detalles de red, caché y criptografía mediante cuatro capas explícitas:

- **View (`src/pages/`, `src/components/`):** Páginas con carga diferida (`React.lazy`) y componentes enfocados en renderizado, accesibilidad e interacción. No llaman directamente a Axios ni a Web Crypto.
- **Service (`src/services/`):** 71 hooks de TanStack Query organizados en 11 dominios (`chats`, `comments`, `cryptoKeys`, `hashtags`, `likes`, `notifications`, `posts`, `profile`, `search`, `stories`, `user`) encargados de políticas de caché, paginación infinita, invalidaciones y actualizaciones optimistas.
- **Repository (`src/repositories/`):** 7 módulos de acceso a datos (`chatsRepository`, `cryptoKeysRepository`, `notificationsRepository`, `postsRepository`, `profileRepository`, `searchRepository`, `storiesRepository`) que orquestan peticiones Axios, subida firmada de archivos y cifrado/descifrado previo al envío.
- **Entity (`src/types/`):** Contratos TypeScript de dominio (`UserType`, `PostWithLikes`, `StoryType`, `ChatType`, `MessageType`, `NotificationType`) y eventos tipados de Socket.io (`ClientEvents`, `ServerEvents`).

### Flujo de Datos

```mermaid
flowchart LR
  subgraph View["Capa View (UI)"]
    Pages["Pages y Components"]
  end

  subgraph State["Estado y Orquestación"]
    Hooks["Custom Hooks de UI y Media"]
    Zustand["Zustand Stores (15 stores UI/RT)"]
    Services["Services (71 hooks TanStack Query)"]
    SocketMgr["SocketManager (Eventos RT)"]
  end

  subgraph Data["Repositories y Utilidades"]
    Repos["Repositories (7 módulos)"]
    Crypto["Web Crypto E2EE (RSA-OAEP / AES-GCM / PBKDF2)"]
    Uploader["filesUploader (Firmas + ImageKit)"]
    CacheUtils["updateMsgsDataCache"]
  end

  subgraph Infra["Transporte y Servicios Externos"]
    Axios["Axios + Interceptor JWT Clerk"]
    Socket["Socket.io Client (/api/socket/)"]
    ImageKit["ImageKit CDN (Subida directa)"]
    Backend["API REST / WS Backend"]
  end

  Pages --> Hooks
  Pages --> Zustand
  Pages --> Services
  Services --> Repos
  Repos --> Crypto
  Repos --> Uploader
  Repos --> Axios
  Uploader --> Axios
  Uploader --> ImageKit
  Axios --> Backend
  SocketMgr --> Socket
  Socket --> Backend
  SocketMgr --> Zustand
  SocketMgr --> CacheUtils
  CacheUtils --> Services
  Hooks --> Socket
```

### Estructura de `src/`

```text
src/
├── assets/          # Recursos estáticos propios (logos, favicons, fondos WebP/SVG)
├── components/      # Componentes de UI por dominio (chat, posts, stories, profile, discover, comments, likes, notifications, imageCropper) y primitivas Shadcn en ui/
├── hooks/           # 27 hooks: 15 stores de Zustand (sesión, presencia, modales, no leídos) + hooks de navegador (MediaRecorder, IntersectionObserver, recorte, editor de historias)
├── lib/             # Utilidad de composición de clases Tailwind (`cn` con clsx + tailwind-merge)
├── pages/           # 10 vistas de ruta cargadas bajo demanda con React.lazy (Home, Messages, Profile, Discover, Post, Stories, Notifications, Auth, UpdateCryptoKeys, Error)
├── providers/       # Envoltorios globales: ThemeProvider (next-themes), AllProviders (Clerk + tema sincronizado) y AuthProvider (contexto desacoplado de sesión)
├── repositories/    # 7 módulos de acceso a datos que encapsulan endpoints REST, subidas firmadas y operaciones criptográficas
├── services/        # 71 hooks de TanStack Query agrupados en 11 dominios con caché, paginación infinita e invalidaciones
├── types/           # Entidades de dominio, tipos de eventos Socket.io y contratos de recorte/posicionamiento de historias
├── utils/           # Instancias configuradas (Axios, Socket.io, Day.js), criptografía híbrida E2EE, compresor/recortador de imagen, parser de hashtags y mutadores de caché
├── App.tsx          # Bootstrap de aplicación: ping de arranque al backend, interceptor JWT, hidratación paralela inicial y definición de rutas
├── AuthLayout.tsx   # Layout público de autenticación con selector de tema integrado
├── Layout.tsx       # Shell autenticado: guardas de cuenta desactivada/sin claves E2EE, SocketManager, modales globales, Sidebar y Drawer móvil
├── index.css        # Configuración Tailwind CSS v4, tokens OKLCH para claro/oscuro y variante `.dark`
└── main.tsx         # Montaje raíz con QueryClient, ThemeProvider, Clerk, ImageKitProvider y ErrorBoundary + QueryErrorResetBoundary
```

---

## Características y Decisiones de Ingeniería

### Cifrado E2EE en el Navegador

Toda la criptografía del chat se ejecuta en el cliente sobre `window.crypto.subtle` (`src/utils/hybridCrypto.ts` y `src/utils/encryptDecryptPrivateKey.ts`) sin exponer texto plano ni la clave privada sin cifrar al servidor:

1. **Generación de identidad criptográfica y protección por PIN (`CreateCryptoKeysScreen.tsx`, `cryptoKeysRepository.ts`):**
   - Al ingresar por primera vez, el usuario define y confirma un **PIN de 6 dígitos** (`input-otp`).
   - El navegador genera un par **RSA-OAEP de 2048 bits** (`SHA-256`) y exporta ambas llaves a formato **JWK** (`JsonWebKey`).
   - A partir del PIN y un **`salt` aleatorio de 16 bytes**, se deriva una llave **AES-GCM de 256 bits** usando **PBKDF2** (100,000 iteraciones, `SHA-256`).
   - Solo la **clave privada** se cifra con esa llave AES-GCM y un **`iv` aleatorio de 12 bytes** (`protectPrivateKey`). El servidor almacena la **clave pública en JWK** (necesaria para que otros usuarios cifren mensajes dirigidos a ella) junto con el candado cifrado de la privada (`privateKeyLock: { key, salt, iv }`).
   - Ambas claves en formato JWK se guardan en `localStorage` para la sesión activa y se eliminan automáticamente al cerrar sesión (`LogoutItem.tsx`).

2. **Cifrado híbrido por mensaje (texto, imágenes y notas de voz):**
   - Por cada mensaje enviado (`sendMessageFn` + `encryptMsgContent`), se genera una llave efímera **AES-GCM de 256 bits** y un **IV aleatorio de 12 bytes**.
   - El texto del mensaje (`encryptedMessage`) y el arreglo JSON de URLs de adjuntos (`encryptedFileUrls`, correspondiente a imágenes o notas de voz previamente subidas con firma temporal a ImageKit) se cifran con esa llave AES efímera.
   - La llave AES se exporta en formato `raw` y se cifra por separado con la clave pública **RSA-OAEP** de cada integrante del chat —incluido el remitente—, generando `encryptedKeys: [{ userId, encryptedKey }]`.
   - En lectura (`MessageItem.tsx` + `decryptMessageText.ts`), cada cliente ubica su entrada en `cryptoKeys`, descifra la llave AES con su clave privada RSA local y reconstruye el texto y las URLs multimedia sin mutar la caché original.

3. **Edición de mensajes e historial cifrado:**
   - Al editar un mensaje (`encryptEditedMessage.ts`), el cliente descifra la llave AES original del mensaje y cifra la nueva versión con un **nuevo IV de 12 bytes**, evitando re-cifrar llaves para todos los miembros.
   - El modal de historial (`MessageHistoryModal.tsx` + `decryptMsgHistory.ts`) descifra bajo demanda cada versión anterior usando su propio IV almacenado.

4. **Soporte multi-dispositivo y rotación de claves:**
   - Si el usuario abre `/messages` en otro navegador o tras cerrar sesión, `useCheckLocalCryptoKeys` detecta la ausencia de llaves locales, bloquea la carga de conversaciones y la suscripción a `newMessage`, y renderiza `GetCryptoKeys.tsx`.
   - Al completar el sexto dígito del PIN, se descarga `privateKeyLock`, se re-deriva la llave AES con PBKDF2 y se descifra la clave privada en el cliente (`decryptPrivateKeyFromPin`). Si el PIN falla, el input se limpia y recupera foco automáticamente.
   - En `/update-crypto-keys` (`UpdateCryptoKeysPage.tsx`), el usuario puede rotar su par de claves y PIN tras una confirmación explícita que advierte la pérdida irreversible de acceso al historial cifrado previo.

### Tiempo Real y Gestión de Estado

- **Socket.io nativo sin intermediarios de pago:** `src/utils/socket.ts` configura una instancia tipada (`Socket<ServerEvents, ClientEvents>`) con `autoConnect: false` y `path: "/api/socket/"`. `SocketManager.tsx` solicita el JWT vigente de Clerk, autentica el handshake (`socket.auth = { token: "Bearer ...", userId }`) y limpia todos los listeners en el desmontaje para evitar fugas de memoria.
- **Sincronización reactiva de caché infinita:** Eventos como `newMessage`, `editedMessage`, `deletedMessage`, `messageSeenBy`, `groupCreated`, `groupUpdated`, `groupDeleted`, `userJoinedGroup` y `userLeftGroup` actualizan inmutablemente las páginas de `useInfiniteQuery` mediante `src/utils/updateMsgsDataCache.ts` sin disparar *refetches* completos. Al unirse o salir miembros de un grupo, se invalida `["recipientsCryptoKeys", chatId]` para recalcular los destinatarios del cifrado.
- **Separación estricta de estado:**
  - **Estado de servidor (TanStack Query):** `staleTime` de 60 s, `refetchOnWindowFocus: false` y `retry: 1`. Los *likes* de publicaciones (`useTogglePostLike.ts`) e historias (`useToggleLikeStory.ts`) implementan **actualización optimista inmediata** en todas las cachés afectadas con **debounce de 250 ms y coalescencia de clics**: una ráfaga par cancela la mutación sin enviar peticiones HTTP, una ráfaga impar dispara una sola petición y ante error se revierte al *snapshot* base capturado antes de la ráfaga.
  - **Estado global de UI y tiempo real (Zustand):** 15 stores pequeños en `src/hooks/` gestionan usuario actual (`useCurrentUser`), presencia (`useSocketStore`), indicadores efímeros (`useUsersTyping`, `useUsersRecordingAudio`), contadores globales (`useUnreadChats`, `useUnseenNotifications`, sincronizados con `document.title` vía `useTitleNotificationsCounter`), chat temporal y modales globales.
- **Presencia, confirmaciones de lectura y audio en vivo:** `MessageItem` usa `IntersectionObserver` (`threshold: 0.5`) para emitir `messageSeenBy` solo cuando el destinatario visualiza realmente el mensaje; `useAudioRecording` encapsula `MediaDevices` y `MediaRecorder` generando archivos `.webm` (`audio/webm;codecs=opus`), emitiendo `recordingAudio`/`stoppedRecordingAudio` y liberando los *tracks* del micrófono ante cancelación, error de hardware o desmontaje prematuro.

### UX, Accesibilidad y Modo Oscuro

- **Sistema de temas (`light` / `dark` / `system`):** `ThemeProvider.tsx` (`next-themes`) alterna la clase `.dark` en el documento respetando la preferencia del sistema sin parpadeos de transición (`disableTransitionOnChange`). `src/index.css` define tokens semánticos en espacio de color **OKLCH** y `@custom-variant dark (&:where(.dark, .dark *))`. `ThemeToggle.tsx` ofrece selector en barra lateral, botón compacto en `AuthLayout` y submenú dentro de opciones secundarias, mientras `AllProviders.tsx` sincroniza el tema oscuro de **Clerk** (`@clerk/themes`) con `resolvedTheme`.
- **Interfaz *Mobile-First* y navegación adaptativa:** `Sidebar.tsx` mide dinámicamente su ancho con `ResizeObserver` (`useSidebarWidth`) para ajustar el *layout* principal en pantallas `>= 700px`; en pantallas pequeñas, `MobileNavSidebar.tsx` renderiza un *drawer* lateral accesible con Vaul. Las vistas se dividen por ruta con `React.lazy` y *skeletons* dedicados por dominio (`PostCardSkeleton`, `ProfileHeaderSkeleton`, `ChatListItemSkeleton`, `NotificationSkeleton`, `StoryCardSkeleton`).
- **Pipeline multimedia e interacciones ricas en cliente:**
  - **Compresión y recorte de imágenes:** `useImagePicker` procesa hasta 10 imágenes en paralelo convirtiéndolas a WebP en Web Worker (`browser-image-compression`, calidad inicial `0.75`). Antes de publicar, `ImageCropperModal` (`react-image-crop` + Canvas 2D) permite recorte libre o con relación de aspecto bloqueada mapeando coordenadas a la resolución natural de la imagen.
  - **Editor interactivo de historias:** `CreateStoryModal` + `useStoryTextPlacement` permiten arrastrar el texto por puntero o teclado (flechas + `Shift`, `Home` para centrar), muestran guías de centrado, respetan márgenes seguros y recalculan el tamaño de fuente máximo que cabe sin desbordamiento al escribir o pegar texto.
  - **Autocompletado de hashtags:** `HashtagsPopover` (`cmdk` en `createPortal`) calcula las coordenadas del *caret* en el `textarea`, aplica *clamping* al *viewport* (con *flip* vertical automático), pagina resultados infinitamente y permite crear nuevos hashtags al vuelo.
- **Resiliencia en arranque y errores:** `App.tsx` ejecuta un `GET /ping` con hasta 6 reintentos antes de habilitar consultas autenticadas para tolerar arranques en frío del servidor; `main.tsx` envuelve el árbol en `QueryErrorResetBoundary` + `react-error-boundary` para ofrecer recuperación controlada con `ErrorPage`.

### Seguridad del Cliente

- **Autenticación y sesión desacoplada:** `AuthProvider.tsx` aísla los hooks de Clerk (`useAuth`, `useUser`) tras un contexto interno (facilitando tanto el desacoplamiento como las pruebas). Una vez listo el servidor, `setupAxiosInterceptors` inyecta `Authorization: Bearer <token>` en cada petición y devuelve una función de limpieza ejecutada al desmontar.
- **Control de ciclo de vida de cuenta:**
  - `ProtectedRoute` y `NoAuthRoute` restringen el acceso según el estado de sesión.
  - Si `currentUser.isDisabled` es `true`, `Layout.tsx` bloquea el acceso a la aplicación y presenta `DisabledAccountScreen.tsx` con opción de reactivación inmediata o cierre de sesión.
  - La eliminación permanente de cuenta (`useDeleteUserAccount.ts`) está protegida con `useReverification` de Clerk para exigir reautenticación reciente antes de invocar `DELETE /api/users/delete-account`.
- **Bloqueos bidireccionales en tiempo real:** Al bloquear o desbloquear un usuario (`useBlockUser.ts`), el evento Socket.io `userBlocked` actualiza en vivo `ChatInbox.tsx` ocultando el campo de entrada y mostrando el aviso correspondiente a cada parte; al visitar un perfil bloqueado o deshabilitado (`ProfilePage.tsx`), los códigos `ACCOUNT_STATUS` renderizan una pantalla de indisponibilidad sin exponer datos del perfil.
- **Subida directa firmada a ImageKit:** El frontend nunca almacena llaves privadas de almacenamiento ni envía archivos pesados a través del servidor Node.js para posts/chats. `filesUploader.ts` solicita firmas temporales individuales (`POST /api/storage/upload-signature`), ejecuta subidas paralelas directas a ImageKit con `Promise.allSettled` y, ante fallos parciales, lanza `FilesUploadError` adjuntando los `fileId` subidos para trazabilidad.

---

## Estrategia de Testing

La carpeta `tests/` implementa pruebas unitarias y de integración verificadas con **Vitest 4** y **JSDOM** bajo la premisa de probar comportamiento observable por el usuario (consultas accesibles con React Testing Library y eventos reales con `@testing-library/user-event`).

- **Suite verificada:** **51 archivos de prueba** y **333 casos de prueba pasando** (`vitest --no-watch`), distribuidos en:
  - `tests/components/` (20 archivos: chat, posts, stories, comments, profile, crypto screens, `SocketManager`, `RouteGuards`, modales y recorte de imagen)
  - `tests/pages/` (8 archivos: `HomePage`, `MessagesPage`, `ProfilePage`, `DiscoverPage`, `PostPage`, `StoriesPage`, `NotificationsPage`, `UpdateCryptoKeysPage`)
  - `tests/services/` (8 archivos: contratos de TanStack Query, optimismo/coalescencia de likes y claves temporales)
  - `tests/utils/` (11 archivos: criptografía híbrida, derivación PBKDF2, subida firmada, caché de mensajes, compresor, recortador, posicionamiento de texto y parsers)
  - `tests/hooks/` (2 archivos: `useAudioRecording` y `useTitleNotificationsCounter`)
  - `tests/layouts/` (2 archivos: bootstrap de `App` y reglas responsivas de `Layout`)
- **Infraestructura de pruebas:**
  - `setupTests.ts` levanta y resetea **MSW v2** (`tests/mocks/server.ts`) con handlers y *factories* de `@faker-js/faker` por dominio, y configura polyfills/mocks globales de `window.matchMedia`, `ResizeObserver`, `hasPointerCapture`, `scrollIntoView` y `document.elementFromPoint`.
  - `tests/Providers.tsx` provee un entorno aislado con `QueryClient` (`retry: false`), `MemoryRouter`, `AllProviders`, `ImageKitProvider` y `ErrorBoundary`.
  - **WebSockets y APIs del navegador:** `tests/mocks/socket/socketMock.ts` (`createSocketMock`) permite simular eventos del servidor con verificación de limpieza de *listeners* (`getListenerCount`); `jsdom-testing-mocks` simula `IntersectionObserver` para scroll infinito; `useAudioRecording.test.tsx` simula `MediaRecorder` y `navigator.mediaDevices.getUserMedia`; y las suites de recorte simulan el contexto 2D de Canvas.
  - **Criptografía real en tests:** Las pruebas de E2EE ejercitan la implementación real de `window.crypto.subtle` (RSA-OAEP, AES-GCM, PBKDF2) reutilizando una caché en memoria de pares RSA (`getCachedMockKeyPair` en `tests/mocks/cryptoKeys/factories.ts`) para evitar el costo de generar llaves de 2048 bits en cada caso.
  - **Cobertura:** Configurada en `vitest.config.ts` con `@vitest/coverage-v8` (`reporter: ["text", "html"]`) sobre `src/**/*.{ts,tsx}`.

### Métricas de Coverage

| Métrica | Porcentaje |
| :--- | :---: |
| Statements | `84%` |
| Branches | `77%` |
| Functions | `77%` |
| Lines | `85%` |

### Comandos de Ejecución de Pruebas

```bash
# Ejecución única de toda la suite (ideal para CI)
npm test

# Modo interactivo en observación
npm run test:watch

# Interfaz visual de Vitest UI
npm run test:ui

# Ejecución única con reporte de cobertura (V8: consola + HTML en ./coverage)
npm run test:coverage
```

---

## Demo Visual

### Feed Principal e Interacciones
![Feed principal con historias, publicaciones y navegación lateral](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/1ad92b242284039.6969a806a4980.jpg)

### Mensajería Cifrada (E2EE) y Multimedia

| Bandeja y desbloqueo / chats | Conversación cifrada en tiempo real |
| :---: | :---: |
| ![Lista de conversaciones y acceso al chat cifrado](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/81b09b242284039.6969a806a257c.jpg) | ![Mensajería privada cifrada de extremo a extremo](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/f0f6f2242284039.6969a806a43e2.jpg) |
| ![Envío multimedia e interacciones en chat](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/33391f242284039.6969a806a3cad.jpg) | ![Gestión de chats grupales y opciones de conversación](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/5e4c4d242284039.6969a806a5475.png) |

### Perfil y Gestión de Cuenta

| Vista de perfil y pestañas | Edición de perfil y controles de privacidad |
| :---: | :---: |
| ![Perfil de usuario con portada, publicaciones y seguidores](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/d14cb5242284039.6969a806a6a34.png) | ![Modal de configuración y gestión de cuenta](https://mir-s3-cdn-cf.behance.net/project_modules/fs_webp/294bd3242284039.6969a806a37c0.jpg) |

## Instalación Local, Variables de Entorno y Scripts

### Prerrequisitos

- **Node.js** `>= 20` (LTS recomendado) y **npm**
- Instancia local o remota del [Repositorio Backend de SnapGram](https://github.com/guzzz-12/snapgram-backend) en ejecución
- Proyecto configurado en **Clerk** (clave pública) y cuenta en **ImageKit** (clave pública y firmas provistas por el backend)

### Puesta en Marcha

```bash
# 1. Clonar el repositorio
git clone https://github.com/guzzz-12/snapgram.git snapgram-frontend
cd snapgram-frontend

# 2. Instalar dependencias
npm install

# 3. Crear el archivo .env en la raíz con las variables definidas en la tabla inferior

# 4. Iniciar el servidor de desarrollo (Vite)
npm run dev
```

### Variables de Entorno

Variables referenciadas mediante `import.meta.env.VITE_*` en `src/`:

| Variable | Obligatoria | Ejemplo ficticio | Uso en el frontend |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | Sí | `http://localhost:4000/api` | `baseURL` de la instancia de Axios (`src/utils/axiosInstance.ts`) para todas las peticiones REST. |
| `VITE_SERVER_URL` | Sí | `http://localhost:4000` | Origen base para la conexión Socket.io (`src/utils/socket.ts`) y la petición directa de eliminación de cuenta (`useDeleteUserAccount.ts`). |
| `VITE_CLERK_PUBLISHABLE_KEY` | Sí | `pk_test_Y2xlcmstZXhhbXBsZS0wMC5jbGVyay5hY2NvdW50cy5kZXYk` | Clave pública de Clerk requerida por `AllProviders.tsx` y `tests/Providers.tsx`. |
| `VITE_IMAGEKIT_PUBLIC_KEY` | Sí | `public_AbCdEfGhIjKlMnOpQrStUvWxYz=` | Clave pública usada en las subidas directas firmadas desde `src/utils/filesUploader.ts`. |

> _Nota:_ En `src/main.tsx` el `urlEndpoint` de `ImageKitProvider` está configurado directamente en el cliente; si utilizas tu propia cuenta de ImageKit, actualiza ese endpoint para que coincida con tu `VITE_IMAGEKIT_PUBLIC_KEY`.

### Scripts Disponibles (`package.json`)

| Script | Comando | Descripción |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | Levanta el servidor de desarrollo con HMR. |
| `npm run build` | `tsc -b && vite build` | Verifica tipos TypeScript del proyecto y genera el bundle de producción en `dist/`. |
| `npm run lint` | `eslint .` | Ejecuta ESLint sobre todo el repositorio. |
| `npm run preview` | `vite preview` | Sirve localmente el build generado en `dist/` para validación previa al despliegue. |
| `npm test` | `vitest --no-watch` | Ejecuta las 51 suites de prueba una sola vez sin modo observación. |
| `npm run test:watch` | `vitest` | Ejecuta Vitest en modo interactivo con re-ejecución al guardar. |
| `npm run test:ui` | `vitest --ui` | Abre el panel web interactivo de Vitest UI. |
| `npm run test:coverage` | `vitest --no-watch --coverage` | Ejecuta la suite completa y genera el reporte de cobertura V8 en terminal y `./coverage`. |
