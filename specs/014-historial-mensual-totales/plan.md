# Plan Técnico — Spec 014 (Historial Mensual con Totales e Inspección de Pedidos por Mes)

## 1. Archivos Involucrados y Responsabilidades
- `assets/js/production.js`: Lógica pura de negocio `calcularHistorialMensual(pedidos, fechaReferencia)` y helper `contarGalletasPedido(pedido)`. Agrupa pedidos por mes `YYYY-MM`, calcula totales financieros y de galletas excluyendo cancelados, clasifica etiqueta temporal (*Próximo*, *Mes actual*, *Histórico*), ordena descendentemente y produce `totalesGenerales`.
- `index.html`:
  - Contenedor semántico `<section id="monthly-history-section">` en `#view-production`, ubicado inmediatamente debajo de las tarjetas de Balance Financiero y encima de la Planilla de Horneado.
  - Actualización del texto fijo del `<footer>` a `"Análisis/Diseño de Andres Aguiar V 2612.14 Santiago de Chile Diciembre 2026"`.
- `assets/js/ui.js`: Función `renderMonthlyHistory(orders, options)` (llamada automáticamente desde `renderProductionView`) y helper `renderMonthlyHistoryHtml(historial, format, expandedMonths)` que genera la vista responsiva:
  - Escritorio (`hidden md:block`): tabla semántica (`<table>`, `<thead>`, `<tbody>`, `<tfoot>`) con filas clickeables que despliegan un detalle de pedidos del mes y botón `data-action="view-detail"`.
  - Móvil (`md:hidden`): tarjetas táctiles por mes con expansión desplegable y tarjeta resumen de Total General.
- `assets/js/main.js`: Delegación de evento `click` sobre `[data-action="toggle-month-history"]` (manejado en `setupProductionHandlers`) para expandir/contraer el mes seleccionado preservando el estado en memoria de sesión y re-renderizando iconos Lucide.
- `sw.js`: Actualización de `CACHE_NAME` a `momentos-cookie-v3` para refrescar el caché offline en PWA instaladas (iPhone).
- `tests/monthly_history.test.js`: Suite TDD para lógica pura (RF-1 a RF-4, RF-7), renderizado HTML/DOM (RF-5, RF-6) y compatibilidad retroactiva.
- `tests/footer.test.js`: Actualización de expectativa de versión fija `2612.14` / `Diciembre 2026` (RF-9) manteniendo la validación de inmutabilidad estática (T1.4).

## 2. Lógica Pura y Modelos de Datos
```javascript
function contarGalletasPedido(pedido) {
  // Soporta items[] multi-ítem (Spec 005) y pedidos legados con details
  // Individuales: quantity; Combos: quantity * cookiesCount
}

function calcularHistorialMensual(pedidos = [], fechaReferencia = new Date()) {
  // Retorna:
  // {
  //   currentPeriodKey: 'YYYY-MM',
  //   meses: [
  //     {
  //       periodoKey: '2026-12',
  //       periodoNombre: 'Diciembre 2026',
  //       tipoPeriodo: 'actual' | 'proximo' | 'historico' | 'sin-fecha',
  //       etiquetaPeriodo: 'Mes actual' | 'Próximo' | 'Histórico' | 'Sin fecha',
  //       totalPedidos: number,       // pedidos válidos (no cancelados)
  //       pedidosCancelados: number,
  //       pedidosEntregados: number,
  //       pedidosActivos: number,
  //       totalGalletas: number,
  //       totalFacturado: number,
  //       totalCobrado: number,
  //       saldoPendiente: number,
  //       pedidos: Array              // pedidos del mes ordenados cronológicamente (con galletas/saldo calculados)
  //     }
  //   ],
  //   totalesGenerales: {
  //     totalMeses: number,
  //     totalPedidos: number,
  //     pedidosCancelados: number,
  //     totalGalletas: number,
  //     totalFacturado: number,
  //     totalCobrado: number,
  //     saldoPendiente: number
  //   }
  // }
}
```

