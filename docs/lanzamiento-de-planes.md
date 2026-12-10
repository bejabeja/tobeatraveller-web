# De la beta a los planes de pago

Estado: diseño. Solo se han anunciado los precios y el año (2027), nunca un día. Mientras `BILLING_ENABLED` esté apagado, todo Premium está desbloqueado y la web y la app lo presentan como beta.

## Reglas ya decididas

- Lo que alguien crea durante la beta es suyo. El día que se enciendan los límites conserva el acceso completo a lo que ya tiene (ver, editar, borrar, exportar); solo se bloquean las altas nuevas. Los tests de `vanLogService` lo fijan.
- Aviso de al menos 30 días por correo y en la app antes de encender nada. Durante la beta, la página de planes enseña los precios (2,99 €/mes, 14,99 €/año) con "Llega en 2027": solo el año, nunca un día, hasta tener Stripe, las cuentas de las tiendas y el IVA resueltos. El año está en `PLANS_LAUNCH_YEAR` (shared, `premiumFeatures.js`).
- Quien ya paga una suscripción puede gestionarla, cancelarla o reanudarla aunque la facturación esté apagada: solo se bloquea empezar una nueva, y los avisos de fin de prueba siguen saliendo.
- Los referidos se premian al lanzar: mientras la facturación está apagada el referido queda pendiente, y un cron diario (`/referrals/scheduled-settle`) lo liquida en cuanto `BILLING_ENABLED` está encendido. Pasa por el mismo tope mensual, auditoría y notificaciones que el pago en vivo. El tope cuenta por el mes en que se hizo la invitación, no por el mes en que se paga, para que el día del lanzamiento no se junten todos los meses de la beta en uno. Cada ejecución paga las que caben en 8 segundos y deja el resto (`deferred`) para la siguiente.
- Qué va detrás de Premium se decide con datos: el panel interno "Límites" cuenta cuántos miembros gratis ya llegan al tope de cada herramienta.

## Precio de fundador (pendiente de decidir)

Idea: quien se registra durante la beta conserva un precio anual reducido (propuesta: 9,99 € al año) mientras su suscripción siga activa.

### Decisiones abiertas

1. Quién es fundador. Opción A (recomendada): quien creó la cuenta antes de una fecha de corte (`FOUNDER_CUTOFF`, config), derivado de `users.created_at`, sin dato nuevo. Opción B: los primeros N; exige una columna `founder_at` sellada en el registro con un `UPDATE` atómico contra el tope, y se desajusta si alguien borra su cuenta.
2. Qué significa "para siempre". Propuesta: mientras la suscripción no se interrumpa. Si cancela y vuelve, paga el precio vigente. No transferible. Debe quedar escrito en los términos antes de anunciarlo.
3. Precio por plataforma. En web se sostiene con un segundo precio en Stripe (o un cupón `forever`) elegido por el servidor al crear la sesión de pago según la elegibilidad. En móvil (RevenueCat) hace falta un producto aparte en cada tienda y una oferta dirigida solo a fundadores; las tiendas se quedan una comisión, así que el ingreso neto es menor. Alternativa: precio de fundador solo en web.
4. Si hay equivalente mensual o solo anual.
5. IVA: el precio mostrado a consumidores de la UE lleva el IVA incluido. Los importes que ya se enseñan en la beta son los previstos: confirmar con el gestor que el IVA de la UE (sin umbral para una empresa de fuera de la UE que vende servicios digitales a particulares) cabe en ellos antes de cobrar.

### Lo que habría que construir una vez decidido

- `config`: `founderCutoff` (o el tope) y `stripePriceIdAnnualFounder`.
- `utils/entitlements.js`: `isFounder(user)` junto a `hasFullAccess`.
- `subscriptionService.createCheckoutSession`: elegir el precio según `isFounder`, con test de que un no fundador nunca recibe el precio reducido.
- Aviso al fundador en la web, la app y el correo de lanzamiento; texto en términos y política de precios.
- RevenueCat: oferta de fundador y comprobación de elegibilidad en el servidor.

## Lista para encender los planes

1. Staging con `BILLING_ENABLED=true`: comprobar a mano suscripción, portal, reanudar, límites y muro de IA en web y móvil.
2. Stripe: precios, webhooks, IVA (Stripe Tax) y, si procede, el precio de fundador.
3. Tiendas: productos de RevenueCat, cuentas de desarrollador y quitar los botones de Stripe de la app.
4. Correo de aviso con 30 días y texto de la web y de la app actualizados.
5. Términos y política de privacidad al día (precios, fundador, retención).
6. Encender el flag y comprobar que el cron de referidos devuelve `failed: 0`. Mientras `deferred` sea mayor que 0 quedan invitaciones por pagar, que salen en las ejecuciones siguientes.
7. Revisar el informe de límites para ver cuántas personas se topan con el muro el primer día.
