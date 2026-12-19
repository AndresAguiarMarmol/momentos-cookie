/**
 * assets/js/orders.js
 * Lógica de negocio pura para Momentos Cookie (cálculos, semáforo, ordenamiento y búsqueda).
 * Funciones desacopladas del DOM y testeables de forma determinista.
 */

function calcularSubtotal(cantidad, precioUnitario) {
  const cant = Math.max(0, Number(cantidad) || 0);
  const precio = Math.max(0, Number(precioUnitario) || 0);
  return Math.round(cant * precio);
}

function calcularSaldoPendiente(total, montoAbono, estadoPago) {
  const totalLimpio = Math.max(0, Math.round(Number(total) || 0));

  if (estadoPago === 'Pagado total') {
    return {
      total: totalLimpio,
      abono: totalLimpio,
      saldo: 0
    };
  }

  if (estadoPago === 'Abono/Seña') {
    const abonoLimpio = Math.min(totalLimpio, Math.max(0, Math.round(Number(montoAbono) || 0)));
    return {
      total: totalLimpio,
      abono: abonoLimpio,
      saldo: totalLimpio - abonoLimpio
    };
  }

  // Estado 'Pendiente' u otro
  return {
    total: totalLimpio,
    abono: 0,
    saldo: totalLimpio
  };
}

function clasificarPedidoPorUrgencia(fechaEntrega, horaEntrega, estadoPedido, hoy = new Date()) {
  if (estadoPedido === 'Entregado' || estadoPedido === 'Cancelado') {
    return 'finalizado';
  }

  if (!fechaEntrega) {
    return 'proximas';
  }

  const [y, m, d] = fechaEntrega.split('-').map(Number);
  const [h, min] = (horaEntrega && horaEntrega.trim() ? horaEntrega.trim() : '23:59').split(':').map(Number);

  const target = new Date(y, (m || 1) - 1, d || 1, isNaN(h) ? 23 : h, isNaN(min) ? 59 : min, 0, 0);
  const diffMs = target.getTime() - hoy.getTime();

  if (diffMs < 0) {
    return 'atrasado';
  }

  if (diffMs <= 24 * 60 * 60 * 1000) {
    return 'urgente_hoy';
  }

  if (diffMs <= 7 * 24 * 60 * 60 * 1000) {
    return 'esta_semana';
  }

  return 'proximas';
}

function ordenarPedidosPorFecha(pedidos = []) {
  const lista = Array.isArray(pedidos) ? pedidos : [];
  return [...lista].sort((a, b) => {
    const fechaA = (a.dates && a.dates.deliveryDate) || '9999-12-31';
    const horaA = (a.dates && a.dates.deliveryTime && a.dates.deliveryTime.trim()) || '23:59';
    const fechaB = (b.dates && b.dates.deliveryDate) || '9999-12-31';
    const horaB = (b.dates && b.dates.deliveryTime && b.dates.deliveryTime.trim()) || '23:59';

    const [yA, mA, dA] = fechaA.split('-').map(Number);
    const [hA, minA] = horaA.split(':').map(Number);
    const timeA = new Date(yA, (mA || 1) - 1, dA || 1, hA || 0, minA || 0).getTime();

    const [yB, mB, dB] = fechaB.split('-').map(Number);
    const [hB, minB] = horaB.split(':').map(Number);
    const timeB = new Date(yB, (mB || 1) - 1, dB || 1, hB || 0, minB || 0).getTime();

    return timeA - timeB;
  });
}

function agruparPedidosPorSemaforo(pedidos = [], hoy = new Date()) {
  const grupos = {
    atrasados: [],
    urgenteHoy: [],
    estaSemana: [],
    proximas: [],
    entregados: [],
    cancelados: []
  };

  const lista = Array.isArray(pedidos) ? pedidos : [];
  const ordenados = ordenarPedidosPorFecha(lista);

  for (const pedido of ordenados) {
    if (pedido.status === 'Entregado') {
      grupos.entregados.push(pedido);
      continue;
    }
    if (pedido.status === 'Cancelado') {
      grupos.cancelados.push(pedido);
      continue;
    }

    const fecha = (pedido.dates && pedido.dates.deliveryDate) || '';
    const hora = (pedido.dates && pedido.dates.deliveryTime) || '';
    const categoria = clasificarPedidoPorUrgencia(fecha, hora, pedido.status, hoy);

    if (categoria === 'atrasado') {
      grupos.atrasados.push(pedido);
    } else if (categoria === 'urgente_hoy') {
      grupos.urgenteHoy.push(pedido);
    } else if (categoria === 'esta_semana') {
      grupos.estaSemana.push(pedido);
    } else if (categoria === 'proximas') {
      grupos.proximas.push(pedido);
    }
  }

  // Entregados y cancelados ordenados del más reciente al más antiguo
  grupos.entregados.reverse();
  grupos.cancelados.reverse();

  return grupos;
}

