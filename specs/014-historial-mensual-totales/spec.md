# Spec 014 — Historial Mensual con Totales e Inspección de Pedidos por Mes

Estado: implementada

## 1. Contexto y Objetivo
Actualmente, el panel de Producción y Métricas de **Momentos Cookie** muestra únicamente totales financieros acumulados de forma global, sin desglose por mes calendario. Esto impide a la encargada del taller evaluar cuánto facturó, cuánto cobró, qué saldo quedó pendiente y cuántas galletas se produjeron en cada mes.

El objetivo es incorporar un bloque de **Historial Mensual con Totales** dentro de la vista de Producción y Métricas, ordenado del mes más reciente al más antiguo, con una fila de **Total General** y la posibilidad de tocar cualquier mes para desplegar y consultar el detalle de los pedidos de ese mes, además de actualizar la versión fechada fija del pie de página al momento de regenerar la aplicación (`V 2612.14 Santiago de Chile Diciembre 2026`).

## 2. Usuarios y Roles
- **Repostera / Encargada del taller:** Consulta sus ventas, cobros, saldos pendientes y volumen de galletas mes a mes desde iPhone o PC, y expande un mes específico para revisar qué pedidos lo componen.

## 3. Historias de Usuario
- **HU-1**: Como encargada del taller, quiero ver un resumen mensual en la sección de Producción y Métricas con cantidad de pedidos, total de galletas, total facturado, total cobrado y saldo por cobrar de cada mes, para controlar la evolución real de mi negocio.
- **HU-2**: Como encargada del taller, quiero ver una fila de Total General al pie del historial mensual para confirmar que la suma de todos los meses coincide con el balance global del taller.
- **HU-3**: Como encargada del taller, quiero poder tocar o hacer clic en cualquier mes del historial para expandir el listado de pedidos de ese período y revisar cada cliente, fecha, estado y monto sin salir de la vista.
- **HU-4**: Como usuaria en iPhone y en PC, quiero que el historial mensual se lea con claridad sin desbordes horizontales ni texto cortado.

## 4. Definiciones y Glosario
- **Período mensual:** Mes y año calendario determinado a partir de la fecha de entrega del pedido; si el pedido no posee fecha de entrega, se utiliza su fecha de creación y, en su ausencia, se clasifica como `"Sin fecha"`.
- **Etiqueta temporal del mes:**
  - **Próximo:** Mes posterior al mes calendario en curso.
  - **Mes actual:** Mes calendario en curso (destacado visualmente).
  - **Histórico:** Mes anterior al mes calendario en curso.
- **Pedidos válidos:** Todos los pedidos cuyo estado sea distinto de `"Cancelado"`. Los pedidos cancelados no suman en cantidad válida, galletas, facturado, cobrado ni saldo pendiente; si un mes tiene pedidos cancelados, se informa su conteo aparte de forma discreta.
- **Total de galletas del mes:** Suma de todas las unidades individuales más las galletas incluidas en combos (cantidad de combos multiplicada por galletas por combo) de los pedidos válidos del mes.

