const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Production = require('../assets/js/production.js');
const UI = require('../assets/js/ui.js');

const ROOT_DIR = path.resolve(__dirname, '..');

test('T1.1: calcularHistorialMensual agrupa por mes en orden descendente y asigna etiquetas temporales', () => {
  assert.equal(typeof Production.calcularHistorialMensual, 'function', 'Production debe exportar calcularHistorialMensual');

  const fechaRef = new Date(2026, 11, 14); // 14 de Diciembre 2026
  const pedidos = [
    {
      id: 'MC-1',
      customer: { name: 'Ana' },
      dates: { deliveryDate: '2026-10-15', deliveryTime: '12:00' },
      orderType: 'individual',
      items: [{ type: 'individual', flavor: 'Vainilla', quantity: 10, unitPrice: 1000, subtotal: 10000 }],
      status: 'Entregado',
      payment: { total: 10000, status: 'Pagado total', depositAmount: 10000 }
    },
    {
      id: 'MC-2',
      customer: { name: 'Beto' },
      dates: { deliveryDate: '2026-12-20', deliveryTime: '15:00' },
      orderType: 'combo',
      items: [{ type: 'combo', comboName: 'Navidad', quantity: 2, cookiesCount: 6, unitPrice: 12000, subtotal: 24000 }],
      status: 'En producción',
      payment: { total: 24000, status: 'Abono/Seña', depositAmount: 10000 }
    },
    {
      id: 'MC-3',
      customer: { name: 'Carla' },
      dates: { deliveryDate: '2027-01-05', deliveryTime: '10:00' },
      orderType: 'individual',
      items: [{ type: 'individual', flavor: 'Choco', quantity: 6, unitPrice: 1500, subtotal: 9000 }],
      status: 'Pendiente',
      payment: { total: 9000, status: 'Pendiente', depositAmount: 0 }
    }
  ];

  const hist = Production.calcularHistorialMensual(pedidos, fechaRef);
  assert.equal(hist.currentPeriodKey, '2026-12');
  assert.equal(hist.meses.length, 3);

  // Orden descendente: Enero 2027 -> Diciembre 2026 -> Octubre 2026
  assert.equal(hist.meses[0].periodoKey, '2027-01');
  assert.equal(hist.meses[0].periodoNombre, 'Enero 2027');
  assert.equal(hist.meses[0].tipoPeriodo, 'proximo');
  assert.equal(hist.meses[0].etiquetaPeriodo, 'Próximo');

  assert.equal(hist.meses[1].periodoKey, '2026-12');
  assert.equal(hist.meses[1].periodoNombre, 'Diciembre 2026');
  assert.equal(hist.meses[1].tipoPeriodo, 'actual');
  assert.equal(hist.meses[1].etiquetaPeriodo, 'Mes actual');

  assert.equal(hist.meses[2].periodoKey, '2026-10');
  assert.equal(hist.meses[2].periodoNombre, 'Octubre 2026');
  assert.equal(hist.meses[2].tipoPeriodo, 'historico');
  assert.equal(hist.meses[2].etiquetaPeriodo, 'Histórico');
});

