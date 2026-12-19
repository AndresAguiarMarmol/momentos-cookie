const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

function loadCustomersModule() {
  return require('../assets/js/customers.js');
}

test('T1.1: sincronizarClientesDesdePedidos extrae los 11 clientes reales de recuperado_pedidos.json sin colapsar teléfonos compartidos', () => {
  const Customers = loadCustomersModule();
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'recuperado_pedidos.json'), 'utf-8').replace(/^\uFEFF/, '');
  const pedidosReales = JSON.parse(raw);

  const clientes = Customers.sincronizarClientesDesdePedidos([], pedidosReales);
  assert.equal(clientes.length, 11, 'Debe extraer exactamente los 11 clientes reales independientes aunque compartan teléfono 966694484');

  const nombres = clientes.map(c => c.name);
  assert.ok(nombres.some(n => /Sandra Vergara/i.test(n)));
  assert.ok(nombres.some(n => /CONI VECINA/i.test(n)));
  assert.ok(nombres.some(n => /FIAMA/i.test(n)));
  assert.ok(nombres.some(n => /CECILIA TIRONI/i.test(n)));
  assert.ok(clientes.every(c => c.id && c.id.startsWith('CLI-')), 'Cada cliente debe tener un ID con prefijo CLI-');
});

test('T1.2: sincronizarClientesDesdePedidos deduplica por nombre normalizado, respeta ediciones manuales y respeta excludedKeys', () => {
  const Customers = loadCustomersModule();
  const existentes = [
    {
      id: 'CLI-constanza-1',
      name: 'Constanza Blest Gana',
      phone: '+56982325250',
      email: 'coni@ejemplo.cl',
      address: 'Providencia 123',
      notes: 'Sin maní',
      createdAt: '2026-10-29T10:00:00.000Z',
      updatedAt: '2026-11-01T10:00:00.000Z'
    }
  ];

  const pedidos = [
    {
      id: 'MC-1',
      customer: { name: 'CONSTANZA BLEST GANA', phone: '982325250', email: '' },
      dates: { createdAt: '2026-10-29T11:36:32.108Z', deliveryDate: '2026-10-29' },
      status: 'Entregado',
      payment: { total: 22480, status: 'Pagado total', depositAmount: 22480 }
    },
    {
      id: 'MC-2',
      customer: { name: 'Cliente Borrado Antes', phone: '911111111', email: '' },
      dates: { createdAt: '2026-10-30T10:00:00.000Z', deliveryDate: '2026-10-30' },
      status: 'Entregado',
      payment: { total: 10000, status: 'Pagado total', depositAmount: 10000 }
    }
  ];

  const excludedKey = Customers.normalizarClaveCliente('Cliente Borrado Antes');
  const resultado = Customers.sincronizarClientesDesdePedidos(existentes, pedidos, {
    excludedKeys: [excludedKey]
  });

  assert.equal(resultado.length, 1, 'No debe duplicar Constanza ni resucitar al cliente eliminado');
  assert.equal(resultado[0].id, 'CLI-constanza-1');
  assert.equal(resultado[0].address, 'Providencia 123', 'Debe preservar dirección editada manualmente');
  assert.equal(resultado[0].notes, 'Sin maní', 'Debe preservar notas editadas manualmente');
  assert.equal(resultado[0].email, 'coni@ejemplo.cl', 'Debe preservar correo editado manualmente');
});

test('T1.3: validarClienteInput rechaza campos vacíos y nombres duplicados, y permite editar el mismo cliente', () => {
  const Customers = loadCustomersModule();
  const existentes = [
    { id: 'CLI-1', name: 'María González', phone: '+56912345678' }
  ];

  assert.equal(Customers.validarClienteInput({ name: '', phone: '912345678' }, existentes).valid, false);
  assert.equal(Customers.validarClienteInput({ name: 'Pedro', phone: '' }, existentes).valid, false);
  assert.equal(Customers.validarClienteInput({ name: 'maria gonzalez', phone: '999999999' }, existentes).valid, false, 'Debe rechazar nombre duplicado');
  assert.equal(Customers.validarClienteInput({ name: 'María González', phone: '999999999' }, existentes, 'CLI-1').valid, true, 'Debe permitir editar el mismo cliente');
  assert.equal(Customers.validarClienteInput({ name: 'Pedro Soto', phone: '999999999' }, existentes).valid, true);
});

