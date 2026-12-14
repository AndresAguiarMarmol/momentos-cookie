/**
 * assets/js/production.js
 * Funciones puras para consolidación de horneado en cocina, métricas financieras y formateo CSV/JSON.
 */

function consolidarProduccion(pedidos = [], { rango = 'activos', hoy = new Date() } = {}) {
  const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const finSemanaTime = hoy.getTime() + 7 * 24 * 60 * 60 * 1000;

  // Filtrar solo pedidos que requieran producción (no entregados ni cancelados)
  const pedidosProduccion = pedidos.filter(p => {
    if (p.status === 'Entregado' || p.status === 'Cancelado') {
      return false;
    }

    const fEntrega = p.dates && p.dates.deliveryDate;
    if (!fEntrega) return true;

    if (rango === 'hoy') {
      return fEntrega === hoyStr;
    }

    if (rango === 'semana') {
      const [y, m, d] = fEntrega.split('-').map(Number);
      const targetTime = new Date(y, (m || 1) - 1, d || 1).getTime();
      return targetTime <= finSemanaTime;
    }

    return true; // 'activos'
  });

  const sabores = {};
  const combos = {};
  const empaques = {};
  let totalGalletas = 0;
  let totalKitsPintura = 0;

  for (const orden of pedidosProduccion) {
    const items = (Array.isArray(orden.items) && orden.items.length > 0)
      ? orden.items
      : [
          orden.orderType === 'combo'
            ? {
                type: 'combo',
                comboName: (orden.details && orden.details.comboName) || 'Combo Especial',
                quantity: Math.max(1, Number(orden.details && orden.details.quantity) || 1),
                cookiesCount: Math.max(1, Number(orden.details && orden.details.cookiesCount) || 6),
                hasPaintKit: Boolean(orden.details && orden.details.hasPaintKit),
                packaging: (orden.details && orden.details.packaging) || 'Caja decorativa'
              }
            : {
                type: 'individual',
                flavor: (orden.details && orden.details.flavor) || 'Galletas Artesanales',
                quantity: Math.max(0, Number(orden.details && orden.details.quantity) || 0)
              }
        ];

    for (const item of items) {
      if (item.type === 'combo') {
        const nombre = item.comboName || 'Combo Especial';
        const cantCombos = Math.max(1, Number(item.quantity) || 1);
        const galletasPorCombo = Math.max(1, Number(item.cookiesCount) || 6);
        const subtotalGalletas = cantCombos * galletasPorCombo;

        combos[nombre] = (combos[nombre] || 0) + cantCombos;
        totalGalletas += subtotalGalletas;

        if (item.hasPaintKit) {
          totalKitsPintura += cantCombos;
        }

        const empaque = item.packaging || 'Caja decorativa';
        empaques[empaque] = (empaques[empaque] || 0) + cantCombos;
      } else {
        const sabor = item.flavor || 'Galletas Artesanales';
        const cant = Math.max(0, Number(item.quantity) || 0);

        sabores[sabor] = (sabores[sabor] || 0) + cant;
        totalGalletas += cant;
      }
    }
  }

  return {
    totalGalletas,
    sabores,
    combos,
    empaques,
    totalKitsPintura,
    ordenesContadas: pedidosProduccion.length
  };
}