test('T1.2: calcularHistorialMensual calcula correctamente totales por mes, galletas (multi-ítem y legados) y totales generales', () => {
  const fechaRef = new Date(2026, 11, 14);
  const pedidos = [
    // Multi-ítem en Diciembre 2026: 12 ind + 2 combos x 6 = 24 galletas
    {
      id: 'MC-10',
      customer: { name: 'Sofía' },
      dates: { deliveryDate: '2026-12-10', deliveryTime: '14:00' },
      orderType: 'mixto',
      items: [
        { type: 'individual', flavor: 'Vainilla', quantity: 12, unitPrice: 1000, subtotal: 12000 },
        { type: 'combo', comboName: 'Caja Fiesta', quantity: 2, cookiesCount: 6, unitPrice: 10000, subtotal: 20000 }
      ],
      status: 'Entregado',
      payment: { total: 32000, status: 'Pagado total', depositAmount: 5000 } // Pagado total => cobrado = 32000, saldo = 0
    },
    // Legado sin items[] en Diciembre 2026: 3 combos x 4 = 12 galletas
    {
      id: 'MC-11',
      customer: { name: 'Luis' },
      dates: { deliveryDate: '2026-12-18', deliveryTime: '16:00' },
      orderType: 'combo',
      details: { comboName: 'Mini Kit', quantity: 3, cookiesCount: 4, unitPrice: 8000, subtotal: 24000 },
      status: 'Pendiente',
      payment: { total: 24000, status: 'Abono/Seña', depositAmount: 10000 } // cobrado = 10000, saldo = 14000
    },
    // Cancelado en Diciembre 2026: NO debe sumar a montos, pedidos válidos ni galletas
    {
      id: 'MC-12',
      customer: { name: 'Cancelado' },
      dates: { deliveryDate: '2026-12-19', deliveryTime: '10:00' },
      orderType: 'individual',
      items: [{ type: 'individual', flavor: 'Limón', quantity: 50, unitPrice: 1000, subtotal: 50000 }],
      status: 'Cancelado',
      payment: { total: 50000, status: 'Abono/Seña', depositAmount: 20000 }
    },
    // Noviembre 2026 con pago Pendiente (aunque tenga depositAmount residual, Pendiente => cobrado 0)
    {
      id: 'MC-13',
      customer: { name: 'María' },
      dates: { deliveryDate: '2026-11-22', deliveryTime: '11:00' },
      orderType: 'individual',
      details: { flavor: 'Canela', quantity: 8, unitPrice: 1500, subtotal: 12000 },
      status: 'Entregado',
      payment: { total: 12000, status: 'Pendiente', depositAmount: 2000 }
    }
  ];

  const hist = Production.calcularHistorialMensual(pedidos, fechaRef);
  assert.equal(hist.meses.length, 2);

  const dic = hist.meses[0];
  assert.equal(dic.periodoKey, '2026-12');
  assert.equal(dic.totalPedidos, 2);
  assert.equal(dic.pedidosCancelados, 1);
  assert.equal(dic.totalGalletas, 36); // 24 + 12
  assert.equal(dic.totalFacturado, 56000); // 32000 + 24000
  assert.equal(dic.totalCobrado, 42000); // 32000 + 10000
  assert.equal(dic.saldoPendiente, 14000); // 0 + 14000
  assert.equal(dic.pedidos.length, 3); // Incluye el cancelado en detalle para transparencia

  const nov = hist.meses[1];
  assert.equal(nov.periodoKey, '2026-11');
  assert.equal(nov.totalPedidos, 1);
  assert.equal(nov.totalGalletas, 8);
  assert.equal(nov.totalFacturado, 12000);
  assert.equal(nov.totalCobrado, 0);
  assert.equal(nov.saldoPendiente, 12000);

  // Totales generales deben cuadrar exactamente con la suma de los meses
  assert.equal(hist.totalesGenerales.totalMeses, 2);
  assert.equal(hist.totalesGenerales.totalPedidos, 3);
  assert.equal(hist.totalesGenerales.pedidosCancelados, 1);
  assert.equal(hist.totalesGenerales.totalGalletas, 44);
  assert.equal(hist.totalesGenerales.totalFacturado, 68000);
  assert.equal(hist.totalesGenerales.totalCobrado, 42000);
  assert.equal(hist.totalesGenerales.saldoPendiente, 26000);
});

test('T1.3: calcularHistorialMensual maneja casos límite (lista vacía, solo cancelados, sin fecha, sobre-abono)', () => {
  const fechaRef = new Date(2026, 11, 14);

  // Caso 1: Lista vacía o nula
  const vacio = Production.calcularHistorialMensual([], fechaRef);
  assert.deepEqual(vacio.meses, []);
  assert.equal(vacio.totalesGenerales.totalFacturado, 0);
  assert.equal(vacio.totalesGenerales.totalGalletas, 0);

  // Caso 2: Mes con solo cancelados + pedido sin fecha + abono mayor al total
  const edgeOrders = [
    {
      id: 'MC-E1',
      customer: { name: 'Solo Cancelado' },
      dates: { deliveryDate: '2026-09-05' },
      status: 'Cancelado',
      items: [{ type: 'individual', quantity: 10, unitPrice: 1000 }],
      payment: { total: 10000, status: 'Pendiente', depositAmount: 0 }
    },
    {
      id: 'MC-E2',
      customer: { name: 'Sin Fecha' },
      dates: {},
      status: 'Pendiente',
      items: [{ type: 'individual', quantity: 5, unitPrice: 2000 }],
      payment: { total: 10000, status: 'Abono/Seña', depositAmount: 15000 } // sobre-abono
    }
  ];

  const res = Production.calcularHistorialMensual(edgeOrders, fechaRef);
  assert.equal(res.meses.length, 2);

  // '2026-09' primero, 'sin-fecha' siempre al final
  assert.equal(res.meses[0].periodoKey, '2026-09');
  assert.equal(res.meses[0].totalPedidos, 0);
  assert.equal(res.meses[0].pedidosCancelados, 1);
  assert.equal(res.meses[0].totalFacturado, 0);
  assert.equal(res.meses[0].totalGalletas, 0);

  assert.equal(res.meses[1].periodoKey, 'sin-fecha');
  assert.equal(res.meses[1].periodoNombre, 'Sin fecha');
  assert.equal(res.meses[1].saldoPendiente, 0); // Nunca negativo
  assert.equal(res.meses[1].totalCobrado, 10000); // Topeado al total para coherencia contable
});