/**
 * Filtra pedidos entregados cuya fecha de entrega esté dentro de los últimos N días
 * respecto a `hoy` (incluyendo entregados de hoy o con fecha futura ya entregados).
 */
function filtrarEntregadosRecientes(entregados = [], hoy = new Date(), dias = 30) {
  if (!Array.isArray(entregados) || entregados.length === 0) return [];
  const ref = (hoy instanceof Date && !isNaN(hoy)) ? hoy : new Date();
  const inicioHoy = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 0, 0, 0, 0);
  const limiteMs = inicioHoy.getTime() - Math.max(0, Number(dias) || 30) * 24 * 60 * 60 * 1000;

  return entregados.filter(pedido => {
    const rawFecha = (pedido.dates && pedido.dates.deliveryDate) ||
                     (pedido.dates && pedido.dates.createdAt && String(pedido.dates.createdAt).slice(0, 10)) ||
                     '';
    if (!rawFecha) return true;
    const partes = rawFecha.split('-').map(Number);
    if (partes.length < 3 || isNaN(partes[0]) || isNaN(partes[1]) || isNaN(partes[2])) return true;
    const fechaPedido = new Date(partes[0], partes[1] - 1, partes[2], 0, 0, 0, 0).getTime();
    return fechaPedido >= limiteMs;
  });
}

function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function filtrarPedidos(pedidos = [], { textoBusqueda = '', estadoFiltro = 'todos' } = {}) {
  const termino = normalizarTexto(textoBusqueda);
  const soloDigitosTermino = termino.replace(/\D/g, '');

  return pedidos.filter(pedido => {
    // Filtro por estado
    if (estadoFiltro === 'saldo-pendiente') {
      if (!tieneSaldoPendiente(pedido)) {
        return false;
      }
    } else if (estadoFiltro && estadoFiltro !== 'todos' && pedido.status !== estadoFiltro) {
      return false;
    }

    if (!termino) {
      return true;
    }

    // Filtro por texto en cliente, teléfono o ID
    const nombreNorm = normalizarTexto(pedido.customer && pedido.customer.name);
    const idNorm = normalizarTexto(pedido.id);
    const telefono = String((pedido.customer && pedido.customer.phone) || '');
    const telefonoDigitos = telefono.replace(/\D/g, '');

    const coincideNombre = nombreNorm.includes(termino);
    const coincideId = idNorm.includes(termino);
    const coincideTelefono = (soloDigitosTermino && telefonoDigitos.includes(soloDigitosTermino)) ||
                             normalizarTexto(telefono).includes(termino);

    return coincideNombre || coincideId || coincideTelefono;
  });
}

function generarIdPedido(secuencial = 1, fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  const sec = String(secuencial).padStart(3, '0');
  return `MC-${anio}${mes}${dia}-${sec}`;
}

function construirEnlaceWhatsApp(telefono, cliente, codigoPedido, estadoPedido) {
  const digitos = String(telefono || '').replace(/\D/g, '');
  const mensaje = `¡Hola ${cliente || ''}! Te contactamos de Momentos Cookie respecto a tu pedido ${codigoPedido || ''}. El estado actual es: ${estadoPedido || 'Pendiente'}.`;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`;
}

function formatearMoneda(monto, simbolo = '$') {
  const valor = Math.round(Number(monto) || 0);
  const formateado = valor.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${simbolo}${formateado}`;
}

/**
 * Normaliza un pedido para garantizar que siempre exponga la propiedad `items: [...]`.
 * Si el pedido tiene el esquema anterior monoproducto (`orderType` y `details`),
 * lo convierte en un arreglo de 1 ítem sin modificar los datos de origen.
 */
