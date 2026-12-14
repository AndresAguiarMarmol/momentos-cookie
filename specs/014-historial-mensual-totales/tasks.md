# Tareas — Spec 014 (Historial Mensual con Totales e Inspección de Pedidos por Mes)

Estado general: Completado

- [x] **T1. Implementar lógica pura `calcularHistorialMensual` y `contarGalletasPedido` en `assets/js/production.js` (TDD Red-Green).** RF-1, RF-2, RF-3, RF-4, RF-7
  - Hecho cuando: `node --test tests/monthly_history.test.js` pase en verde cubriendo agrupación mensual, orden descendente, cálculo de galletas (individuales, combos y legados), exclusión de cancelados, totales generales y casos límite.

- [x] **T2. Incorporar bloque semántico en `index.html` y renderizado responsivo con expansión de pedidos en `assets/js/ui.js` y `assets/js/main.js` (TDD Red-Green).** RF-5, RF-6, RF-8, RNF-1, RNF-2
  - Hecho cuando: `tests/monthly_history.test.js` valide el bloque `#monthly-history-section` en `#view-production`, la tabla PC + tarjetas móvil, el Total General y el despliegue interactivo de pedidos del mes con enlace a detalle.

- [x] **T3. Actualizar versión fija del pie de página (`V 2612.14 Diciembre 2026`) y versión de caché PWA en `sw.js` (TDD Red-Green).** RF-9, RNF-3
  - Hecho cuando: `tests/footer.test.js` y `tests/ios_pwa.test.js` pasen al 100% en verde validando el nuevo texto fijo estático y el caché actualizado.

- [x] **T4. Validación integral RF por RF, actualización de `memory.md`, `AGENTS.md` y sincronización en GitHub.** RF-1..RF-9, RNF-1..RNF-3
  - Hecho cuando: `node --test tests/*.test.js` pase al 100% en verde, `spec.md` esté marcada como `implementada`, `memory.md` y `AGENTS.md` estén actualizados y el commit esté publicado en `origin/main`.