## 3. Algoritmos y Flujo de Datos
1. Validar `fechaReferencia` (si es inválida, usar `new Date()`). Calcular `currentPeriodKey = YYYY-MM`.
2. Recorrer la lista de pedidos (si no es array o está vacía, devolver `{ currentPeriodKey, meses: [], totalesGenerales: { ...ceros } }`).
3. Por cada pedido:
   - Extraer `rawFecha = pedido.dates?.deliveryDate || pedido.dates?.createdAt?.slice(0, 10) || ''`.
   - Validar formato `YYYY-MM` en `rawFecha.slice(0, 7)`. Si es válido, construir `periodoKey` y `periodoNombre` (`Mes YYYY`); de lo contrario usar `'sin-fecha'` / `'Sin fecha'`.
   - Determinar `tipoPeriodo` comparando `periodoKey` con `currentPeriodKey`.
   - Calcular galletas del pedido con `contarGalletasPedido(pedido)` y montos (`total`, `abono`, `saldo`) siguiendo exactamente la regla de `calcularMetricasFinancieras`:
     - Si `status === 'Cancelado'`: incrementar `pedidosCancelados`, NO sumar a `totalPedidos`, `totalGalletas`, `totalFacturado`, `totalCobrado` ni `saldoPendiente`, pero incluir el pedido en `mes.pedidos` para transparencia al expandir.
     - Si es válido:
       - `total = Math.max(0, Number(payment?.total) || 0)`
       - `abono = payment?.status === 'Pagado total' ? total : (payment?.status === 'Pendiente' ? 0 : Math.min(total, Math.max(0, Number(payment?.depositAmount) || 0)))` (Wait: note in `calcularMetricasFinancieras`, `abono = Math.max(0, Number(depositAmount) || 0)` and `saldo = Math.max(0, total - abono)`. If we keep `abono` capped or exact? Wait: in `calcularMetricasFinancieras`, `totalCobrado += abono` and `saldoPendiente = Math.max(0, totalFacturado - totalCobrado)`. For individual order saldo: `Math.max(0, total - abono)`. Keeping `abono = Math.min(total, Math.max(0, Number(depositAmount) || 0))` when `depositAmount > total` avoids negative per-order balance AND avoids overstating collected vs invoiced. Wait: let's make sure when `depositAmount <= total` it's identical to `calcularMetricasFinancieras`!)
       - Sumar a totales del mes y a `totalesGenerales`.
4. Ordenar los meses en orden descendente por `periodoKey` (`b.periodoKey.localeCompare(a.periodoKey)`), colocando `'sin-fecha'` siempre al final.
5. Dentro de cada mes, ordenar `mes.pedidos` cronológicamente por `deliveryDate` + `deliveryTime`.

## 4. Interfaz y Componentes del DOM
- En `index.html`, dentro de `#view-production`, después de las 4 tarjetas de Balance Financiero:
  - Contenedor `<div id="monthly-history-section" class="bg-white p-5 sm:p-6 rounded-2xl border border-[#E8E1D7] shadow-xs space-y-4">`.
  - Encabezado con icono `bar-chart-3`, título adaptativo (`Historial Mensual` / `Historial Mensual con Totales`) y badge `#monthly-history-badge` (ej. `"3 meses registrados"`).
  - Contenedor `#monthly-history-container` renderizado por `UI.renderMonthlyHistory(orders, { hoy, expandedMonths })`.
- Interacción (RF-6):
  - Cada fila de mes (en tabla PC) y encabezado de tarjeta (en móvil) es un botón/elemento interactivo accesible (`aria-expanded="true|false"`, `data-action="toggle-month-history"`, `data-month="YYYY-MM"`).
  - Al expandir, se muestra un panel ordenado con los pedidos de ese mes (cliente, fecha, estado, galletas, total, saldo y botón táctil `data-action="view-detail" data-id="..."` que abre `#modal-detail`).

## 5. Decisiones Técnicas y Alternativas Descartadas
- **Decisión 1:** Ubicar `calcularHistorialMensual` en `assets/js/production.js` junto a `calcularMetricasFinancieras`.
  - *Alternativa descartada:* Crear un nuevo archivo `assets/js/history.js`. Se descartó para mantener la simplicidad de carga en `index.html` y `sw.js` y mantener cohesión con las métricas financieras del taller ya residentes en `production.js`.
- **Decisión 2:** Renderizar expansión inline dentro de `#view-production` con acceso directo al modal de detalle (`data-action="view-detail"`).
  - *Alternativa descartada:* Navegar a `#view-orders` con un nuevo filtro mensual oculto. Se descartó porque rompería el contexto visual de la tabla de totales cuando la usuaria compara varios meses seguidos.

## 6. Estrategia de Pruebas y Cobertura de RF
- `tests/monthly_history.test.js`:
  - **T1 (RF-1, RF-2, RF-3, RF-4, RF-7):** Agrupación mensual, orden descendente, etiquetas temporales, suma de galletas individuales/combos/legados, exclusión de cancelados, tope de saldo >= 0, pedidos sin fecha, lista vacía y cuadre exacto de `totalesGenerales`.
  - **T2 (RF-5, RF-6):** Estructura en `index.html` (`#monthly-history-section` debajo del balance en `#view-production`), generación HTML responsiva (tabla PC + tarjetas móvil + Total General) y expansión/contracción mostrando los pedidos del mes con `data-action="view-detail"`.
- `tests/footer.test.js`:
  - **T3 (RF-9):** Validación del texto actualizado `V 2612.14 Santiago de Chile Diciembre 2026` e inmutabilidad estática.