function calcularMetricasFinancieras(pedidos = []) {
  let totalFacturado = 0;
  let totalCobrado = 0;
  let pedidosActivos = 0;
  let pedidosEntregados = 0;
  let pedidosCancelados = 0;

  for (const p of pedidos) {
    if (p.status === 'Cancelado') {
      pedidosCancelados++;
      continue;
    }

    if (p.status === 'Entregado') {
      pedidosEntregados++;
    } else {
      pedidosActivos++;
    }

    const total = Math.max(0, Number(p.payment && p.payment.total) || 0);
    let abono = Math.max(0, Number(p.payment && p.payment.depositAmount) || 0);

    if (p.payment && p.payment.status === 'Pagado total') {
      abono = total;
    } else if (p.payment && p.payment.status === 'Pendiente') {
      abono = 0;
    }

    totalFacturado += total;
    totalCobrado += abono;
  }

  const saldoPendiente = Math.max(0, totalFacturado - totalCobrado);
  const totalValidos = pedidosActivos + pedidosEntregados;
  const tasaEfectividad = totalValidos > 0 ? Math.round((pedidosEntregados / (totalValidos + pedidosCancelados)) * 100) : 100;

  return {
    totalFacturado,
    totalCobrado,
    saldoPendiente,
    pedidosActivos,
    pedidosEntregados,
    pedidosCancelados,
    tasaEfectividad
  };
}

