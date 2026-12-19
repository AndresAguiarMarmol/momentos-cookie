# Plan Técnico — Spec 016 (Base de Datos de Clientes y Administración CRUD)

## 1. Archivos Involucrados y Responsabilidades
- `assets/js/customers.js` *(nuevo)*: Módulo de lógica pura para clientes (sin dependencia del DOM ni de `localStorage`):
  - `normalizarClaveCliente(nombre)`: clave normalizada (sin tildes, minúsculas, espacios colapsados, respetando alias conocidos).
  - `generarIdCliente(nombre, index)`: genera identificador estable y único `CLI-<slug>-<hash>`.
  - `validarClienteInput({ name, phone }, existentes, editingId)`: valida nombre obligatorio, teléfono obligatorio y no duplicación por clave normalizada.
  - `sincronizarClientesDesdePedidos(clientesExistentes, pedidos, { excludedKeys = [] } = {})`: extrae clientes desde `pedidos` respetando `excludedKeys` (fichas eliminadas deliberadamente), evitando colapsar clientes distintos que compartan teléfono y rellenando solo campos vacíos sin sobrescribir notas/dirección/ediciones manuales.
  - `registrarOActualizarClienteDesdePedido(clientesExistentes, pedido)`: al guardar un pedido nuevo, agrega el cliente si no existía (incluso si antes había sido eliminado del directorio, ya que realizó una nueva compra) o completa teléfono/correo si estaban vacíos.
  - `calcularMetricasClientes(clientes, pedidos)`: calcula por cada cliente `{ totalPedidos, totalComprado, saldoPendiente, ultimaEntrega }` cruzando contra pedidos no cancelados.
  - `filtrarClientes(clientes, textoBusqueda)`: búsqueda reactiva insensible a tildes/mayúsculas por nombre, teléfono, correo, dirección o notas, y ordenamiento alfabético.
- `assets/js/storage.js`:
  - Añadir claves `STORAGE_KEYS.CUSTOMERS = 'momentos_cookie_customers'` y `STORAGE_KEYS.DELETED_CUSTOMERS = 'momentos_cookie_deleted_customers'`.
  - Métodos CRUD completos: `getCustomers()`, `getCustomerById(id)`, `saveCustomer(customer)`, `deleteCustomer(id)`, `syncCustomersFromOrders()`, `registerCustomerFromOrder(order)`.
  - Espejo automático en `IndexedDB` (`momentos_cookie_db`, store `kv`) e hidratación en `hydrateFromMirror()`.
  - Inclusión de `customers` y `deletedCustomerKeys` en `exportBackupJson()` e `importBackupJson()` (con retrocompatibilidad automática reconstruyendo desde pedidos si un respaldo antiguo no incluye `customers`).
- `index.html`:
  - Nuevo botón `#tab-customers` (`data-view="view-customers"`) en la barra de navegación con badge `#customers-count-badge` y variantes responsivas (`Clientes`).
  - Nueva vista `<section id="view-customers" class="view-panel space-y-5">` con buscador `#customer-search-input`, botón `#btn-new-customer`, contador `#customers-results-badge`, grilla `#customers-list-container` y estado vacío `#customers-empty-state`.
  - Selector rápido `#order-customer-select` dentro del paso 1 del formulario `#view-form` para autocompletar nombre, teléfono y correo en un toque.
  - Modales nativos `<dialog id="modal-customer">` (Crear/Editar) y `<dialog id="modal-delete-customer">` (Confirmación de eliminación).
  - Script `<script src="assets/js/customers.js"></script>` cargado después de `orders.js` y antes de `storage.js`.
- `assets/js/ui.js`:
  - `renderCustomerCardHtml(customer, metrics)`: tarjeta táctil con métricas en vivo, dirección/notas, botón WhatsApp, **Nuevo pedido**, **Editar** y **Eliminar**.
  - `renderCustomersView(customers, orders, options)`: renderiza contador, listado filtrado y estado vacío.
  - `populateCustomerSelect(customers)`: actualiza las opciones de `#order-customer-select` en `#view-form`.
  - `openCustomerModal(customer)`: abre `<dialog id="modal-customer">` en modo creación o edición.
  - `populateOrderFormWithCustomer(customer)`: reinicia el formulario en modo creación, prellena nombre/teléfono/correo y navega a `#view-form`.
- `assets/js/main.js`:
  - Cablear `setupCustomersHandlers(storage)` (búsqueda, crear, editar, eliminar con confirmación, nuevo pedido desde tarjeta y selector rápido en `#view-form`).
  - Sincronizar clientes en `initApp()` (y tras `hydrateFromMirror()`), al guardar un pedido (`storage.registerCustomerFromOrder(pedido)`), al importar backups y actualizar badge/vista en `refreshAllViews()`.
- `sw.js`: Añadir `./assets/js/customers.js` a `ASSETS_TO_CACHE` y subir `CACHE_NAME` a `momentos-cookie-v5`.
- `tests/customers.test.js` *(nuevo)* + actualización de `tests/ios_pwa.test.js`.

## 2. Esquema de Datos (`Customer`)
```json
{
  "id": "CLI-sandra-vergara-1a2b",
  "name": "Sandra Vergara",
  "phone": "+56998170998",
  "email": "",
  "address": "",
  "notes": "",
  "createdAt": "2026-10-29T11:23:43.827Z",
  "updatedAt": "2026-12-19T20:30:00.000Z"
}
```

## 3. Decisiones Técnicas y Alternativas Descartadas
- **Decisión 1:** Identidad y deduplicación por `normalizarClaveCliente(name)` y lista de exclusiones `deletedCustomerKeys` para clientes borrados deliberadamente.
  - *Alternativa descartada:* Deduplicar por teléfono. Descartada porque en los pedidos reales existen 7 clientes distintos que comparten el teléfono `966694484`.
- **Decisión 2:** Calcular métricas de compras en vivo desde `orders` en lugar de duplicar contadores estáticos dentro de cada `Customer`.
  - *Alternativa descartada:* Guardar `totalSpent` y `orderCount` dentro del objeto `Customer`. Descartada porque podría desincronizarse al editar, cancelar o eliminar pedidos.

## 4. Estrategia de Pruebas y Cobertura de RF
- `tests/customers.test.js`:
  - **T1 (RF-1, RF-2, RF-4, RF-9):** Deduplicación por nombre normalizado sin colapsar teléfonos compartidos (validado con los 11 pedidos reales de `recuperado_pedidos.json`), respeto de `excludedKeys`, reactivación al realizar una nueva compra, métricas por cliente, búsqueda sin tildes y validación de duplicados/campos obligatorios.
  - **T2 (RF-5, RF-6, RF-7, RF-10):** CRUD completo en `StorageService`, espejo en `IndexedDB` + recuperación en `hydrateFromMirror`, no-resurrección de clientes eliminados tras `syncCustomersFromOrders`, y exportación/importación retrocompatible de backups JSON.
  - **T3 (RF-3, RF-4, RF-8):** Presencia en `index.html` de `#tab-customers`, `#view-customers`, `#modal-customer`, `#order-customer-select`, script `customers.js` y renderizado de tarjetas de cliente con botón `new-order-for-customer`.
- `tests/ios_pwa.test.js`:
  - **T4 (RNF-3):** Validación de `./assets/js/customers.js` y `momentos-cookie-v5` en `sw.js`.