function normalizeOrder(order) {
  if (!order) return order;

  if (Array.isArray(order.items) && order.items.length > 0) {
    const items = order.items.map((it, idx) => ({
      id: it.id || `item-${idx + 1}`,
      type: it.type || (it.comboName ? 'combo' : 'individual'),
      flavor: it.flavor || '',
      comboName: it.comboName || '',
      cookiesCount: Number(it.cookiesCount) || (it.type === 'combo' ? 6 : 1),
      packaging: it.packaging || '',
      hasPaintKit: Boolean(it.hasPaintKit),
      quantity: Math.max(1, Number(it.quantity) || 1),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      subtotal: it.subtotal !== undefined ? Number(it.subtotal) : calcularSubtotal(it.quantity, it.unitPrice)
    }));
    return {
      ...order,
      items
    };
  }

  // Esquema legado monoproducto
  const type = order.orderType || 'individual';
  const det = order.details || {};
  const singleItem = {
    id: 'item-1',
    type: type,
    flavor: det.flavor || '',
    comboName: det.comboName || '',
    cookiesCount: Number(det.cookiesCount) || (type === 'combo' ? 6 : 1),
    packaging: det.packaging || '',
    hasPaintKit: Boolean(det.hasPaintKit),
    quantity: Math.max(1, Number(det.quantity) || 1),
    unitPrice: Math.max(0, Number(det.unitPrice) || 0),
    subtotal: det.subtotal !== undefined ? Number(det.subtotal) : calcularSubtotal(det.quantity, det.unitPrice)
  };

  return {
    ...order,
    items: [singleItem]
  };
}

/**
 * Calcula totales, subtotales, saldo y total de galletas de una colección de ítems.
 */
function calcularTotalesPedido(items = [], montoAbono = 0, estadoPago = 'Pendiente') {
  let total = 0;
  let totalGalletas = 0;

  for (const it of items) {
    const cant = Math.max(0, Number(it.quantity) || 0);
    const precio = Math.max(0, Number(it.unitPrice) || 0);
    const sub = it.subtotal !== undefined && !isNaN(Number(it.subtotal))
      ? Number(it.subtotal)
      : Math.round(cant * precio);
    total += sub;

    const galletasPorUnidad = it.type === 'combo'
      ? Math.max(1, Number(it.cookiesCount) || 1)
      : 1;
    totalGalletas += cant * galletasPorUnidad;
  }

  const saldoInfo = calcularSaldoPendiente(total, montoAbono, estadoPago);

  return {
    total,
    totalGalletas,
    abono: saldoInfo.abono,
    saldo: saldoInfo.saldo
  };
}

/**
 * Genera un texto resumen amigable y conciso de los ítems para tarjetas y listas.
 */
function formatearResumenItems(order) {
  if (!order) return '';
  const ord = normalizeOrder(order);
  const items = ord.items || [];
  if (items.length === 0) return 'Sin ítems';

  let totalGalletas = 0;
  const descripciones = items.map(it => {
    const cant = Number(it.quantity) || 1;
    const galletasPorUnidad = it.type === 'combo'
      ? Math.max(1, Number(it.cookiesCount) || 1)
      : 1;
    totalGalletas += cant * galletasPorUnidad;

    if (it.type === 'combo') {
      const nombre = it.comboName || 'Combo Especial';
      const extraPintura = it.hasPaintKit ? ' + Kit Pintura' : '';
      return `${cant}x ${nombre}${extraPintura}`;
    }
    const sabor = it.flavor || 'Surtidas';
    return `${cant}x ${sabor}`;
  });

  const textoItems = items.length === 1 ? '1 ítem' : `${items.length} ítems`;
  return `${textoItems} (${totalGalletas} galletas): ${descripciones.join(', ')}`;
}

/**
 * Normaliza nombres de clientes para agrupación insensible a mayúsculas, acentos o separadores.
 */
function normalizarClaveCliente(nombre) {
  if (!nombre) return '';
  let n = nombre.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Alias o variantes tipográficas conocidas
  if (n === 'alejanda olea') n = 'alejandra olea';
  if (n === 'andres trabajo' || n === 'andres  trabajo') n = 'andres trabajo';

  return n;
}

/**
 * Consolida una colección de pedidos agrupándolos por cliente y fecha de entrega.
 * Si un cliente tiene múltiples órdenes para la misma fecha, las fusiona en un
 * único pedido multi-ítem sumando todos los artículos, montos y abonos.
 */
