# Tareas — Spec 016 (Base de Datos de Clientes y Administración CRUD)

Estado general: Completado

- [x] **T1. Crear módulo de lógica pura `assets/js/customers.js` (TDD Red-Green).** RF-1, RF-2, RF-4, RF-9
  - Hecho cuando: `tests/customers.test.js` (bloque T1) pase en verde validando extracción desde `recuperado_pedidos.json` (11 clientes independientes sin colapsar teléfono compartido `966694484`), validación CRUD, búsqueda normalizada, exclusiones y cálculo de métricas en vivo.

- [x] **T2. Integrar CRUD de clientes, espejo `IndexedDB` y backups en `assets/js/storage.js` (TDD Red-Green).** RF-1, RF-2, RF-5, RF-6, RF-7, RF-10
  - Hecho cuando: `tests/customers.test.js` (bloque T2) y `tests/storage.test.js` pasen al 100% en verde incluyendo recuperación desde espejo y backups antiguos/nuevos.

- [x] **T3. Construir botón `#tab-customers`, vista `#view-customers`, modales `<dialog>`, selector rápido en Nuevo Pedido y actualizar caché PWA v5 (TDD Red-Green).** RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RNF-1, RNF-3
  - Hecho cuando: `tests/customers.test.js` (bloque T3) y `tests/ios_pwa.test.js` pasen al 100% en verde.

- [x] **T4. Validación integral RF por RF, actualización de `memory.md` y `AGENTS.md`, y publicación en GitHub.** RF-1..RF-10, RNF-1..RNF-3
  - Hecho cuando: `node --test tests/*.test.js` pase al 100% en verde, `spec.md` esté `implementada`, `memory.md` y `AGENTS.md` actualizados y cambios subidos a `origin/main`.