## 5. Requisitos Funcionales (EARS)
- **RF-1 (Ubicuidad — Agrupación y totales mensuales):** EL SISTEMA agrupa todos los pedidos por período mensual y calcula para cada mes: nombre del mes y año, etiqueta temporal (*Próximo*, *Mes actual* o *Histórico*), cantidad de pedidos válidos, cantidad de pedidos cancelados, total de galletas, total facturado, total cobrado y saldo por cobrar.
- **RF-2 (Ubicuidad — Orden cronológico):** EL SISTEMA ordena los meses del historial desde el mes más reciente hasta el más antiguo (orden descendente), dejando el grupo `"Sin fecha"`, si existiera, al final del listado.
- **RF-3 (Ubicuidad — Reglas de cálculo financiero):** EL SISTEMA excluye los pedidos con estado `"Cancelado"` de los totales de pedidos válidos, galletas, facturado, cobrado y saldo por cobrar; para pedidos con estado de pago `"Pagado total"` considera cobrado el 100% del total (saldo en cero), para `"Pendiente"` considera cobrado cero, y para `"Abono/Seña"` considera el monto abonado con saldo igual a la diferencia no negativa entre total y abono.
- **RF-4 (Ubicuidad — Total General):** EL SISTEMA calcula y presenta un resumen de **Total General** al cierre del historial mensual con la suma acumulada de pedidos válidos, galletas, total facturado, total cobrado y saldo por cobrar de todos los meses mostrados.
- **RF-5 (Basado en estado — Ubicación en Producción y Métricas):** MIENTRAS la usuaria visualice la sección de Producción y Métricas, EL SISTEMA muestra el bloque **Historial Mensual con Totales** inmediatamente debajo de las tarjetas de Balance Financiero, destacando el mes calendario en curso.
- **RF-6 (Evento — Expansión de pedidos del mes):** CUANDO la usuaria pulse o haga clic sobre un mes del historial mensual, EL SISTEMA expande o contrae el detalle de los pedidos pertenecientes a ese mes (mostrando por cada pedido: cliente, fecha de entrega, estado del pedido, cantidad de galletas, total y saldo pendiente), permitiendo además abrir el detalle completo de cualquiera de esos pedidos.
- **RF-7 (Estado no deseado — Sin pedidos):** SI no existen pedidos registrados en la aplicación, ENTONCES EL SISTEMA muestra un mensaje informativo amigable indicando que aún no hay historial mensual disponible, sin errores ni valores numéricos inválidos.
- **RF-8 (Evento — Actualización reactiva):** CUANDO se cree, edite, elimine, cambie de estado o restaure un pedido mediante copia de seguridad, EL SISTEMA recalcula y actualiza el historial mensual y sus totales inmediatamente.
- **RF-9 (Ubicuidad — Versión fija de regeneración en pie de página):** EL SISTEMA presenta en el pie de página el valor fijo correspondiente a esta nueva generación de la aplicación: `"Análisis/Diseño de Andres Aguiar V 2612.14 Santiago de Chile Diciembre 2026 - Contacto +56933395447 - Whatsapp +56933395447"`, manteniendo su inmutabilidad estática hasta la próxima modificación y regeneración.

## 6. Requisitos No Funcionales
- **RNF-1 (Responsividad Mobile-First):** En pantallas de escritorio se presenta en formato de tabla estructurada con columnas alineadas; en pantallas móviles (375px a 430px, iPhone) se adapta en tarjetas legibles apiladas sin desplazamiento horizontal forzado y con áreas táctiles cómodas (mínimo 44px).
- **RNF-2 (Accesibilidad):** Cumplimiento de contraste WCAG AA, etiquetas accesibles de expansión/contracción y navegación completa por teclado.
- **RNF-3 (No regresión y retrocompatibilidad):** Cero alteraciones en el almacenamiento existente de pedidos, cálculos actuales, semáforo de planificación, comprobantes imprimibles ni separación por períodos en Todos los Pedidos. Compatible con pedidos antiguos de un solo artículo y pedidos multi-ítem.

## 7. Casos Límite y Manejo de Errores
- Un mes que contiene únicamente pedidos cancelados muestra `0` en pedidos válidos, `0` galletas y `$0` en todos los montos, indicando discretamente la cantidad de cancelados y permitiendo expandir para revisarlos.
- Pedidos con monto abonado superior al total por error de datos históricos: el saldo pendiente nunca puede ser negativo (mínimo `$0`).
- Pedidos sin fecha de entrega ni fecha de creación se agrupan de forma segura bajo `"Sin fecha"` sin interrumpir el cálculo del resto de meses.
- Lista de pedidos vacía o nula retorna una estructura vacía válida con totales generales en `0`.

## 8. Fuera de Alcance
- Gráficos estadísticos externos o librerías de visualización pesadas.
- Exportación dedicada en CSV exclusivo del historial mensual (se mantiene la exportación global existente).
- Edición de pedidos en línea dentro de la tabla mensual (la edición continúa realizándose desde el detalle/formulario oficial del pedido).

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (RF-1 a RF-9) verificados mediante pruebas automatizadas y comprobación visual.
- [x] Suite completa de pruebas pasando al 100% en verde.
- [x] Verificación visual en vista móvil (iPhone) y vista escritorio (PC) sin errores de consola ni desbordamientos.
- [x] Memoria del proyecto, guía del proyecto y repositorio remoto actualizados.
