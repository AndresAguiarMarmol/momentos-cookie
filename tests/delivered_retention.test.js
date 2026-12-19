const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Orders = require('../assets/js/orders.js');
const { createStorageService, STORAGE_KEYS } = require('../assets/js/storage.js');

const ROOT_DIR = path.resolve(__dirname, '..');

test('T1.1: agruparPedidosPorSemaforo conserva pedidos Entregados ordenados del más reciente al más antiguo', () => {
  const hoy = new Date(2026, 11, 19, 12, 0, 0); // 19 Dic 2026
  const pedidos = [
    {
      id: 'MC-ACTIVO',
      customer: { name: 'Activo' },
      dates: { deliveryDate: '2026-12-20', deliveryTime: '15:00' },
      status: 'Pendiente'
    },
    {
      id: 'MC-ENT-ANTIGUO',
      customer: { name: 'Entregado Antiguo' },
      dates: { deliveryDate: '2026-10-15', deliveryTime: '12:00' },
      status: 'Entregado'
    },
    {
      id: 'MC-ENT-RECIENTE',
      customer: { name: 'Entregado Reciente' },
      dates: { deliveryDate: '2026-12-18', deliveryTime: '17:00' },
      status: 'Entregado'
    },
    {
      id: 'MC-CANCELADO',
      customer: { name: 'Cancelado' },
      dates: { deliveryDate: '2026-12-17', deliveryTime: '11:00' },
      status: 'Cancelado'
    }
  ];

  const grupos = Orders.agruparPedidosPorSemaforo(pedidos, hoy);
  assert.ok(Array.isArray(grupos.entregados), 'agruparPedidosPorSemaforo debe incluir array entregados');
  assert.equal(grupos.entregados.length, 2, 'Debe retener todos los pedidos entregados');
  assert.equal(grupos.entregados[0].id, 'MC-ENT-RECIENTE', 'El entregado más reciente debe ir primero');
  assert.equal(grupos.entregados[1].id, 'MC-ENT-ANTIGUO');
  assert.ok(Array.isArray(grupos.cancelados), 'Debe incluir array cancelados');
  assert.equal(grupos.cancelados.length, 1);
  assert.equal(grupos.estaSemana.length, 1);
});

test('T1.2: filtrarEntregadosRecientes retorna entregados dentro de los últimos 30 días', () => {
  assert.equal(typeof Orders.filtrarEntregadosRecientes, 'function', 'Orders debe exportar filtrarEntregadosRecientes');

  const hoy = new Date(2026, 11, 19, 12, 0, 0); // 19 Dic 2026
  const entregados = [
    { id: 'MC-HOY', dates: { deliveryDate: '2026-12-19' }, status: 'Entregado' },
    { id: 'MC-HACE-10D', dates: { deliveryDate: '2026-12-09' }, status: 'Entregado' },
    { id: 'MC-HACE-29D', dates: { deliveryDate: '2026-11-20' }, status: 'Entregado' },
    { id: 'MC-HACE-45D', dates: { deliveryDate: '2026-11-04' }, status: 'Entregado' }
  ];

  const recientes = Orders.filtrarEntregadosRecientes(entregados, hoy, 30);
  const ids = recientes.map(p => p.id);
  assert.deepEqual(ids, ['MC-HOY', 'MC-HACE-10D', 'MC-HACE-29D']);
});

test('T1.3: consolidarPedidosPorClienteYFecha nunca fusiona pedidos Entregados o Cancelados con otros pedidos ni pedidos sin fecha', () => {
  const pedidos = [
    {
      id: 'MC-ENT-1',
      customer: { name: 'María Paz', phone: '911111111' },
      dates: { deliveryDate: '2026-12-19', deliveryTime: '10:00' },
      orderType: 'individual',
      items: [{ id: 'item-1', type: 'individual', flavor: 'Vainilla', quantity: 6, unitPrice: 1000, subtotal: 6000 }],
      payment: { total: 6000, depositAmount: 6000, status: 'Pagado total' },
      status: 'Entregado'
    },
    {
      id: 'MC-ACT-2',
      customer: { name: 'María Paz', phone: '911111111' },
      dates: { deliveryDate: '2026-12-19', deliveryTime: '18:00' },
      orderType: 'individual',
      items: [{ id: 'item-1', type: 'individual', flavor: 'Choco', quantity: 10, unitPrice: 1000, subtotal: 10000 }],
      payment: { total: 10000, depositAmount: 0, status: 'Pendiente' },
      status: 'Pendiente'
    },
    {
      id: 'MC-SINFECHA-1',
      customer: { name: 'Sin Fecha', phone: '922222222' },
      dates: { deliveryDate: '' },
      orderType: 'individual',
      items: [{ id: 'item-1', type: 'individual', flavor: 'Limón', quantity: 4, unitPrice: 1000, subtotal: 4000 }],
      payment: { total: 4000, depositAmount: 0, status: 'Pendiente' },
      status: 'Pendiente'
    },
    {
      id: 'MC-SINFECHA-2',
      customer: { name: 'Sin Fecha', phone: '922222222' },
      dates: { deliveryDate: '' },
      orderType: 'individual',
      items: [{ id: 'item-1', type: 'individual', flavor: 'Canela', quantity: 4, unitPrice: 1000, subtotal: 4000 }],
      payment: { total: 4000, depositAmount: 0, status: 'Pendiente' },
      status: 'Pendiente'
    }
  ];

  const resultado = Orders.consolidarPedidosPorClienteYFecha(pedidos);
  assert.equal(resultado.length, 4, 'Ningún pedido entregado ni sin fecha debe fusionarse silenciosamente');
  assert.ok(resultado.some(p => p.id === 'MC-ENT-1' && p.status === 'Entregado'), 'El pedido entregado debe conservarse intacto');
  assert.ok(resultado.some(p => p.id === 'MC-ACT-2' && p.status === 'Pendiente'), 'El pedido activo debe conservarse independiente');
});