function consolidarPedidosPorClienteYFecha(pedidos = []) {
  if (!Array.isArray(pedidos) || pedidos.length === 0) return [];

  const grupos = new Map();
  const resultado = [];

  for (const rawPedido of pedidos) {
    const p = normalizeOrder(rawPedido);
    const fechaKey = (p.dates && p.dates.deliveryDate ? String(p.dates.deliveryDate).trim() : '');
    const esFinalizado = p.status === 'Entregado' || p.status === 'Cancelado';

    // Nunca fusionar pedidos ya entregados/cancelados ni pedidos sin fecha comprometida
    if (esFinalizado || !fechaKey) {
      resultado.push(p);
      continue;
    }

    const clienteKey = normalizarClaveCliente(p.customer?.name);
    const key = `${clienteKey}_${fechaKey}`;

    if (!grupos.has(key)) {
      grupos.set(key, []);
    }
    grupos.get(key).push(p);
  }

  for (const [, lista] of grupos.entries()) {
    if (lista.length === 1) {
      resultado.push(lista[0]);
      continue;
    }

    // Fusionar múltiples pedidos en uno solo
    const base = lista[0];
    const todosItems = [];
    let abonoTotal = 0;
    const notasSet = new Set();

    const statusPriority = {
      'En producción': 5,
      'Listo para entrega': 4,
      'Pendiente': 3,
      'Entregado': 2,
      'Cancelado': 1
    };
    let mejorStatus = base.status || 'Pendiente';

    for (const ord of lista) {
      if ((statusPriority[ord.status] || 0) > (statusPriority[mejorStatus] || 0)) {
        mejorStatus = ord.status;
      }

      abonoTotal += Number(ord.payment?.depositAmount) || 0;

      if (ord.notes && ord.notes.trim()) {
        notasSet.add(ord.notes.trim());
      }

      const itemsOrden = ord.items || [];
      for (const it of itemsOrden) {
        todosItems.push({
          ...it,
          id: `item-${todosItems.length + 1}`
        });
      }
    }

    let granTotal = 0;
    let tieneInd = false;
    let tieneCombo = false;

    for (const it of todosItems) {
      const cant = Math.max(1, Number(it.quantity) || 1);
      const precio = Math.max(0, Number(it.unitPrice) || 0);
      const sub = it.subtotal !== undefined ? Number(it.subtotal) : Math.round(cant * precio);
      it.subtotal = sub;
      granTotal += sub;

      if (it.type === 'combo') tieneCombo = true;
      else tieneInd = true;
    }

    const orderType = (tieneInd && tieneCombo) ? 'mixto' : (tieneCombo ? 'combo' : 'individual');

    let paymentStatus = 'Pendiente';
    if (abonoTotal >= granTotal && granTotal > 0) {
      paymentStatus = 'Pagado total';
      abonoTotal = granTotal;
    } else if (abonoTotal > 0) {
      paymentStatus = 'Abono/Seña';
    }

    const mejorNombre = lista.map(o => o.customer?.name).sort((a, b) => b.length - a.length)[0] || base.customer?.name;
    const mejorTelefono = lista.map(o => o.customer?.phone).find(tel => tel && tel.trim().length >= 8) || base.customer?.phone;
    const mejorEmail = lista.map(o => o.customer?.email).find(em => em && em.trim()) || base.customer?.email || '';

    const primer = todosItems[0] || {};
    const details = {
      flavor: primer.flavor || '',
      comboName: primer.comboName || '',
      cookiesCount: primer.cookiesCount || 1,
      packaging: primer.packaging || '',
      hasPaintKit: primer.hasPaintKit || false,
      quantity: primer.quantity || 1,
      unitPrice: primer.unitPrice || 0,
      subtotal: primer.subtotal || 0
    };

    resultado.push({
      id: base.id,
      customer: {
        name: mejorNombre,
        phone: mejorTelefono,
        email: mejorEmail
      },
      dates: {
        createdAt: base.dates?.createdAt || new Date().toISOString(),
        deliveryDate: base.dates?.deliveryDate || '',
        deliveryTime: base.dates?.deliveryTime || '15:00'
      },
      orderType,
      items: todosItems,
      details,
      notes: Array.from(notasSet).join(' | '),
      status: mejorStatus,
      payment: {
        total: granTotal,
        status: paymentStatus,
        depositAmount: abonoTotal
      }
    });
  }

  return resultado;
}

/**
 * Determina si una orden tiene saldo pendiente de cobro.
 * Retorna true si la orden no está cancelada y aún tiene saldo por cobrar o estado no completado.
 */
