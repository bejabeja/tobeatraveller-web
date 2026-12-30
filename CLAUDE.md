# tobeatraveller - Directrices de implementación

Monorepo con tres paquetes: `api/` (backend), `client/` (web), `mobile/` (Expo, ver `mobile/CLAUDE.md` → `mobile/AGENTS.md`), y `shared/` (código común entre client y mobile).

> Nota: el skill `new-endpoint` describe una arquitectura TypeScript + tsoa + Drizzle. **No es el estado actual del código.** `api/` es JS plano (ESM) con SQL crudo vía `pg`. Estas directrices documentan lo que el código realmente hace hoy; ignora la parte de tsoa/Drizzle del skill hasta que haya una migración real.

## Arquitectura API (`api/src`)

Capas estrictas, no saltarse ninguna ni mezclar responsabilidades:

- **Router** (`routes/*Router.js`): construye el grafo de dependencias a mano (`new XRepository()`, `new XService(...)`, `new XController(...)`) y registra las rutas con `.bind(controller)`. No hay contenedor de IoC central; cada router arma lo que necesita.
- **Controller** (`controllers/*Controller.js`): solo HTTP. Valida el body con Zod (`safeParse`), si falla llama a `next(new ValidationError(...))`. El resto va en `try/catch` con `next(error)`. Nunca contiene lógica de negocio ni queries.
- **Service** (`services/*Service.js`): lógica de negocio. Lanza los errores custom (nunca el repositorio). Orquesta varios repositorios/servicios (p. ej. `CommentsService` dispara `NotificationsService` de forma fire-and-forget con `.catch(() => {})` cuando el efecto secundario no debe romper la respuesta principal).
- **Repository** (`repositories/*Repository.js`): acceso a datos con SQL parametrizado (`client.query(text, params)`, nunca interpolación de strings). No lanza errores de negocio; devuelve `null`/`undefined`/filas crudas y deja que el service decida.

### Errores

- Clases en `errors/`: `AuthError`, `ConflictError`, `NotFoundError`, `ValidationError`, todas extendiendo `BaseError` (con `statusCode`).
- Se lanzan desde el service, se capturan en el controller y se pasan con `next(error)`.
- `middlewares/errorHandler.js` es el único sitio que traduce `BaseError` a la respuesta HTTP, loguea con `logger.error` si `status >= 500` y reporta a Sentry. No dupliques ese mapeo en otro sitio.

### Validación

- Esquemas Zod centralizados en `utils/schemasValidation.js` (o en `@tobeatraveller/shared` si el esquema se comparte con el cliente). No definas esquemas ad hoc dentro de un controller.
- Controller valida con `safeParse`; si falla, primer mensaje de error (`result.error.errors[0]?.message`) o un mensaje fijo, envuelto en `ValidationError`.

### Logging

- Usa `logger` de `utils/logger.js` (`info`/`warn`/`error`/`debug`), no `console.*` directo, salvo casos fire-and-forget ya existentes que solo loguean a `console.error` en un `.catch()` puntual.

### Convenciones generales API

- ESM: imports siempre con extensión `.js`.
- IDs: `uuidv4()` (paquete `uuid`), no autoincrementales.
- Nombres de archivo: `xxxController.js`, `xxxService.js`, `xxxRepository.js`, `xxxRouter.js` (camelCase, sin guiones).
- Columnas SQL en `snake_case`, mapeadas a `camelCase` en el objeto que devuelve el repository.
- `standard` está en `devDependencies` pero no refleja el estilo real: el código existente usa punto y coma e indentación de 4 espacios en todo `api/src`, mientras que `standard` exige sin punto y coma y 2 espacios (`npx standard` reporta cientos de errores en archivos ya existentes sin tocar). No ejecutes `standard --fix`: reescribiría casi todo el código. Sigue el estilo real (punto y coma, 4 espacios), no el que sugiere el nombre del paquete. Ejecuta `npm run test` en `api/` antes de dar por cerrado un cambio de lógica de negocio.

## Testing (`api/src/__tests__`)

