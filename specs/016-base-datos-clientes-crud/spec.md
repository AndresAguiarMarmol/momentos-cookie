# Spec 016 — Base de Datos de Clientes y Administración CRUD

Estado: implementada

## 1. Contexto y Objetivo
Hasta ahora, los datos de los compradores de **Momentos Cookie** solo existen incrustados dentro de cada pedido individual, sin una libreta o base de datos centralizada de clientes. Esto obliga a reescribir datos de contacto en compras repetidas y dificulta consultar quiénes han comprado históricamente, sus preferencias o alergias, y cuánto han adquirido en el taller.

El objetivo es crear una **Base de Datos de Clientes** poblada automáticamente con todos los compradores que hasta ahora han realizado pedidos en la aplicación, y agregar un botón **Clientes** en la barra de navegación para administrar completamente el directorio (**Crear, Consultar/Buscar, Editar y Eliminar**), integrado con el formulario de Nuevo Pedido y protegido por el respaldo redundante local y las copias de seguridad.

## 2. Usuarios y Roles
- **Repostera / Encargada del taller:** Consulta su cartera completa de compradores, busca clientes rápidamente por nombre/teléfono/notas, crea o actualiza fichas con dirección o alergias, elimina registros que ya no desee mantener en el directorio y genera nuevos pedidos prellenando los datos del cliente en un toque.

## 3. Historias de Usuario
- **HU-1**: Como encargada del taller, al abrir la sección **Clientes**, quiero ver ya registrados automáticamente a todos los compradores que han hecho pedidos hasta hoy, con su cantidad de pedidos, monto total comprado, saldo pendiente y fecha de última entrega.
- **HU-2**: Como encargada del taller, quiero poder crear un cliente nuevo, editar sus datos (nombre, teléfono/WhatsApp, correo, dirección/sector y notas/alergias) o eliminarlo con confirmación sin perder el historial contable de sus pedidos pasados.
- **HU-3**: Como encargada del taller, quiero poder buscar clientes al instante y, con un toque, iniciar un **Nuevo Pedido** con sus datos ya completados (o elegir al cliente desde un selector rápido dentro del formulario de pedido).
- **HU-4**: Como usuaria en iPhone o PC, quiero que mi base de datos de clientes se guarde en el respaldo local redundante del dispositivo y se incluya automáticamente al descargar o restaurar copias de seguridad.

## 4. Definiciones y Glosario
- **Ficha de Cliente:** Registro independiente en el directorio con: identificador único, nombre completo (obligatorio), teléfono/WhatsApp (obligatorio), correo electrónico (opcional), dirección o sector de entrega (opcional), notas/alergias/preferencias (opcional) y fechas de creación y actualización.
- **Clave de identidad del cliente:** Nombre normalizado (insensible a mayúsculas, tildes y signos) utilizado para evitar duplicados por diferencias tipográficas, respetando como clientes distintos a compradores diferentes aunque compartan un mismo número telefónico de referencia.
- **Métricas en vivo del cliente:** Resumen calculado dinámicamente a partir de sus pedidos no cancelados: número de pedidos, monto total comprado, saldo pendiente de cobro y última fecha de entrega registrada.

