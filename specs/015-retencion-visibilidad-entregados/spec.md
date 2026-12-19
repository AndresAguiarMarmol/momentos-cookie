# Spec 015 — Retención Persistente y Visibilidad de Compradores Entregados

Estado: implementada

## 1. Contexto y Objetivo
La encargada del taller reporta que los compradores de galletas desaparecen de la aplicación poco tiempo después de realizarse la entrega. El diagnóstico del sistema reveló cuatro causas combinadas:
1. En la vista de Planificación de Entregas, los pedidos marcados como entregados se descartan del listado incluso cuando se elige mostrar todos los estados, provocando que desaparezcan de inmediato al completar la entrega.
2. En la vista de Todos los Pedidos, los filtros seleccionados previamente (como Saldo Pendiente) permanecen activos al volver a la pestaña, dejando ocultos a los compradores ya entregados y pagados.
3. En dispositivos móviles (especialmente iPhone), el almacenamiento principal del navegador puede purgarse tras períodos de inactividad o limpieza del sistema, haciendo que la aplicación recargue datos antiguos de demostración o respaldo inicial en lugar de conservar a los compradores reales recientes.
4. La consolidación automática de pedidos al iniciar puede fusionar un pedido ya entregado con otro pedido nuevo del mismo cliente en la misma fecha, ocultando el registro histórico entregado.

El objetivo es garantizar que ningún comprador ni pedido entregado desaparezca visualmente ni se pierda de la memoria del dispositivo, manteniendo visibilidad clara en Planificación, filtros transparentes en Todos los Pedidos, protección ante fusiones accidentales y respaldo redundante local automático, además de actualizar la versión fija del pie de página para esta nueva generación (`V 2612.19 Santiago de Chile Diciembre 2026`).

## 2. Usuarios y Roles
- **Repostera / Encargada del taller:** Entrega pedidos, cobra saldos y necesita consultar de forma confiable a todos sus compradores entregados tanto recién hecha la entrega como días o meses después desde iPhone o PC.

## 3. Historias de Usuario
- **HU-1**: Como encargada del taller, cuando marco un pedido como "Entregado", quiero seguir viéndolo en un bloque de Entregados Recientes dentro de Planificación (y poder consultar todos los entregados desde el filtro), para tener certeza inmediata de que el comprador no se borró.
- **HU-2**: Como encargada del taller, cuando entro directamente a la pestaña "Todos los Pedidos", quiero ver el listado completo sin filtros residuales ocultando a mis clientes ya entregados y pagados.
- **HU-3**: Como usuaria en iPhone o PC, quiero que mis compradores y pedidos queden respaldados automáticamente en almacenamiento local redundante del dispositivo, para que no se pierdan ni sean reemplazados por pedidos de muestra antiguos tras días sin abrir la aplicación.
- **HU-4**: Como encargada del taller, quiero que un pedido ya entregado nunca se fusione silenciosamente con un pedido nuevo del mismo cliente.

## 4. Definiciones y Glosario
- **Entregados Recientes:** Pedidos en estado `"Entregado"` cuya fecha de entrega se encuentre dentro de los últimos 30 días respecto a la fecha actual (incluyendo entregas de hoy o con fecha futura ya entregadas).
- **Respaldo Local Redundante:** Almacenamiento secundario persistente dentro del propio dispositivo/navegador que mantiene una copia espejo automática de todos los pedidos y configuraciones del taller, independiente del almacenamiento primario volátil.