- Framework: Vitest. Estructura en espejo: `__tests__/services/`, `__tests__/repositories/`, `__tests__/models/`.
- Testea `services` con repositorios mockeados a mano (objetos planos con `vi.fn()` por método usado), no mocks automáticos de módulo salvo que ya sea el patrón en ese archivo.
- Los tests de repository que sí existen (p. ej. `itineraryRepository.buildFilters.test.js`) prueban construcción de queries/lógica pura, no contra una DB real.
- No añadas tests de integración contra Postgres real a menos que el usuario lo pida explícitamente; no es el patrón actual.
- Añade test siempre que tenga sentido, no solo en `api/`: lógica de negocio nueva o modificada, un bug que se acaba de arreglar (regresión), o una función en `shared/` cuyo comportamiento es fácil de romper en silencio (p. ej. que dependa de `authFetch` en vez de `fetch`). Si `shared/` u otro paquete no tiene infraestructura de test todavía, es válido añadirla cuando el fix concreto lo justifique, no como preparación especulativa.
- Sigue las prácticas habituales del oficio (en la línea de Kent Beck/Martin Fowler), adaptadas al estilo ya existente en este repo:
  - **Comportamiento, no implementación**: testea lo que la función devuelve o el efecto que produce (la query que construye, el error que lanza, el header que manda), no sus detalles internos. Si refactorizas sin cambiar el comportamiento, los tests no deberían necesitar tocarse.
  - **Arrange-Act-Assert**: cada test prepara el estado, ejecuta una única acción y verifica el resultado; nombres de test que describan el comportamiento esperado ("arroja NotFoundError si el itinerario no existe"), no el nombre del método.
  - **Al arreglar un bug, el test es el que documenta el bug**: escribe el caso que reproduce el fallo (falla con el código viejo, pasa con el fix) en vez de solo un test genérico de la función; ese test es la prueba de que no vuelve a pasar.
  - **TDD cuando la lógica es no trivial**: para reglas de negocio o parsing/validación con casos borde, escribir el test antes de la implementación ayuda a acotar el comportamiento esperado; no es obligatorio para cambios triviales.
  - **Pirámide de tests**: prioriza unitarios rápidos con dependencias mockeadas (el patrón ya usado en `api/`); evita tests de integración lentos o frágiles salvo que aporten algo que el unitario no puede cubrir.

## Frontend (`client/src`)

Stack: React 19, Redux Toolkit-style con **thunks manuales** (no slices de RTK, no `createAsyncThunk`), React Router v7, react-hook-form + Zod, react-i18next, Sass.

- **Store** (`store/<domain>/`): `xxxActions.js` (action types como constantes + thunks `(dispatch) => {...}` con patrón start/success/fail), `xxxReducer.js`, `xxxSelectors.js` (selectors puros `state => ...`). No metas lógica de fetch en el componente ni en el reducer.
- **Services** (`services/*.js`): wrappers de `fetch` puro. Patrón: construir `baseUrl` desde `import.meta.env.VITE_API_URL`, `if (!response.ok) await parseError(response, 'mensaje')`, devolver `response.json()`. Si el endpoint ya existe en `@tobeatraveller/shared` (usado también por mobile), re-exporta desde ahí (`export { fn } from '@tobeatraveller/shared'`) en vez de duplicar la implementación.
- **Hooks** (`hooks/use*.js`): lógica de UI con estado local + llamada a `services/`; no acceden a `fetch` directamente.
- **Componentes**: funcionales, un componente por carpeta bajo `components/<área>/` o `pages/<página>/`. Estilos en Sass co-ubicados.
- Errores de usuario visibles vía `react-hot-toast`, no `alert`.

## Sistema de diseño (web)

Los valores viven en `client/src/index.scss` como variables CSS (los colores de marca, en `shared/src/utils/constants/colors.js`, que también usa el móvil). Pantalla nueva o modificada: usa las variables, no tamaños, colores, esquinas ni sombras sueltas. Si falta un nivel, se añade ahí, no en la pantalla.

