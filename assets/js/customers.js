/**
 * assets/js/customers.js
 * Lógica pura para la Base de Datos de Clientes y CRUD de Momentos Cookie (Spec 016).
 * Sin dependencias del DOM ni de localStorage; exportable para navegador y Node.js.
 */

function normalizarTextoCliente(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Normaliza nombres de clientes para deduplicación insensible a mayúsculas, tildes o separadores.
 * Preserva clientes independientes aunque compartan un mismo número telefónico de referencia.
 */
function normalizarClaveCliente(nombre) {
  if (!nombre) return '';
  let n = normalizarTextoCliente(nombre)
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (n === 'alejanda olea') n = 'alejandra olea';
  if (n === 'andres trabajo' || n === 'andres  trabajo') n = 'andres trabajo';

  return n;
}

function hashSimple(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 6);
}

function generarIdCliente(nombre = '', extraSalt = '') {
  const key = normalizarClaveCliente(nombre) || 'cliente';
  const slug = key.replace(/\s+/g, '-').slice(0, 20);
  const hash = hashSimple(`${key}|${extraSalt}`);
  return `CLI-${slug}-${hash}`;
}

function normalizarCliente(raw = {}) {
  const nowIso = new Date().toISOString();
  const name = String(raw.name || '').trim();
  return {
    id: raw.id || generarIdCliente(name),
    name,
    phone: String(raw.phone || '').trim(),
    email: String(raw.email || '').trim(),
    address: String(raw.address || '').trim(),
    notes: String(raw.notes || '').trim(),
    createdAt: raw.createdAt || nowIso,
    updatedAt: raw.updatedAt || nowIso
  };
}

/**
 * Valida campos obligatorios y unicidad por nombre normalizado antes de crear o editar un cliente.
 */
function validarClienteInput({ name, phone } = {}, existentes = [], editingId = '') {
  const nombreLimpio = String(name || '').trim();
  const telefonoLimpio = String(phone || '').trim();

  if (!nombreLimpio) {
    return { valid: false, error: 'Por favor, ingresa el nombre completo del cliente.' };
  }
  if (!telefonoLimpio) {
    return { valid: false, error: 'Por favor, ingresa el teléfono o WhatsApp del cliente.' };
  }

  const claveNueva = normalizarClaveCliente(nombreLimpio);
  const lista = Array.isArray(existentes) ? existentes : [];
  const duplicado = lista.find(c => {
    if (!c) return false;
    if (editingId && c.id === editingId) return false;
    return normalizarClaveCliente(c.name) === claveNueva;
  });

  if (duplicado) {
    return {
      valid: false,
      error: `Ya existe un cliente registrado con el nombre "${duplicado.name}".`
    };
  }

  return { valid: true, error: null };
}

/**
 * Extrae y sincroniza clientes desde la lista de pedidos hacia el directorio existente.
 * - Deduplica únicamente por nombre normalizado (nunca colapsa clientes distintos por teléfono compartido).
 * - Respeta `excludedKeys` para no resucitar fichas eliminadas deliberadamente.
 * - No sobrescribe campos editados manualmente (notes, address, email, phone ya cargados).
 */
function sincronizarClientesDesdePedidos(clientesExistentes = [], pedidos = [], { excludedKeys = [] } = {}) {
  const excludedSet = new Set(
    (Array.isArray(excludedKeys) ? excludedKeys : []).map(k => normalizarClaveCliente(k)).filter(Boolean)
  );

  const porClave = new Map();
  const resultado = [];

  for (const raw of (Array.isArray(clientesExistentes) ? clientesExistentes : [])) {
    if (!raw || !raw.name) continue;
    const cli = normalizarCliente(raw);
    const key = normalizarClaveCliente(cli.name);
    if (!key || porClave.has(key)) continue;
    porClave.set(key, cli);
    resultado.push(cli);
  }

  for (const orden of (Array.isArray(pedidos) ? pedidos : [])) {
    if (!orden || !orden.customer || !orden.customer.name) continue;
    const nombre = String(orden.customer.name).trim();
    const key = normalizarClaveCliente(nombre);
    if (!key || excludedSet.has(key)) continue;

    const tel = String(orden.customer.phone || '').trim();
    const email = String(orden.customer.email || '').trim();
    const createdAt = (orden.dates && orden.dates.createdAt) || new Date().toISOString();

    if (porClave.has(key)) {
      const existente = porClave.get(key);
      if (!existente.phone && tel) existente.phone = tel;
      if (!existente.email && email) existente.email = email;
    } else {
      const nuevo = normalizarCliente({
        id: generarIdCliente(nombre),
        name: nombre,
        phone: tel,
        email,
        address: '',
        notes: '',
        createdAt,
        updatedAt: createdAt
      });
      porClave.set(key, nuevo);
      resultado.push(nuevo);
    }
  }

  return resultado;
}

/**
 * Registra o actualiza (solo campos vacíos) un cliente a partir de un pedido recién guardado.
 * Retorna { customers, customer, key }.
 */