## 5. Requisitos Funcionales (EARS)
- **RF-1 (Ubicuidad — Conservación de entregados en clasificación de planificación):** EL SISTEMA clasifica y conserva los pedidos con estado `"Entregado"` en su propia colección ordenada del más reciente al más antiguo, sin descartarlos al construir el tablero de planificación.
- **RF-2 (Basado en estado — Bloque de Entregados Recientes en Planificación):** MIENTRAS la usuaria visualice la pantalla de Planificación de Entregas con el filtro por defecto (*Solo Activos*), EL SISTEMA muestra al final del tablero el bloque **Entregados Recientes** conteniendo los pedidos entregados en los últimos 30 días, con contador visible e indicación clara.
- **RF-3 (Evento — Filtro de Entregados y Todos los estados en Planificación):** CUANDO la usuaria seleccione `"Todos los estados"` o `"Entregados"` en el filtro de Planificación de Entregas, EL SISTEMA muestra todos los pedidos con estado `"Entregado"` (sin límite de 30 días) en el bloque de Entregados.
- **RF-4 (Evento — Confirmación al marcar Entregado):** CUANDO la usuaria cambie un pedido al estado `"Entregado"` mediante la acción rápida, EL SISTEMA muestra un aviso confirmando que el pedido fue marcado como entregado y permanece visible en Entregados y en Todos los Pedidos.
- **RF-5 (Evento — Reinicio de filtro en Todos los Pedidos):** CUANDO la usuaria pulse directamente la pestaña de navegación **"Todos los Pedidos"**, EL SISTEMA restablece el filtro de estado a `"Todos"` para mostrar la totalidad de compradores (incluyendo entregados y pagados), preservando intacto el comportamiento del botón dedicado **"Saldo Pendiente"**.
- **RF-6 (Ubicuidad — Protección de pedidos entregados ante consolidación):** EL SISTEMA impide que la consolidación automática fusione pedidos con estado `"Entregado"` o `"Cancelado"` con otros pedidos, y evita fusionar pedidos sin fecha de entrega, preservando siempre cada compra entregada como registro independiente.
- **RF-7 (Ubicuidad — Persistencia local redundante automática):** CUANDO se guarde, actualice, cambie de estado, elimine o restaure cualquier pedido o ajuste, EL SISTEMA sincroniza automáticamente una copia espejo en el almacenamiento local redundante del navegador y solicita persistencia duradera al dispositivo cuando esté disponible.
- **RF-8 (Estado no deseado — Recuperación ante purga del almacenamiento primario):** SI el almacenamiento primario del navegador aparece vacío al abrir la aplicación pero existe una copia espejo válida en el almacenamiento local redundante, ENTONCES EL SISTEMA restaura automáticamente todos los pedidos y configuraciones desde la copia espejo sin sobrescribirlos con pedidos de demostración ni registros antiguos.
- **RF-9 (Estado no deseado — Protección ante reinicio involuntario):** SI la usuaria ya ha inicializado y gestionado sus propios pedidos (incluso si decide eliminar todos manualmente), ENTONCES EL SISTEMA no vuelve a sobrescribir su base de datos con pedidos de muestra antiguos de forma silenciosa.
- **RF-10 (Ubicuidad — Versión fija de regeneración en pie de página):** EL SISTEMA presenta en el pie de página el valor fijo correspondiente a esta nueva generación de la aplicación: `"Análisis/Diseño de Andres Aguiar V 2612.19 Santiago de Chile Diciembre 2026 - Contacto +56933395447 - Whatsapp +56933395447"`, manteniendo su inmutabilidad estática hasta la próxima modificación y regeneración.

## 6. Requisitos No Funcionales
- **RNF-1 (Degradación elegante):** En navegadores o modos privados donde el almacenamiento redundante no esté disponible, el sistema continúa operando normalmente con el almacenamiento primario sin generar errores visibles.
- **RNF-2 (Responsividad y accesibilidad):** El bloque de Entregados en Planificación sigue la misma grilla adaptable (móvil iPhone y escritorio PC), contrastes WCAG AA y ergonomía táctil del resto de la aplicación.
- **RNF-3 (No regresión):** No se altera el modelo de datos de pedidos, el semáforo de urgencia de pedidos activos, los cálculos financieros, el historial mensual, los comprobantes imprimibles ni la exportación/importación de copias de seguridad.

## 7. Casos Límite y Manejo de Errores
- Un pedido entregado hace más de 30 días no sobrecarga la vista por defecto (*Entregados Recientes*), pero aparece íntegramente al elegir `"Entregados"` o `"Todos los estados"` en Planificación, en **Todos los Pedidos** y en el **Historial Mensual**.
- Un pedido entregado que aún tiene saldo pendiente sigue apareciendo tanto en el bloque **Entregados** como en **Saldo Pendiente**.
- Si el mismo cliente realiza dos compras en el mismo día y la primera ya fue entregada, la segunda permanece separada y no absorbe ni oculta el pedido entregado.
- Si el dispositivo carece de almacenamiento secundario o rechaza la solicitud de persistencia duradera, la aplicación continúa funcionando sin interrupciones.

## 8. Fuera de Alcance
- Sincronización con servidores externos o bases de datos en la nube (Firebase/Supabase) que requieran cuentas de usuario o conexión a internet obligatoria.
- Eliminación o purga automática de pedidos históricos.

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (RF-1 a RF-10) verificados mediante pruebas automatizadas.
- [x] Suite completa de pruebas pasando al 100% en verde.
- [x] Actualización de la memoria del proyecto, guía de agentes, caché offline y sincronización en repositorio remoto.