- **Color**: naranja solo para «haz esto»: la acción principal y lo activo del menú (sobre `--primary-light`). Petróleo (`--accent-color`) para enlaces, títulos pequeños («DÍA 1»), lo elegido, el campo en el que se escribe y «Crear viaje» (menú y «+»). Superficies: panel petróleo para el dato principal de la pantalla (uno), `--accent-light` en Suministros y avisos tranquilos, `--sand-color` en Listas y Diario, `--primary-light` solo para avisos que urgen (texto en `--primary-color-hover`), blanco en el resto. Iconos de contenido en `--text-paragraph-color`. Rojo (`--error-color`) solo para borrar y para errores. Página crema (`--page-color`), tarjetas blancas. Sin degradados, salvo el oscurecido sobre fotos.
- **Texto**, un nivel por función: `--text-page` (título de página, uno por pantalla), `--text-section` (sección), `--text-subsection` (día, bloque), `--text-card` (tarjeta o ventana), `--text-body`, `--text-small` (secundario), `--text-label` (etiquetas). El título de una sección nunca es mayor ni igual que el de su página.
- **Grosor**: `--weight-bold` en títulos, `--weight-semibold` en tarjetas y botones. El texto normal no va en negrita.
- **Botones**: un solo `btn--primary` por página. `btn--secondary` y `btn--ghost` para el resto (48 px; con `btn--sm`, 44 px, los que van muchos juntos o al lado de un campo), `btn--outline` (borde petróleo) para seguir, `btn--link` para el que se lee como enlace. Todo lo que se toca mide al menos 44 px.
- **Cajas**: un solo nivel, blanca, `--radius-lg`, sin borde ni sombra. Dentro se separa con líneas o espacio, nunca con otra tarjeta. Los campos sí llevan borde (`--control-border-color`). `--shadow-floating` solo en lo que flota sobre la página.
- **Espacios**: `--space-*` y `--section-gap` entre secciones. Mismo ancho en todas las páginas (`--content-width`, con `.section__container`); formularios y textos legales pueden ser más estrechos.
- **Iconos**: de línea, desde `client/src/assets/icons.js`. Sin emojis en la interfaz.
- **Ventanas**: `Sheet` (sube desde abajo en móvil, centrada en el resto) y `Modal` para confirmar. No crear otras por pantalla.
- **Avisos y vacíos**: `Notice` (`error`, `done`, `warning`, `offline`) para lo que se queda en la página, `EmptyState` para lo que está vacío.
- **Cabeceras**: `SectionHeader` para las secciones, `ToolHeader` para las herramientas, `PageHeader` (con `.inner-page`) para las páginas a las que se entra desde otra, como Ajustes o Ayuda. No crear otras por pantalla.
- **Móvil primero**: la web en el móvil es lo más importante de la plataforma, por delante del ordenador y de la app nativa. Se diseña y se comprueba primero a 360, 390 y 430 px (también ventanas, errores, vacíos y sin conexión), y luego en ordenador. Hasta 767 px hay barra inferior; de 768 a 1023 px, menú estrecho; desde 1024 px, menú completo. La flecha de volver es solo del móvil: desde 768 px la salida es el menú (en los pasos de crear un viaje se queda).
- **Contraste**: al menos 4,5:1 en el texto normal.
- **Excepciones**: foto de portada y celebraciones conservan su estilo propio. La portada sin sesión usa `--text-cover` y `--text-cover-section`, y repite «Crear mi cuenta gratis» arriba y en el cierre, que nunca se ven a la vez.
- **App nativa** (`mobile/`): sigue las mismas reglas con los valores de `mobile/src/utils/styles.js` (`THEME`, `TEXT`, `RADIUS`, `FIELD_BOX`, `CHIP`). Los formularios guardan con `SaveBar` y los iconos de contenido salen de `utils/contentIcons.js`. Los sellos del pasaporte, el resumen del año y las imágenes para compartir conservan su estilo propio.

## Flujos de usuario (web y mobile)

Todo flujo nuevo o modificado tiene que sentirse natural y amable, sin callejones sin salida. Antes de darlo por cerrado, recórrelo como lo haría la persona por todas sus ramas (vacío, error, sin conexión, sin permiso o sin plan, recién creado, a medias) y comprueba:

