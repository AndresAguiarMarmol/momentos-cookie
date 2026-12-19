# Plan Técnico — Spec 015 (Retención Persistente y Visibilidad de Compradores Entregados)

## 1. Archivos Involucrados y Responsabilidades
- `assets/js/orders.js`:
  - Ampliar `agruparPedidosPorSemaforo(pedidos, hoy)` para incluir `entregados: []` (ordenados de más reciente a más antiguo) y `cancelados: []`, sin alterar las 4 colecciones existentes (`atrasados`, `urgenteHoy`, `estaSemana`, `proximas`).
  - Añadir función pura `filtrarEntregadosRecientes(entregados, hoy, dias = 30)` para filtrar los entregados de los últimos 30 días de manera determinista.
  - Proteger `consolidarPedidosPorClienteYFecha(pedidos)` para que jamás fusione pedidos en estado `'Entregado'` o `'Cancelado'` ni pedidos sin fecha de entrega (`!deliveryDate`), preservando el comportamiento exacto sobre duplicados activos del mismo día.
- `assets/js/storage.js`:
  - Agregar llave `STORAGE_KEYS.INITIALIZED = 'momentos_cookie_initialized'`.
  - Crear adaptador liviano de respaldo espejo en `IndexedDB` (`createIndexedDbMirror()` con base `momentos_cookie_db`, store `kv`), inyectable como `{ mirror }` en `createStorageService` para tests deterministas y con degradación elegante si `indexedDB` no existe.
  - Sincronizar en segundo plano (`mirror.set(...)`) en cada mutación (`saveOrder`, `updateOrderStatus`, `deleteOrder`, `saveSettings`, `importBackupJson`, `restorePreviousData`, `consolidateCurrentOrders`).
  - Exponer `hydrateFromMirror()` (asíncrono): si `localStorage` fue borrado/purgado (sin bandera `initialized` o vacío), recupera automáticamente `orders`, `settings` e `initialized` desde `IndexedDB` y rehidrata `localStorage`.
  - Exponer `requestPersistentStorage()` que invoca defensivamente `navigator.storage.persist()` en navegadores compatibles (iPhone PWA / Chrome / Safari).
  - Evitar re-sembrar `INITIAL_SEED_ORDERS` cuando `initialized === '1'` y el usuario borró todos sus pedidos intencionalmente.
- `index.html`:
  - Agregar `<option value="Entregado">Entregados</option>` en `#planning-status-filter`.
  - Agregar el bloque `#group-entregados` al pie de `#view-planning` con título dinámico (`#title-entregados`), contador (`#count-entregados`) y grilla `#container-entregados`.
  - Actualizar versión fija del `<footer>` a `"Análisis/Diseño de Andres Aguiar V 2612.19 Santiago de Chile Diciembre 2026"`.
- `assets/js/ui.js`:
  - Actualizar `renderPlanningView(orders, options)` para renderizar `#group-entregados`:
    - Si `filterVal === 'activos'`: muestra los **Entregados Recientes** (últimos 30 días) en `#group-entregados` (y muestra total histórico si hay más).
    - Si `filterVal === 'todos'` o `filterVal === 'Entregado'`: muestra **todos** los pedidos entregados en `#group-entregados`.
    - Si `filterVal` es un estado específico distinto de `Entregado` (`Pendiente`, `En producción`, `Listo para entrega`): oculta `#group-entregados` para no distraer.
- `assets/js/main.js`:
  - En `initApp()`: invocar `storage.requestPersistentStorage()`, ejecutar `storage.hydrateFromMirror().then(...)` para recuperar pedidos si `localStorage` fue purgado y refrescar vistas; solo ejecutar `restorePreviousData()` si NO estaba inicializado (`!storage.isInitialized()`) y coincide `isOnlyDemo`.
  - En `setupNavigation()`: cuando el usuario pulsa directamente `#tab-orders`, restablecer el chip de filtro en `#orders-status-filters` a `data-status="todos"` y disparar re-render de `renderAllOrdersView`, manteniendo intacto el botón `#btn-nav-pending-balance`.
  - En acción rápida `quick-status`: si `nextStatus === 'Entregado'`, mostrar toast informativo indicando que el pedido permanece visible en *Entregados* y *Todos los Pedidos*.
- `sw.js`: Incrementar `CACHE_NAME` a `momentos-cookie-v4`.
- `tests/delivered_retention.test.js`: Suite TDD completa cubriendo RF-1 a RF-9.
- `tests/footer.test.js` y `tests/ios_pwa.test.js`: Validar `2612.19` / `Diciembre 2026` (RF-10) y `momentos-cookie-v4`.

## 2. Lógica Pura y Decisiones Técnicas
- **Decisión 1:** En `agruparPedidosPorSemaforo`, agregar `entregados` y `cancelados` sin tocar los nombres ni lógica de las 4 propiedades existentes.
  - *Alternativa descartada:* Crear una función aparte solo para entregados. Se descartó porque `agruparPedidosPorSemaforo` era precisamente el punto donde se perdían silenciosamente los pedidos `'finalizado'`.
- **Decisión 2:** Espejo asíncrono en `IndexedDB` manteniendo la API síncrona existente de `StorageService`.
  - *Alternativa descartada:* Reemplazar toda la API síncrona de `storage.js` por promesas `async/await`. Se descartó para garantizar 100% de retrocompatibilidad con `main.js`, `ui.js` y los 85 tests existentes.

## 3. Estrategia de Pruebas y Cobertura de RF
- `tests/delivered_retention.test.js`:
  - **T1 (RF-1, RF-2, RF-6):** `agruparPedidosPorSemaforo` retiene `entregados` ordenados descendentemente; `filtrarEntregadosRecientes` filtra ventana de 30 días; `consolidarPedidosPorClienteYFecha` nunca fusiona pedidos `Entregado` o `Cancelado` ni sin fecha.
  - **T2 (RF-7, RF-8, RF-9, RNF-1):** `createStorageService` sincroniza escrituras al espejo, recupera automáticamente los pedidos cuando `localStorage` es vaciado (`hydrateFromMirror`), y respeta `initialized` sin sobrescribir con seed data cuando se borran todos los pedidos.
  - **T3 (RF-2, RF-3, RF-4, RF-5):** `index.html` incluye `#group-entregados` y opción `Entregado`; `main.js` reinicia filtro al pulsar `#tab-orders` y confirma visibilidad al marcar `Entregado`.
- `tests/footer.test.js` & `tests/ios_pwa.test.js`:
  - **T4 (RF-10):** Validación de `2612.19` / `Diciembre 2026` e inmutabilidad estática, y `momentos-cookie-v4`.