## 5. Requisitos Funcionales (EARS)
- **RF-1 (Ubicuidad — Poblamiento automático inicial):** EL SISTEMA extrae y registra automáticamente en la Base de Datos de Clientes a todos los compradores presentes en los pedidos existentes de la aplicación, deduplicándolos por nombre normalizado sin colapsar compradores distintos que compartan un mismo número telefónico.
- **RF-2 (Evento — Sincronización automática al registrar compras):** CUANDO la usuaria guarde un nuevo pedido o restaure una copia de seguridad, EL SISTEMA incorpora automáticamente en la Base de Datos de Clientes a cualquier comprador nuevo y completa campos vacíos (como teléfono o correo) si el cliente ya existía, sin sobreescribir notas, dirección ni ediciones manuales de la ficha.
- **RF-3 (Ubicuidad — Acceso en barra de navegación):** EL SISTEMA muestra un botón **Clientes** en la barra de navegación principal (adaptado a iPhone y PC) con un contador actualizado de clientes registrados que abre la vista de administración de clientes.
- **RF-4 (Basado en estado — Directorio y búsqueda reactiva):** MIENTRAS la usuaria visualice la sección **Clientes**, EL SISTEMA muestra el listado ordenado alfabéticamente con las métricas en vivo de cada comprador (pedidos, total comprado, saldo pendiente y última compra), enlace directo a WhatsApp y un buscador instantáneo insensible a tildes y mayúsculas por nombre, teléfono, correo, dirección o notas.
- **RF-5 (Evento — Crear cliente):** CUANDO la usuaria pulse **"Nuevo Cliente"**, complete los campos obligatorios (nombre completo y teléfono/WhatsApp) y opcionales (correo, dirección/sector y notas/alergias) y confirme el guardado, EL SISTEMA valida que no exista un cliente duplicado con el mismo nombre normalizado, registra la nueva ficha y actualiza el listado inmediatamente.
- **RF-6 (Evento — Editar cliente):** CUANDO la usuaria pulse **"Editar"** en una ficha de cliente, modifique sus datos y confirme el guardado, EL SISTEMA actualiza únicamente la ficha del cliente en la Base de Datos de Clientes preservando intacto el registro histórico de sus pedidos pasados.
- **RF-7 (Evento — Eliminar cliente con confirmación):** CUANDO la usuaria pulse **"Eliminar"** en una ficha de cliente y confirme en el diálogo de seguridad, EL SISTEMA elimina la ficha del directorio conservando intactos sus pedidos históricos y los totales financieros/mensuales, y evita recrearla automáticamente a partir de pedidos antiguos salvo que ese cliente realice una nueva compra o sea creado nuevamente.
- **RF-8 (Evento — Integración con Nuevo Pedido):** CUANDO la usuaria pulse **"Nuevo pedido"** en una tarjeta de cliente O seleccione un cliente existente desde el selector rápido en el formulario de Nuevo Pedido, EL SISTEMA completa automáticamente los campos de nombre, teléfono y correo en el formulario de pedido.
- **RF-9 (Estado no deseado — Validación de datos de cliente):** SI la usuaria intenta guardar un cliente sin nombre completo, sin teléfono o con un nombre que ya pertenece a otro cliente registrado, ENTONCES EL SISTEMA impide el guardado y muestra un aviso claro indicando el error.
- **RF-10 (Ubicuidad — Persistencia redundante y copias de seguridad):** EL SISTEMA guarda la Base de Datos de Clientes en el almacenamiento primario y en el respaldo local redundante del dispositivo, la incluye automáticamente al exportar copias de seguridad y la restaura de forma retrocompatible al importar respaldos (reconstruyéndola desde los pedidos si el archivo de respaldo es de una versión anterior).

## 6. Requisitos No Funcionales
- **RNF-1 (Ergonomía Mobile-First y Accesibilidad):** Tarjetas responsivas legibles en iPhone (375px–430px) y escritorio (PC), diálogos modales nativos accesibles por teclado, áreas táctiles mínimas de 44px y contraste WCAG AA.
- **RNF-2 (No regresión):** Cero alteraciones en la estructura ni funcionalidad de pedidos, planificación, semáforo, historial mensual, comprobantes ni versión fija actual del pie de página (`V 2612.19 Santiago de Chile Diciembre 2026`).
- **RNF-3 (Actualización offline):** El nuevo módulo de clientes queda integrado en la caché offline de la aplicación instalable en iPhone.

## 7. Casos Límite y Manejo de Errores
- Múltiples clientes reales que comparten un mismo teléfono de contacto (ej. vecinos o encargos intermediados) permanecen como fichas independientes y nunca se mezclan.
- Un cliente registrado manualmente que todavía no tiene pedidos muestra `0 pedidos` y `$0` comprado, permitiendo crear su primer pedido en un toque.
- Si una búsqueda no produce coincidencias (o si el directorio queda vacío), se despliega un estado vacío amigable sin errores.
- Al importar un archivo de respaldo antiguo sin lista de clientes, los clientes se reconstruyen automáticamente desde los pedidos importados.
- Si se elimina un cliente que tenía pedidos históricos y luego se recarga la página, la sincronización automática no debe volver a resucitar esa ficha eliminada a menos que vuelva a comprar o se agregue manualmente.

## 8. Fuera de Alcance
- Sincronización con agendas telefónicas nativas (iOS Contacts / Google Contacts).
- Envío masivo automatizado de campañas por WhatsApp o correo electrónico.
- Propagación retroactiva de cambios de ficha a pedidos históricos ya cerrados.

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (RF-1 a RF-10) verificados mediante pruebas unitarias automatizadas.
- [x] Suite completa de pruebas pasando al 100% en verde.
- [x] Caché offline actualizada incluyendo el nuevo módulo de clientes.
- [x] Memoria del proyecto, guía de agentes y repositorio remoto actualizados.
