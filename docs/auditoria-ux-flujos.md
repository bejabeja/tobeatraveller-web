# Auditoría UX de flujos: cliente web

Fecha: 2026-12-11.

**Alcance:** lectura del código de `client/src`: el router, las ~60 páginas y los componentes compartidos (navbar, diálogos, estados vacíos y de error). No se ha probado la app en el navegador. En `mobile/` se ha hecho una pasada más corta, el 2026-12-11, sobre: cargas que fallan y se muestran como lista vacía o ficha vacía (perfil, Guardados, Comunidad, Mis viajes), "Seguir" que falla sin avisar, botones solo con icono sin nombre accesible, formularios que pierden lo escrito al salir (editar viaje, editar ruta hecha con IA, contacto, feedback), ajustes y suscripción. Lo encontrado está arreglado salvo lo que figura en el plan de acción. Los hallazgos salen del código, con referencias a archivo y línea en el momento del audit. Los que dependen de cómo se ve la pantalla van marcados como **[verificar]**.

Solo recoge lo que queda por hacer: lo ya resuelto se retira.

---

## Fase 1: Mapa de flujos

| # | Flujo | Recorrido |
|---|---|---|
| 1 | **Registro** | `/register` (email, usuario, contraseña, código de invitación plegado, 2 casillas) → `/welcome` → el paso "¿Por dónde empiezas?" (gastos / provisiones / lista) o "Omitir" → seguir a vanlifers → `redirectTo` o `/` |
| 2 | **Login / recuperar contraseña** | `/login` → `redirectTo` o `/`. `/forgot-password` → email → `/reset-password?token` → login |
| 3 | **Verificar email** | Banner en la app → enlace → `/verify-email?token` → confirmado, o inválido con "reenviar" |
| 4 | **Acceso protegido** | Ruta privada → `PrivateLayout` (skeleton mientras comprueba la sesión) → `/login` con `redirectTo` → vuelta a la página |
| 5 | **Home** | Visitante: rutas en van → destacados → personas → mapa → features → CTA de registro. Con sesión: VanToday → noticias → pestañas Descubrir / Siguiendo |
| 6 | **Explorar** | `/explore` → filtros + mapa + orden → tarjeta → `/itinerary/:id` (los filtros se guardan en la URL) |
| 7 | **Búsqueda global** | Lupa → diálogo con destacados → escribir → viajes y personas → navegar |
| 8 | **Crear ruta** | Botón "+" → `/create-itinerary`: asistente de 5 pasos (básico, fechas, viajeros y presupuesto, lugares con la opción de generarlos con IA, fotos y visibilidad) → `/itinerary/:id` con aviso de "publicado". El borrador guarda también las fotos, en el navegador. `/create-experience` redirige aquí |
| 9 | **Editar ruta hecha con IA** | Las rutas creadas antes con el formulario de IA se editan en `/experience/edit/:id` |
| 10 | **Detalle de viaje** | Like, compartir, clonar, guardar, reportar. El dueño: editar, clonar, borrar (con modal) |
| 11 | **Editar viaje** | `/itinerary/edit/:id` o `/experience/edit/:id` → un solo formulario largo → guardar o cancelar (confirma si hay cambios) |
| 12 | **Perfil** | `/profile/:id` o `/:handle` → pestañas Mis viajes / Guardados → filtros y visibilidad → seguidores, pasaporte |
| 13 | **Herramientas van** | `/van-log`, `/supplies`, `/packing-checklist[/:id]`, `/life-diary` → lista → modal de alta o edición → borrar con deshacer (modal solo al borrar una lista entera) |
| 14 | **Social** | `/community`, seguir, notificaciones, `/invite`, `/recap`, pasaporte compartible, celebraciones de logros |
| 15 | **Cuenta y ajustes** | `/account` (hub en móvil) → `/settings` (cuenta, plan, notificaciones, exportar datos, borrar cuenta) → `/profile/edit/:id` |
| 16 | **Suscripción** | `/subscription` (planes beta mientras el billing está apagado) → checkout o gestión |
| 17 | **Errores** | `ErrorBoundary` (con reintentar). Lo que no existe (una ruta, un viaje inexistente o privado, un perfil que no existe o no está disponible) → `NotFound` con Explorar y Home. Lo que no se pudo cargar → `Error` con reintentar y Home |

---

## Fase 2: Auditoría por flujo

Leyenda: **F** fricción, **E** estados de interfaz, **N** navegación y consistencia, **P** oportunidad de producto.

Las acciones con icono universal (cerrar ✕, volver, limpiar la búsqueda, flechas del carrusel, editar y borrar con lápiz y papelera) se quedan como están: tienen `aria-label` y se entienden por convención.

---

## Fase 3: Plan de acción

### Resumen ejecutivo
La base es sólida: borradores, `redirectTo`, skeletons por página, confirmación al descartar en formularios y modales, reintentar en los errores de carga, accesibilidad cuidada en los diálogos y deshacer al borrar en las herramientas. No queda nada pendiente de este audit. Comprobado en el navegador, en escritorio y en español, el 2026-12-11: "Copiar a mis viajes" con su texto y su confirmación, "Denunciar" y "Bloquear" en el "⋯" del perfil, y el mapa de Explorar con los nombres en español. También en el ancho de un móvil (375×667): la cabecera del viaje crece con el título y el botón de copiar sin meterlos bajo sus botones, y el "⋯" del perfil cabe en pantalla.

### Deuda UX menor
- [ ] App, "Descargar mis datos" (`SettingsScreen.js`, `handleDownloadData`): el JSON con todos los datos personales se escribe en la caché de la app y no se borra después de compartirlo; queda ahí hasta que el sistema limpie la caché. Borrarlo justo después de `shareAsync` puede romper el envío en Android, si la app de destino lee el archivo más tarde. Probar en un móvil antes de decidir cuándo borrarlo (`file.delete()`, SDK 56) o si basta con borrar el anterior al exportar de nuevo.

### RGPD
Lo hecho en este audit no guarda datos personales nuevos. Las fotos del borrador de una ruta, ya hecho, se guardan solo en el navegador (IndexedDB), nunca en el servidor, y se borran con el borrador: al publicar, al descartar, al cerrar sesión y a los 30 días. La política de privacidad ya lo dice.