test('T1.4: calcularMetricasClientes y filtrarClientes calculan totales excluyendo cancelados y filtran sin tildes', () => {
  const Customers = loadCustomersModule();
  const clientes = [
    { id: 'CLI-1', name: 'Sofía Martínez', phone: '+56987654321', email: 'sofia@test.cl', address: 'Ñuñoa', notes: 'Sin nueces' },
    { id: 'CLI-2', name: 'Andrés Aguiar', phone: '+56933395447', email: '', address: 'Santiago', notes: '' }
  ];

  const pedidos = [
    {
      id: 'MC-1',
      customer: { name: 'sofia martinez' },
      dates: { deliveryDate: '2026-12-10' },
      status: 'Entregado',
      payment: { total: 20000, status: 'Pagado total', depositAmount: 20000 }
    },
    {
      id: 'MC-2',
      customer: { name: 'Sofía Martínez' },
      dates: { deliveryDate: '2026-12-18' },
      status: 'En producción',
      payment: { total: 15000, status: 'Abono/Seña', depositAmount: 5000 }
    },
    {
      id: 'MC-3',
      customer: { name: 'Sofía Martínez' },
      dates: { deliveryDate: '2026-12-19' },
      status: 'Cancelado',
      payment: { total: 99000, status: 'Pendiente', depositAmount: 0 }
    }
  ];

  const metricas = Customers.calcularMetricasClientes(clientes, pedidos);
  assert.equal(metricas['CLI-1'].totalPedidos, 2);
  assert.equal(metricas['CLI-1'].totalComprado, 35000);
  assert.equal(metricas['CLI-1'].saldoPendiente, 10000);
  assert.equal(metricas['CLI-1'].ultimaEntrega, '2026-12-18');

  assert.equal(metricas['CLI-2'].totalPedidos, 0);
  assert.equal(metricas['CLI-2'].totalComprado, 0);
  assert.equal(metricas['CLI-2'].saldoPendiente, 0);

  // Filtrado sin tildes por dirección y notas
  assert.equal(Customers.filtrarClientes(clientes, 'nunoa').length, 1);
  assert.equal(Customers.filtrarClientes(clientes, 'nueces')[0].id, 'CLI-1');
  assert.equal(Customers.filtrarClientes(clientes, '33395447')[0].id, 'CLI-2');

  // Orden alfabético por defecto (Andrés antes que Sofía)
  const todos = Customers.filtrarClientes(clientes, '');
  assert.equal(todos[0].id, 'CLI-2');
  assert.equal(todos[1].id, 'CLI-1');
});

test('T2.1: StorageService ejecuta CRUD completo de clientes, sincroniza desde pedidos y no resucita clientes eliminados', () => {
  const { createStorageService } = require('../assets/js/storage.js');
  let store = {};
  const mockLS = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
    clear() { store = {}; }
  };

  const service = createStorageService({ storage: mockLS });
  assert.equal(typeof service.getCustomers, 'function', 'StorageService debe exponer getCustomers');
  assert.equal(typeof service.saveCustomer, 'function', 'StorageService debe exponer saveCustomer');
  assert.equal(typeof service.deleteCustomer, 'function', 'StorageService debe exponer deleteCustomer');

  // Restaurar los 11 pedidos reales consolidados y sincronizar
  service.restorePreviousData();
  const clientesIniciales = service.syncCustomersFromOrders();
  assert.equal(clientesIniciales.length, 11, 'Debe poblar los 11 clientes reales históricos');

  // Create
  const creado = service.saveCustomer({
    name: 'Valentina Pérez',
    phone: '+56955554444',
    email: 'val@ejemplo.cl',
    address: 'Las Condes 456',
    notes: 'Prefiere vainilla'
  });
  assert.ok(creado.id && creado.id.startsWith('CLI-'));
  assert.equal(service.getCustomers().length, 12);

  // Update
  const actualizado = service.saveCustomer({
    ...creado,
    phone: '+56977778888',
    notes: 'Sin gluten'
  });
  assert.equal(service.getCustomerById(creado.id).phone, '+56977778888');
  assert.equal(service.getCustomerById(creado.id).notes, 'Sin gluten');
  assert.equal(actualizado.id, creado.id);

  // Delete de un cliente histórico (Sandra Vergara) NO borra sus pedidos y NO resucita al resincronizar
  const sandra = service.getCustomers().find(c => /Sandra Vergara/i.test(c.name));
  assert.ok(sandra);
  const pedidosAntes = service.getOrders().length;
  assert.equal(service.deleteCustomer(sandra.id), true);
  assert.equal(service.getOrders().length, pedidosAntes, 'Eliminar cliente no debe borrar sus pedidos históricos');

  const trasResync = service.syncCustomersFromOrders();
  assert.equal(trasResync.some(c => /Sandra Vergara/i.test(c.name)), false, 'No debe resucitar un cliente eliminado al resincronizar');

  // Si Sandra vuelve a comprar (registerCustomerFromOrder), vuelve a registrarse
  service.registerCustomerFromOrder({
    id: 'MC-NEW-SANDRA',
    customer: { name: 'Sandra Vergara', phone: '+56998170998', email: '' },
    dates: { createdAt: new Date().toISOString() }
  });
  assert.equal(service.getCustomers().some(c => /Sandra Vergara/i.test(c.name)), true, 'Debe volver a registrarse si compra nuevamente');
});