function escaparCsv(texto) {
  const str = String(texto || '');
  if (str.includes(';') || str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generarCsvPedidos(pedidos = []) {
  const BOM = '\uFEFF';
  const cabeceras = [
    'ID',
    'Fecha Entrega',
    'Hora',
    'Cliente',
    'Teléfono',
    'Correo',
    'Modalidad',
    'Producto / Sabor',
    'Cantidad',
    'Total ($)',
    'Abonado ($)',
    'Saldo ($)',
    'Estado Pedido',
    'Estado Pago',
    'Notas'
  ];

  const filas = [cabeceras.join(';')];

  for (const p of pedidos) {
    const isCombo = p.orderType === 'combo';
    const prodDesc = isCombo ? (p.details && p.details.comboName) : (p.details && p.details.flavor);
    const total = Number(p.payment && p.payment.total) || 0;
    const abono = Number(p.payment && p.payment.depositAmount) || 0;
    const saldo = Math.max(0, total - abono);

    const fila = [
      escaparCsv(p.id),
      escaparCsv(p.dates && p.dates.deliveryDate),
      escaparCsv(p.dates && p.dates.deliveryTime),
      escaparCsv(p.customer && p.customer.name),
      escaparCsv(p.customer && p.customer.phone),
      escaparCsv(p.customer && p.customer.email),
      escaparCsv(p.orderType),
      escaparCsv(prodDesc),
      Number(p.details && p.details.quantity) || 1,
      total,
      abono,
      saldo,
      escaparCsv(p.status),
      escaparCsv(p.payment && p.payment.status),
      escaparCsv(p.notes)
    ];

    filas.push(fila.join(';'));
  }

  return BOM + filas.join('\r\n');
}

function validarEstructuraBackup(data) {
  if (!data) {
    return { valid: false, valido: false, error: 'Datos no proporcionados.' };
  }

  let parsed = data;
  if (typeof data === 'string') {
    try {
      parsed = JSON.parse(data);
    } catch {
      return { valid: false, valido: false, error: 'El archivo no contiene un JSON válido.' };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, valido: false, error: 'Formato de respaldo inválido.' };
  }

  const items = Array.isArray(parsed) ? parsed : parsed.orders;
  const settings = parsed.settings || null;
  const version = parsed.version || '1.0';

  if (!Array.isArray(items)) {
    return { valid: false, valido: false, error: 'El archivo de respaldo debe contener una lista de pedidos.' };
  }

  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    if (!p || typeof p !== 'object' || !p.id || !p.customer) {
      return { valid: false, valido: false, error: `El pedido en posición ${i + 1} no cumple con el esquema requerido (ID y cliente).` };
    }
  }

  return {
    valid: true,
    valido: true,
    error: null,
    count: items.length,
    items,
    settings,
    version,
    exportDate: parsed.exportDate || null
  };
}

function fusionarPedidos(pedidosLocales = [], pedidosImportados = []) {
  const mapa = new Map();

  for (const local of pedidosLocales) {
    if (local && local.id) {
      mapa.set(local.id, { ...local });
    }
  }

  for (const imp of pedidosImportados) {
    if (imp && imp.id) {
      mapa.set(imp.id, { ...mapa.get(imp.id), ...imp });
    }
  }

  return Array.from(mapa.values());
}

/**
 * Calcula la cantidad total de galletas de un pedido (soporta multi-ítem y esquema legado).
 */
function contarGalletasPedido(orden) {
  if (!orden || typeof orden !== 'object') return 0;

  const items = (Array.isArray(orden.items) && orden.items.length > 0)
    ? orden.items
    : [
        orden.orderType === 'combo'
          ? {
              type: 'combo',
              quantity: Math.max(1, Number(orden.details && orden.details.quantity) || 1),
              cookiesCount: Math.max(1, Number(orden.details && orden.details.cookiesCount) || 6)
            }
          : {
              type: 'individual',
              quantity: Math.max(0, Number(orden.details && orden.details.quantity) || 0)
            }
      ];

  let total = 0;
  for (const item of items) {
    if (item.type === 'combo') {
      const cantCombos = Math.max(1, Number(item.quantity) || 1);
      const galletasPorCombo = Math.max(1, Number(item.cookiesCount) || 6);
      total += cantCombos * galletasPorCombo;
    } else {
      total += Math.max(0, Number(item.quantity) || 0);
    }
  }
  return total;
}

/**
 * Agrupa los pedidos por mes calendario (YYYY-MM) y calcula totales mensuales y generales.
 * Excluye pedidos cancelados de totales monetarios y de galletas, pero los incluye en el detalle del mes.
 * @param {Array} pedidos
 * @param {Date} [fechaReferencia=new Date()]
 */
function calcularHistorialMensual(pedidos = [], fechaReferencia = new Date()) {
  const ref = (fechaReferencia instanceof Date && !isNaN(fechaReferencia)) ? fechaReferencia : new Date();
  const yRef = ref.getFullYear();
  const mRef = ref.getMonth() + 1;
  const currentPeriodKey = `${yRef}-${String(mRef).padStart(2, '0')}`;

  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const totalesGenerales = {
    totalMeses: 0,
    totalPedidos: 0,
    pedidosCancelados: 0,
    totalGalletas: 0,
    totalFacturado: 0,
    totalCobrado: 0,
    saldoPendiente: 0
  };

  if (!Array.isArray(pedidos) || pedidos.length === 0) {
    return {
      currentPeriodKey,
      meses: [],
      totalesGenerales
    };
  }

  const mapaMeses = new Map();

  for (const orden of pedidos) {
    if (!orden || typeof orden !== 'object') continue;

    const rawFecha = (orden.dates && orden.dates.deliveryDate) ||
                     (orden.dates && orden.dates.createdAt && String(orden.dates.createdAt).slice(0, 10)) ||
                     '';
    const matchPeriodo = typeof rawFecha === 'string' ? rawFecha.match(/^(\d{4})-(\d{2})/) : null;

    let periodoKey = 'sin-fecha';
    let periodoNombre = 'Sin fecha';
    let tipoPeriodo = 'sin-fecha';
    let etiquetaPeriodo = 'Sin fecha';

    if (matchPeriodo) {
      const anio = Number(matchPeriodo[1]);
      const mesNum = Number(matchPeriodo[2]);
      if (mesNum >= 1 && mesNum <= 12) {
        periodoKey = `${matchPeriodo[1]}-${matchPeriodo[2]}`;
        periodoNombre = `${mesesNombres[mesNum - 1]} ${anio}`;
        if (periodoKey === currentPeriodKey) {
          tipoPeriodo = 'actual';
          etiquetaPeriodo = 'Mes actual';
        } else if (periodoKey > currentPeriodKey) {
          tipoPeriodo = 'proximo';
          etiquetaPeriodo = 'Próximo';
        } else {
          tipoPeriodo = 'historico';
          etiquetaPeriodo = 'Histórico';
        }
      }
    }

    if (!mapaMeses.has(periodoKey)) {
      mapaMeses.set(periodoKey, {
        periodoKey,
        periodoNombre,
        tipoPeriodo,
        etiquetaPeriodo,
        totalPedidos: 0,
        pedidosCancelados: 0,
        pedidosEntregados: 0,
        pedidosActivos: 0,
        totalGalletas: 0,
        totalFacturado: 0,
        totalCobrado: 0,
        saldoPendiente: 0,
        pedidos: []
      });
    }

    const bucket = mapaMeses.get(periodoKey);
    const galletas = contarGalletasPedido(orden);
    const total = Math.max(0, Number(orden.payment && orden.payment.total) || 0);
    let abono = Math.max(0, Number(orden.payment && orden.payment.depositAmount) || 0);

    if (orden.payment && orden.payment.status === 'Pagado total') {
      abono = total;
    } else if (orden.payment && orden.payment.status === 'Pendiente') {
      abono = 0;
    } else if (abono > total) {
      abono = total;
    }

    const saldo = Math.max(0, total - abono);
    const esCancelado = orden.status === 'Cancelado';

    if (esCancelado) {
      bucket.pedidosCancelados += 1;
      totalesGenerales.pedidosCancelados += 1;
    } else {
      bucket.totalPedidos += 1;
      if (orden.status === 'Entregado') {
        bucket.pedidosEntregados += 1;
      } else {
        bucket.pedidosActivos += 1;
      }
      bucket.totalGalletas += galletas;
      bucket.totalFacturado += total;
      bucket.totalCobrado += abono;
      bucket.saldoPendiente += saldo;

      totalesGenerales.totalPedidos += 1;
      totalesGenerales.totalGalletas += galletas;
      totalesGenerales.totalFacturado += total;
      totalesGenerales.totalCobrado += abono;
      totalesGenerales.saldoPendiente += saldo;
    }

    bucket.pedidos.push({
      id: orden.id || '',
      customerName: (orden.customer && orden.customer.name) || 'Cliente',
      deliveryDate: (orden.dates && orden.dates.deliveryDate) || '',
      deliveryTime: (orden.dates && orden.dates.deliveryTime) || '',
      status: orden.status || 'Pendiente',
      paymentStatus: (orden.payment && orden.payment.status) || 'Pendiente',
      galletas,
      total: esCancelado ? 0 : total,
      abono: esCancelado ? 0 : abono,
      saldo: esCancelado ? 0 : saldo,
      esCancelado
    });
  }

  // Ordenar pedidos internos de cada mes cronológicamente por fecha/hora de entrega
  for (const bucket of mapaMeses.values()) {
    bucket.pedidos.sort((a, b) => {
      const fA = `${a.deliveryDate || '9999-99-99'} ${a.deliveryTime || '23:59'}`;
      const fB = `${b.deliveryDate || '9999-99-99'} ${b.deliveryTime || '23:59'}`;
      return fA.localeCompare(fB);
    });
  }

  // Ordenar meses del más reciente al más antiguo, dejando 'sin-fecha' siempre al final
  const mesesOrdenados = Array.from(mapaMeses.values()).sort((a, b) => {
    if (a.periodoKey === 'sin-fecha') return 1;
    if (b.periodoKey === 'sin-fecha') return -1;
    return b.periodoKey.localeCompare(a.periodoKey);
  });

  totalesGenerales.totalMeses = mesesOrdenados.length;

  return {
    currentPeriodKey,
    meses: mesesOrdenados,
    totalesGenerales
  };
}

// Exportación dual
const ProductionModule = {
  consolidarProduccion,
  calcularMetricasFinancieras,
  contarGalletasPedido,
  calcularHistorialMensual,
  generarCsvPedidos,
  validarEstructuraBackup,
  fusionarPedidos
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ProductionModule;
}

if (typeof window !== 'undefined') {
  window.Production = ProductionModule;
}
