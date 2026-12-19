# Tareas — Spec 015 (Retención Persistente y Visibilidad de Compradores Entregados)

Estado general: Completado

- [x] **T1. Corregir lógica pura en `assets/js/orders.js`: retención de `entregados` en semáforo, ventana de 30 días y protección en consolidación (TDD Red-Green).** RF-1, RF-2, RF-6
  - Hecho cuando: `tests/delivered_retention.test.js` (bloque T1) pase en verde y `tests/consolidate_orders.test.js` y `tests/orders.test.js` sigan 100% en verde.

- [x] **T2. Añadir persistencia dual con espejo `IndexedDB`, bandera `initialized` y `hydrateFromMirror` en `assets/js/storage.js` (TDD Red-Green).** RF-7, RF-8, RF-9, RNF-1
  - Hecho cuando: `tests/delivered_retention.test.js` (bloque T2) y `tests/storage.test.js` pasen al 100% en verde simulando purga de `localStorage` y recuperación automática.

- [x] **T3. Implementar bloque `#group-entregados` en Planificación, opción `Entregado` en filtro, reinicio de filtro en `#tab-orders`, hidratación en `main.js`, versión fija del footer y caché PWA v4 (TDD Red-Green).** RF-2, RF-3, RF-4, RF-5, RF-10
  - Hecho cuando: `tests/delivered_retention.test.js`, `tests/footer.test.js` y `tests/ios_pwa.test.js` pasen al 100% en verde.

- [x] **T4. Validación integral RF por RF, actualización de `memory.md` y `AGENTS.md`, y publicación en GitHub.** RF-1..RF-10, RNF-1..RNF-3
  - Hecho cuando: `node --test tests/*.test.js` pase al 100% en verde, `spec.md` esté `implementada`, `memory.md` y `AGENTS.md` actualizados y cambios subidos a `origin/main`.