test('T2.2: Clientes se respaldan en espejo IndexedDB, se recuperan tras purga y se incluyen en Backup JSON (retrocompatible)', async () => {
  const { createStorageService, STORAGE_KEYS } = require('../assets/js/storage.js');
  let lsStore = {};
  const mockLS = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(lsStore, k) ? lsStore[k] : null; },
    setItem(k, v) { lsStore[k] = String(v); },
    removeItem(k) { delete lsStore[k]; },
    clear() { lsStore = {}; }
  };

  const mirrorData = new Map();
  const mockMirror = {
    async get(k) { return mirrorData.has(k) ? mirrorData.get(k) : null; },
    async set(k, v) { mirrorData.set(k, v); }
  };

  const service1 = createStorageService({ storage: mockLS, mirror: mockMirror });
  service1.saveCustomer({ name: 'Cliente VIP', phone: '+56911223344', address: 'Vitacura', notes: 'Caja dorada' });
  await new Promise(r => setTimeout(r, 10));

  assert.ok(mirrorData.has(STORAGE_KEYS.CUSTOMERS), 'El espejo debe respaldar los clientes');

  // Exportar backup debe incluir customers
  const backupJson = service1.exportBackupJson();
  const parsedBackup = JSON.parse(backupJson);
  assert.ok(Array.isArray(parsedBackup.customers), 'exportBackupJson debe incluir array customers');
  assert.ok(parsedBackup.customers.some(c => c.name === 'Cliente VIP'));

  // Simular purga completa de localStorage y recuperar desde espejo IndexedDB
  lsStore = {};
  const service2 = createStorageService({ storage: mockLS, mirror: mockMirror });
  const resHydrate = await service2.hydrateFromMirror();
  assert.equal(resHydrate.restored, true);
  assert.ok(service2.getCustomers().some(c => c.name === 'Cliente VIP' && c.address === 'Vitacura'), 'Debe recuperar la ficha completa del cliente tras purga');

  // Importar backup legado SIN array customers debe reconstruir clientes desde pedidos importados
  const legacyBackup = JSON.stringify({
    version: '1.0',
    orders: [
      {
        id: 'MC-LEG-1',
        customer: { name: 'Cliente Respaldo Antiguo', phone: '+56900001111', email: 'old@test.cl' },
        dates: { deliveryDate: '2026-11-10' },
        status: 'Entregado',
        payment: { total: 15000, status: 'Pagado total', depositAmount: 15000 }
      }
    ]
  });
  const imp = service2.importBackupJson(legacyBackup, { mode: 'replace' });
  assert.equal(imp.success, true);
  assert.ok(service2.getCustomers().some(c => c.name === 'Cliente Respaldo Antiguo'), 'Debe reconstruir clientes al importar backups antiguos');
});

test('T3.1: index.html contiene botón #tab-customers, vista #view-customers, modales CRUD, selector en formulario y script customers.js', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  assert.match(html, /<button[^>]*id=["']tab-customers["'][^>]*data-view=["']view-customers["']/i, 'Debe existir botón #tab-customers en la barra de navegación');
  assert.match(html, /id=["']customers-count-badge["']/i, 'Debe existir contador #customers-count-badge');
  assert.match(html, /<section[^>]*id=["']view-customers["']/i, 'Debe existir la vista #view-customers');
  assert.match(html, /id=["']btn-new-customer["']/i, 'Debe existir el botón #btn-new-customer');
  assert.match(html, /id=["']customer-search-input["']/i, 'Debe existir buscador #customer-search-input');
  assert.match(html, /<dialog[^>]*id=["']modal-customer["']/i, 'Debe existir diálogo nativo #modal-customer');
  assert.match(html, /<dialog[^>]*id=["']modal-delete-customer["']/i, 'Debe existir diálogo de confirmación #modal-delete-customer');
  assert.match(html, /id=["']order-customer-select["']/i, 'Debe existir selector rápido #order-customer-select en el formulario de pedido');
  assert.match(html, /<script\s+src=["']assets\/js\/customers\.js["']>/i, 'index.html debe cargar assets/js/customers.js');
});

test('T3.2: UI.renderCustomerCardHtml renderiza ficha de cliente con métricas, WhatsApp y acciones CRUD + Nuevo pedido', () => {
  const UI = require('../assets/js/ui.js');
  assert.equal(typeof UI.renderCustomerCardHtml, 'function', 'UI debe exportar renderCustomerCardHtml');

  const html = UI.renderCustomerCardHtml(
    {
      id: 'CLI-sandra-1',
      name: 'Sandra Vergara',
      phone: '+56998170998',
      email: 'sandra@ejemplo.cl',
      address: 'Providencia',
      notes: 'Sin maní'
    },
    {
      totalPedidos: 3,
      totalComprado: 45000,
      saldoPendiente: 10000,
      ultimaEntrega: '2026-12-18'
    }
  );

  assert.match(html, /Sandra Vergara/i);
  assert.match(html, /\+56998170998/);
  assert.match(html, /Providencia/i);
  assert.match(html, /Sin maní/i);
  assert.match(html, /\$45\.000/);
  assert.match(html, /\$10\.000/);
  assert.match(html, /data-action="new-order-for-customer"[^>]*data-id="CLI-sandra-1"/i);
  assert.match(html, /data-action="edit-customer"[^>]*data-id="CLI-sandra-1"/i);
  assert.match(html, /data-action="delete-customer"[^>]*data-id="CLI-sandra-1"/i);
  assert.match(html, /https:\/\/wa\.me\/56998170998/i);
});