- **Siempre hay un paso siguiente**: cada pantalla de error, estado vacío o aviso ofrece una acción concreta (reintentar, añadir, completar, volver). Nunca solo un mensaje.
- **No ofrecer lo que va a fallar**: si a la acción le falta algo (p. ej. publicar un viaje sin lugares), el botón lleva a completarlo en vez de dejar que la API lo rechace.
- **Llevar al sitio exacto**: un enlace para completar algo abre esa parte (p. ej. `#edit-places`), no el principio de un formulario largo.
- **Retomar lo que quería hacer**: cuando completa lo que faltaba, se le vuelve a ofrecer la acción original en un toque.
- **Decir pronto lo que ya se sabe**: si ya se sabe que no puede (plan, permisos), se le dice al pulsar, no después de varios pasos.
- **Mensajes que explican y orientan**: qué ha pasado y qué puede hacer, en su idioma, traducidos en los 6 locales. "Algo ha ido mal" solo cuando de verdad no se sabe la causa.
- **Un aspecto para cada tipo de error**: avisos con los toasts de `CustomToaster`, fallos al cargar una lista con `LoadError`, página que falla con `Error`. No inventar estilos nuevos por pantalla.
- **Una sola llamada a la acción por cosa**: no repetir el mismo botón dos veces en la misma pantalla.
- **La regla también en la API**: si el cliente impide algo, la API lo rechaza igual en todas sus entradas (crear, editar, atajos).
- **Web y mobile**: si el flujo existe en las dos, revisa las dos o di explícitamente cuál queda pendiente.

## Código compartido (`shared/`)

- `@tobeatraveller/shared` centraliza `services/`, `utils/` (incluye `schemasValidation.js`, `parseError.js`, `authFetch.js`) y `store/store.js` usados por `client` y `mobile`.
- Antes de escribir un service, util o schema de validación nuevo en `client/`, comprueba si ya existe (o debería vivir) en `shared/` para que mobile lo reutilice.

## Reglas generales (todo el repo)

- Toda feature nueva o modificada debe cumplir con el RGPD y demás normativa europea de protección de datos aplicable (minimización de datos, base legal para tratar datos personales, derecho de acceso/portabilidad/supresión, trazabilidad de quién accede o modifica qué dato y cuándo, retención acotada en vez de indefinida). Antes de guardar un dato personal nuevo (email, IP, user-agent, ubicación, etc.) o de exponer un endpoint que lea/modifique datos de usuarios, evalúa si hace falta: registrar el evento en `auditLogService` (`api/src/utils/auditEvents.js`), acotar quién puede leerlo (rol), y si necesita una política de retención/purga en vez de guardarse para siempre.
- No introducir TypeScript, tsoa ni Drizzle en `api/` salvo que el usuario lo pida explícitamente como migración; mantener consistencia con el JS plano existente.
- No añadir abstracciones, capas o "por si acaso" que el código actual no tiene (ej. no crear un IoC container, no envolver `fetch` en una librería nueva).
- Antes de tocar `mobile/`, lee `mobile/AGENTS.md`: Expo SDK 56 cambió respecto a versiones previas, no asumas comportamiento de versiones anteriores.
- No usar em-dashes (—) en código, comentarios, commits ni en la documentación. Usar coma, punto y coma o punto seguido en su lugar.
- Seguir principios SOLID y Clean Code:
  - **SRP**: cada clase/función hace una sola cosa (un service no valida HTTP, un repository no decide reglas de negocio).
  - **Acoplamiento**: inyectar dependencias por constructor (como ya hace el código), no importar/instanciar una dependencia concreta dentro de la lógica de otra capa.
  - **Naming**: nombres descriptivos y sin abreviar (`itineraryRepository`, no `itinRepo`); mismo término para el mismo concepto en toda la capa.
  - **Dead code**: no dejar código comentado, imports sin usar ni funciones/ramas inalcanzables; si algo deja de usarse, se borra.
  - **Magic values**: sin números o strings mágicos sueltos en la lógica; extraer a una constante con nombre cuando el valor no es evidente por sí mismo.
- No añadir comentarios innecesarios en el código. Solo comentar cuando explique un porqué no obvio (una restricción oculta, un workaround, un comportamiento que sorprendería a quien lea el código); nunca comentar qué hace el código si el nombre ya lo dice.