test('T2.1: index.html ubica #monthly-history-section en #view-production debajo de las tarjetas de Balance Financiero', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf-8');
  const idxBalance = html.indexOf('id="metric-ordenes-count"');
  const idxHistory = html.indexOf('id="monthly-history-section"');
  const idxHistoryContainer = html.indexOf('id="monthly-history-container"');
  const idxBaking = html.indexOf('id="production-baking-list"');

  assert.ok(idxHistory > -1, 'Debe existir #monthly-history-section en index.html');
  assert.ok(idxHistoryContainer > idxHistory, 'Debe existir #monthly-history-container dentro de la sección');
  assert.ok(idxHistory > idxBalance && idxHistory < idxBaking, '#monthly-history-section debe estar entre Balance Financiero y Planilla de Horneado');
});

test('T2.2: UI.renderMonthlyHistoryHtml genera tabla PC, tarjetas móvil, Total General y estado vacío', () => {
  assert.equal(typeof UI.renderMonthlyHistoryHtml, 'function', 'UI debe exportar renderMonthlyHistoryHtml');

  // Estado vacío
  const emptyHist = Production.calcularHistorialMensual([], new Date(2026, 11, 14));
  const emptyHtml = UI.renderMonthlyHistoryHtml(emptyHist);
  assert.match(emptyHtml, /Aún no hay historial mensual/i, 'Debe mostrar mensaje amigable si no hay pedidos');

  // Con datos
  const pedidos = [
    {
      id: 'MC-100',
      customer: { name: 'Sandra Vergara' },
      dates: { deliveryDate: '2026-12-10', deliveryTime: '14:00' },
      items: [{ type: 'individual', flavor: 'Vainilla', quantity: 12, unitPrice: 1000, subtotal: 12000 }],
      status: 'Entregado',
      payment: { total: 12000, status: 'Pagado total', depositAmount: 12000 }
    },
    {
      id: 'MC-101',
      customer: { name: 'Isabel Aranda' },
      dates: { deliveryDate: '2026-11-18', deliveryTime: '16:00' },
      items: [{ type: 'combo', comboName: 'Caja 6', quantity: 2, cookiesCount: 6, unitPrice: 10000, subtotal: 20000 }],
      status: 'Pendiente',
      payment: { total: 20000, status: 'Abono/Seña', depositAmount: 8000 }
    }
  ];

  const hist = Production.calcularHistorialMensual(pedidos, new Date(2026, 11, 14));
  const html = UI.renderMonthlyHistoryHtml(hist);

  assert.match(html, /<table[\s\S]*?<thead[\s\S]*?<tbody[\s\S]*?<tfoot/i, 'Debe renderizar tabla semántica con thead, tbody y tfoot');
  assert.match(html, /Diciembre 2026/i, 'Debe mostrar Diciembre 2026');
  assert.match(html, /Noviembre 2026/i, 'Debe mostrar Noviembre 2026');
  assert.match(html, /Mes actual/i, 'Debe etiquetar el mes actual');
  assert.match(html, /Total General/i, 'Debe incluir fila/tarjeta de Total General');
  assert.match(html, /md:hidden/i, 'Debe incluir variante responsiva móvil en tarjetas');
  assert.match(html, /data-action="toggle-month-history"/i, 'Debe incluir trigger interactivo para expandir cada mes');
  assert.match(html, /aria-expanded="false"/i, 'Los meses cerrados deben indicar aria-expanded="false"');
});

test('T2.3: Al expandir un mes, renderMonthlyHistoryHtml muestra el detalle de sus pedidos con acceso a ver detalle', () => {
  const pedidos = [
    {
      id: 'MC-200',
      customer: { name: 'Constanza Blest' },
      dates: { deliveryDate: '2026-12-12', deliveryTime: '15:00' },
      items: [{ type: 'individual', flavor: 'Choco', quantity: 15, unitPrice: 1000, subtotal: 15000 }],
      status: 'En producción',
      payment: { total: 15000, status: 'Abono/Seña', depositAmount: 5000 }
    }
  ];

  const hist = Production.calcularHistorialMensual(pedidos, new Date(2026, 11, 14));
  const htmlExpanded = UI.renderMonthlyHistoryHtml(hist, { expandedMonths: new Set(['2026-12']) });

  assert.match(htmlExpanded, /aria-expanded="true"/i, 'El mes expandido debe tener aria-expanded="true"');
  assert.match(htmlExpanded, /Constanza Blest/i, 'Debe mostrar el nombre del cliente dentro del detalle del mes');
  assert.match(htmlExpanded, /2026-12-12/i, 'Debe mostrar la fecha de entrega del pedido');
  assert.match(htmlExpanded, /data-action="view-detail"[^>]*data-id="MC-200"/i, 'Debe permitir abrir el modal de detalle del pedido');
});