function tieneSaldoPendiente(order) {
  if (!order || order.status === 'Cancelado') return false;
  if (order.payment?.status === 'Pagado total') return false;

  const total = Number(order.payment?.total ?? order.payment?.totalAmount) || 0;
  const abono = Number(order.payment?.depositAmount ?? order.payment?.abono) || 0;
  const saldo = Math.max(0, total - abono);

  if (saldo <= 0 && order.payment?.status === 'Pagado total') return false;
  return saldo > 0 || order.payment?.status === 'Pendiente' || order.payment?.status === 'Abono/Seña';
}

/**
 * Filtra una colección de órdenes retornando únicamente las que tienen saldo pendiente.
 */
function filtrarPedidosConSaldoPendiente(pedidos) {
  if (!Array.isArray(pedidos)) return [];
  return pedidos.filter(tieneSaldoPendiente);
}

/**
 * Obtiene la cantidad de pedidos con saldo pendiente y el total acumulado por cobrar.
 */
function obtenerMetricasSaldoPendiente(pedidos) {
  if (!Array.isArray(pedidos)) return { cantidad: 0, totalSaldo: 0 };
  const pendientes = pedidos.filter(tieneSaldoPendiente);
  const totalSaldo = pendientes.reduce((acc, ord) => {
    const total = Number(ord.payment?.total ?? ord.payment?.totalAmount) || 0;
    const abono = Number(ord.payment?.depositAmount ?? ord.payment?.abono) || 0;
    return acc + Math.max(0, total - abono);
  }, 0);

  return {
    cantidad: pendientes.length,
    totalSaldo
  };
}

/**
 * Agrupa los pedidos en 3 bloques temporales por período (mes calendario):
 * - periodoActual: Pedidos cuya entrega corresponde al mes en curso (con prioridad).
 * - proximos: Pedidos cuya entrega corresponde a meses futuros.
 * - anteriores: Pedidos cuya entrega corresponde a meses pasados / histórico.
 * @param {Array} pedidos - Lista de pedidos
 * @param {Date} [fechaReferencia=new Date()] - Fecha base para determinar el período actual
 * @returns {{ periodoActual: Array, proximos: Array, anteriores: Array, currentPeriodKey: string, periodoNombre: string }}
 */
function agruparPedidosPorPeriodo(pedidos = [], fechaReferencia = new Date()) {
  const ref = fechaReferencia instanceof Date && !isNaN(fechaReferencia) ? fechaReferencia : new Date();
  const yRef = ref.getFullYear();
  const mRef = ref.getMonth() + 1;
  const currentPeriodKey = `${yRef}-${String(mRef).padStart(2, '0')}`;

  const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const periodoNombre = `${meses[mRef - 1]} ${yRef}`;

  const grupos = {
    currentPeriodKey,
    periodoNombre,
    periodoActual: [],
    proximos: [],
    anteriores: []
  };

  const lista = Array.isArray(pedidos) ? pedidos : [];
  const ordenados = ordenarPedidosPorFecha(lista);

  for (const pedido of ordenados) {
    const rawFecha = (pedido.dates && pedido.dates.deliveryDate) ||
                     (pedido.dates && pedido.dates.createdAt && pedido.dates.createdAt.slice(0, 10)) ||
                     '';
    if (!rawFecha) {
      grupos.periodoActual.push(pedido);
      continue;
    }

    const orderPeriodKey = rawFecha.slice(0, 7);
    if (orderPeriodKey === currentPeriodKey) {
      grupos.periodoActual.push(pedido);
    } else if (orderPeriodKey > currentPeriodKey) {
      grupos.proximos.push(pedido);
    } else {
      grupos.anteriores.push(pedido);
    }
  }

  return grupos;
}

// Exportación dual: CommonJS para pruebas Node.js y objeto global para el navegador
const OrdersModule = {
  calcularSubtotal,
  calcularSaldoPendiente,
  clasificarPedidoPorUrgencia,
  ordenarPedidosPorFecha,
  agruparPedidosPorSemaforo,
  filtrarEntregadosRecientes,
  agruparPedidosPorPeriodo,
  normalizarTexto,
  filtrarPedidos,
  generarIdPedido,
  construirEnlaceWhatsApp,
  formatearMoneda,
  normalizeOrder,
  calcularTotalesPedido,
  formatearResumenItems,
  consolidarPedidosPorClienteYFecha,
  tieneSaldoPendiente,
  filtrarPedidosConSaldoPendiente,
  obtenerMetricasSaldoPendiente
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = OrdersModule;
}

if (typeof window !== 'undefined') {
  window.Orders = OrdersModule;
}