test('T2.1: StorageService espeja escrituras en mirror (IndexedDB) y recupera automáticamente si localStorage fue purgado', async () => {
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
  service1.saveOrder({
    id: 'MC-REAL-2026-01',
    customer: { name: 'Compradora Entregada', phone: '+56912345678' },
    dates: { deliveryDate: '2026-12-18' },
    status: 'Entregado',
    payment: { total: 25000, status: 'Pagado total', depositAmount: 25000 }
  });

  // Esperar microtask del espejo
  await new Promise(r => setTimeout(r, 10));
  assert.ok(mirrorData.has(STORAGE_KEYS.ORDERS), 'El espejo debe contener una copia de los pedidos');

  // Simular purga completa de localStorage por Safari/iOS tras 7 días
  lsStore = {};

  // Nueva sesión de la app con localStorage vacío pero mismo espejo IndexedDB
  const service2 = createStorageService({ storage: mockLS, mirror: mockMirror });
  assert.equal(typeof service2.hydrateFromMirror, 'function', 'StorageService debe exponer hydrateFromMirror');

  const res = await service2.hydrateFromMirror();
  assert.equal(res.restored, true, 'Debe restaurar automáticamente desde el espejo');

  const recuperado = service2.getOrderById('MC-REAL-2026-01');
  assert.ok(recuperado, 'La compradora entregada debe recuperarse intacta tras purga de localStorage');
  assert.equal(recuperado.customer.name, 'Compradora Entregada');
  assert.equal(recuperado.status, 'Entregado');
});

test('T2.2: Si la usuaria elimina todos sus pedidos deliberadamente, no se re-inyectan pedidos de muestra antiguos', () => {
  let lsStore = {};
  const mockLS = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(lsStore, k) ? lsStore[k] : null; },
    setItem(k, v) { lsStore[k] = String(v); },
    removeItem(k) { delete lsStore[k]; },
    clear() { lsStore = {}; }
  };

  const service = createStorageService({ storage: mockLS });
  // Borrar todos los pedidos iniciales
  const iniciales = service.getOrders();
  for (const p of iniciales) {
    service.deleteOrder(p.id);
  }

  assert.equal(typeof service.isInitialized, 'function', 'StorageService debe exponer isInitialized');
  assert.equal(service.isInitialized(), true, 'Debe quedar marcada como inicializada tras interacción');
  assert.deepEqual(service.getOrders(), [], 'No debe volver a inyectar seed data tras vaciado deliberado');
});

test('T3.1: index.html incluye el bloque #group-entregados y la opción Entregados en #planning-status-filter', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  assert.match(html, /<select[^>]*id=["']planning-status-filter["'][\s\S]*?<option[^>]*value=["']Entregado["']/i, 'planning-status-filter debe incluir opción Entregado');
  assert.match(html, /id=["']group-entregados["']/i, 'Debe existir el bloque #group-entregados en Planificación');
  assert.match(html, /id=["']container-entregados["']/i, 'Debe existir el contenedor #container-entregados');
  assert.match(html, /id=["']count-entregados["']/i, 'Debe existir el contador #count-entregados');
});

test('T3.2: main.js hidrata desde el espejo IndexedDB, solicita persistencia y reinicia filtro al pulsar #tab-orders', () => {
  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'assets/js/main.js'), 'utf-8');
  assert.match(mainJs, /hydrateFromMirror/i, 'main.js debe hidratar desde el espejo IndexedDB al iniciar');
  assert.match(mainJs, /requestPersistentStorage/i, 'main.js debe solicitar persistencia duradera del navegador');
  assert.match(mainJs, /view-orders[\s\S]*?data-status="todos"/i, 'Al pulsar #tab-orders debe restablecer el filtro a Todos');
});