function registrarOActualizarClienteDesdePedido(clientesExistentes = [], pedido) {
  const lista = (Array.isArray(clientesExistentes) ? clientesExistentes : []).map(normalizarCliente);
  if (!pedido || !pedido.customer || !pedido.customer.name) {
    return { customers: lista, customer: null, key: '' };
  }

  const nombre = String(pedido.customer.name).trim();
  const key = normalizarClaveCliente(nombre);
  if (!key) return { customers: lista, customer: null, key: '' };

  const tel = String(pedido.customer.phone || '').trim();
  const email = String(pedido.customer.email || '').trim();
  const nowIso = new Date().toISOString();

  const existente = lista.find(c => normalizarClaveCliente(c.name) === key);
  if (existente) {
    if (!existente.phone && tel) existente.phone = tel;
    if (!existente.email && email) existente.email = email;
    existente.updatedAt = nowIso;
    return { customers: lista, customer: existente, key };
  }

  const nuevo = normalizarCliente({
    id: generarIdCliente(nombre),
    name: nombre,
    phone: tel,
    email,
    address: '',
    notes: '',
    createdAt: (pedido.dates && pedido.dates.createdAt) || nowIso,
    updatedAt: nowIso
  });

  lista.push(nuevo);
  return { customers: lista, customer: nuevo, key };
}

/**
 * Calcula métricas en vivo para cada cliente a partir de sus pedidos no cancelados.
 * Retorna un mapa { [customerId]: { totalPedidos, totalComprado, saldoPendiente, ultimaEntrega } }.
 */
function calcularMetricasClientes(clientes = [], pedidos = []) {
  const metricasPorClave = new Map();

  for (const orden of (Array.isArray(pedidos) ? pedidos : [])) {
    if (!orden || orden.status === 'Cancelado') continue;
    const key = normalizarClaveCliente(orden.customer && orden.customer.name);
    if (!key) continue;

    if (!metricasPorClave.has(key)) {
      metricasPorClave.set(key, {
        totalPedidos: 0,
        totalComprado: 0,
        saldoPendiente: 0,
        ultimaEntrega: ''
      });
    }

    const m = metricasPorClave.get(key);
    m.totalPedidos += 1;

    const total = Math.max(0, Number(orden.payment && orden.payment.total) || 0);
    let abono = Math.max(0, Number(orden.payment && orden.payment.depositAmount) || 0);
    if (orden.payment && orden.payment.status === 'Pagado total') {
      abono = total;
    } else if (orden.payment && orden.payment.status === 'Pendiente') {
      abono = 0;
    } else if (abono > total) {
      abono = total;
    }

    m.totalComprado += total;
    m.saldoPendiente += Math.max(0, total - abono);

    const fecha = (orden.dates && orden.dates.deliveryDate) || '';
    if (fecha && (!m.ultimaEntrega || fecha > m.ultimaEntrega)) {
      m.ultimaEntrega = fecha;
    }
  }

  const resultado = {};
  for (const cli of (Array.isArray(clientes) ? clientes : [])) {
    if (!cli || !cli.id) continue;
    const key = normalizarClaveCliente(cli.name);
    resultado[cli.id] = metricasPorClave.get(key) || {
      totalPedidos: 0,
      totalComprado: 0,
      saldoPendiente: 0,
      ultimaEntrega: ''
    };
  }

  return resultado;
}

/**
 * Filtra y ordena alfabéticamente la lista de clientes por nombre, teléfono, correo, dirección o notas.
 */
function filtrarClientes(clientes = [], textoBusqueda = '') {
  const lista = Array.isArray(clientes) ? [...clientes] : [];
  const termino = normalizarTextoCliente(textoBusqueda);
  const digitosTermino = termino.replace(/\D/g, '');

  const filtrados = !termino
    ? lista
    : lista.filter(cli => {
        if (!cli) return false;
        const nombreNorm = normalizarTextoCliente(cli.name);
        const correoNorm = normalizarTextoCliente(cli.email);
        const dirNorm = normalizarTextoCliente(cli.address);
        const notasNorm = normalizarTextoCliente(cli.notes);
        const tel = String(cli.phone || '');
        const telDigitos = tel.replace(/\D/g, '');

        return nombreNorm.includes(termino) ||
               correoNorm.includes(termino) ||
               dirNorm.includes(termino) ||
               notasNorm.includes(termino) ||
               normalizarTextoCliente(tel).includes(termino) ||
               Boolean(digitosTermino && telDigitos.includes(digitosTermino));
      });

  filtrados.sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base' })
  );

  return filtrados;
}

function construirEnlaceWhatsAppCliente(telefono, nombre) {
  const digitos = String(telefono || '').replace(/\D/g, '');
  const mensaje = `¡Hola ${nombre || ''}! Te saludamos desde Momentos Cookie 🍪.`;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`;
}

const CustomersModule = {
  normalizarTextoCliente,
  normalizarClaveCliente,
  generarIdCliente,
  normalizarCliente,
  validarClienteInput,
  sincronizarClientesDesdePedidos,
  registrarOActualizarClienteDesdePedido,
  calcularMetricasClientes,
  filtrarClientes,
  construirEnlaceWhatsAppCliente
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CustomersModule;
}

if (typeof window !== 'undefined') {
  window.Customers = CustomersModule;
}
