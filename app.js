/* =========================================================
   PADELANFO v2 · app.js (vanilla, sin módulos ni build)
   ========================================================= */

/* ---------- 1. CONFIGURACIÓN Y ESTADO EDITABLES ---------- */
const CLUB_CONFIG = {
  nombre: 'PADELANFO',
  horaIni: 9, horaFin: 23,
  duraciones: [60, 90],
  extras: { paleta: 3000, pelotas: 6000 },
  canchas: [
    { id: 1, nombre: 'Cancha 1', techada: true,  precio: 28000 },
    { id: 2, nombre: 'Cancha 2', techada: true,  precio: 28000 },
    { id: 3, nombre: 'Cancha 3', techada: true,  precio: 28000 },
    { id: 4, nombre: 'Cancha 4', techada: true,  precio: 28000 },
    { id: 5, nombre: 'Cancha 5', techada: false, precio: 22000 },
    { id: 6, nombre: 'Cancha 6', techada: false, precio: 22000 }
  ],
  mesas: 8,
  // [categoría, nombre, descripción, precio]
  barra: [
    ['Cervezas','Pinta tirada IPA','Pinta de 500 ml bien fría',5200],
    ['Cervezas','Pinta tirada Rubia','Golden clásica, 500 ml',4800],
    ['Cervezas','Lata Stout','Lata de 473 ml, cuerpo cremoso',4500],
    ['Cervezas','Cerveza sin alcohol','Botella de 330 ml',3800],
    ['Hidratación','Agua mineral','Botella de 500 ml',1800],
    ['Hidratación','Isotónica','Naranja o limón, 500 ml',2900],
    ['Hidratación','Gaseosa','Línea cola, 500 ml',2600],
    ['Hidratación','Agua saborizada','Pomelo, 500 ml',2300],
    ['Cafetería','Espresso','Doble, intenso',2400],
    ['Cafetería','Flat white','Con leche texturizada',3600],
    ['Cafetería','Licuado de banana','Con leche o agua',4200],
    ['Cafetería','Medialunas x3','De manteca, recién horneadas',3900],
    ['Cafetería','Tostado de jamón y queso','Pan de miga, en plancha',5200],
    ['Comida','Pizza muzzarella','8 porciones, al molde',11500],
    ['Comida','Papas con cheddar','Para compartir, con panceta',8900],
    ['Comida','Hamburguesa doble','Doble carne, cheddar y papas',10900]
  ]
};
const CLUB_STATE = {
  minsLeft: { 1: 38, 2: 7, 3: null, 4: 62, 5: null, 6: 24 }, // null = libre
  reservas: [], carrito: {}, catActiva: 'Cervezas', pedidoActivo: false
};

/* ---------- 2. API SIMULADA (reemplazar por fetch() a tu VPS) ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const mockApi = {
  // GET /availability
  async getAvailability(fecha, hora, dur) {
    await wait(200);
    const ini = toMin(hora), fin = ini + dur;
    return CLUB_CONFIG.canchas.map(c => {
      const choca = CLUB_STATE.reservas.some(r => r.canchaId === c.id && r.fecha === fecha && ini < toMin(r.hora) + r.dur && fin > toMin(r.hora));
      const seed = [...(fecha + hora + c.id)].reduce((a, ch) => a + ch.charCodeAt(0) * 7, 0);
      let vivo = false;
      if (fecha === dayKey(new Date())) { const m = CLUB_STATE.minsLeft[c.id], n = nowMin(); vivo = m != null && ini < n + m && fin > n; }
      return { id: c.id, libre: !(choca || seed % 5 === 0 || vivo) };
    });
  },
  // POST /payments/mercadopago  (acá iría la preferencia real de Mercado Pago)
  async processMercadoPagoPayment({ monto, concepto }) {
    await wait(1500);
    return { status: 'approved', monto, concepto, paymentId: 'MP-' + Date.now() };
  },
  // POST /bookings
  async createBooking(d) {
    await wait(150);
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const codigo = 'PA-' + [0, 0, 0].map(() => A[Math.floor(Math.random() * A.length)]).join('');
    const r = { ...d, codigo };
    CLUB_STATE.reservas.push(r);
    if (d.fecha === dayKey(new Date())) { // si el turno incluye este momento, la cancha pasa a ocupada
      const ini = toMin(d.hora), n = nowMin();
      if (ini <= n && n < ini + d.dur) CLUB_STATE.minsLeft[d.canchaId] = ini + d.dur - n;
    }
    return r;
  },
  // POST /bar-orders
  async createBarOrder(p) { await wait(400); return { id: 'B-' + Math.floor(100 + Math.random() * 900), ...p }; }
};

/* ---------- 3. UTILIDADES ---------- */
const $ = s => document.querySelector(s);
const fmt = n => '$' + Math.round(n).toLocaleString('es-AR');
const toMin = h => +h.slice(0, 2) * 60 + +h.slice(3);
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dayKey = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const cancha = id => CLUB_CONFIG.canchas.find(c => c.id === id);
const ico = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2300); };

// Bottom sheet: bloquea el scroll del body mientras está abierto y se cierra con Escape o tocando el fondo
let sheetBusy = false; // true mientras corre un pago o un envío: el sheet no se puede descartar
const openSheet = h => { $('#box').innerHTML = h; $('#box').scrollTop = 0; $('#ov').classList.add('open'); document.documentElement.classList.add('lock'); };
const closeSheet = () => { $('#ov').classList.remove('open'); document.documentElement.classList.remove('lock'); };
const dismissSheet = () => { if (!sheetBusy) closeSheet(); };
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov') dismissSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#ov').classList.contains('open')) dismissSheet(); });

/* ---------- 4. NAVEGACIÓN (PILL FLOTANTE) ---------- */
function go(v) {
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  document.querySelectorAll('.dock button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  syncCart(); // muestra u oculta el FAB y ajusta el espacio inferior según la vista
  window.scrollTo({ top: 0 });
}
$('.dock').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };

/* ---------- 5. MAPA EN VIVO ---------- */
const estado = m => m == null ? 'libre' : m < 10 ? 'liberar' : 'ocupada';
const COL = { libre: '#D4FF00', liberar: '#F59E0B', ocupada: '#F43F5E' };
// Posición de cada cancha sobre la imagen, en % [izq, arriba, ancho, alto]
const RECT = { 1: [6.2, 8.6, 20.6, 41.4], 2: [29.6, 8.6, 20.3, 41.4], 3: [52.8, 8.6, 20.4, 41.4],
               4: [6.2, 54.5, 20.6, 39], 5: [29.9, 56.2, 19.4, 36.3], 6: [53.4, 56.2, 19.2, 36.3] };
function renderMap() {
  let s = '';
  CLUB_CONFIG.canchas.forEach(c => {
    const [l, t, w, h] = RECT[c.id], m = CLUB_STATE.minsLeft[c.id], col = COL[estado(m)];
    const txt = m == null ? 'Libre ahora' : m < 10 ? `${m} min · Por liberarse` : `${m} min`; // etiqueta completa
    const corto = m == null ? 'Libre' : `${m} min`;                                            // etiqueta corta (plano angosto)
    const pct = m == null ? 0 : Math.min(1, m / 90) * 100;
    s += `<button class="ct" data-c="${c.id}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%" aria-label="${c.nombre}: ${txt}"><span class="chip"><b>${c.nombre}</b><span class="st"><i class="dot ${m == null ? 'pulse' : ''}" style="background:${col}"></i><span style="color:${col}"><span class="lg">${txt}</span><span class="sh">${corto}</span></span></span><span class="pb"><i style="width:${pct}%;background:${col}"></i></span></span></button>`;
  });
  s += `<button class="ct bar" id="zb" style="left:76.7%;top:9%;width:18%;height:84%" aria-label="La Barra, pedir"><span class="chip"><b>La Barra<span class="ac"><span class="sep"> · </span>Pedir</span></b></span></button>`;
  $('#map').innerHTML = s;
}
$('#map').addEventListener('click', e => {
  if (e.target.closest('#zb')) return go('barra');
  const g = e.target.closest('[data-c]'); if (g) showCourt(+g.dataset.c);
});
function showCourt(id) {
  const c = cancha(id), m = CLUB_STATE.minsLeft[id], e = estado(m);
  const lbl = m == null ? 'Libre ahora' : m < 10 ? `Faltan ${m} min · Por liberarse` : `Ocupada · faltan ${m} min`;
  openSheet(`<h2>${c.nombre}</h2><span class="tag ${e}">${lbl}</span>
    <div class="row2" style="margin-top:12px"><span>Tipo</span><b>${c.techada ? 'Techada' : 'Descubierta'}</b></div>
    <div class="row2"><span>Paredes</span><b>Blindex panorámico</b></div>
    <div class="row2"><span>Iluminación</span><b>LED</b></div>
    <div class="row2"><span>Precio base</span><b>${fmt(c.precio)} / hora</b></div>
    <button class="btn" id="goRes" style="margin-top:16px">Reservar esta cancha</button>
    <button class="btn alt" id="cl">Cerrar</button>`);
  $('#cl').onclick = closeSheet;
  $('#goRes').onclick = () => { closeSheet(); B.pref = id; go('turnos'); toast(`Elegí día y horario para ${c.nombre}`); };
}
// El reloj avanza de a 1 minuto cada 60 s reales (nunca segundos)
function tickMin(n) {
  Object.keys(CLUB_STATE.minsLeft).forEach(k => { const m = CLUB_STATE.minsLeft[k]; if (m != null) CLUB_STATE.minsLeft[k] = m - n <= 0 ? null : m - n; });
  renderMap(); renderTimes(); refreshCourts(); // renderTimes: con el paso del reloj se deshabilitan los turnos que ya empezaron
}
setInterval(() => tickMin(1), 60000);
$('#sim').onclick = () => { tickMin(5); toast('Pasaron 5 minutos'); };

/* ---------- 6. TURNOS ---------- */
const B = { dia: 0, dur: 60, hora: null, cancha: null, pref: null, pal: 0, pel: false };
const fechaSel = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() + B.dia); };
function renderDays() {
  $('#days').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(fechaSel().getTime()); d.setTime(new Date().setHours(12) + i * 864e5);
    const l = i === 0 ? 'HOY' : i === 1 ? 'MAÑANA' : DIAS[d.getDay()].toUpperCase();
    return `<button class="day ${B.dia === i ? 'on' : ''}" data-i="${i}"><small>${l}</small><b>${DIAS[d.getDay()]} ${d.getDate()}</b></button>`;
  }).join('');
}
const renderDurs = () => $('#durs').innerHTML = CLUB_CONFIG.duraciones.map(d => `<button class="${B.dur === d ? 'on' : ''}" data-d="${d}">${d} min</button>`).join('');
// Un turno es pasado cuando su HORA DE INICIO ya pasó (no su hora de fin)
const esPasado = min => B.dia === 0 && min <= nowMin();
function renderTimes() {
  // Si el horario elegido dejó de ser válido (cambió el día, la duración o avanzó el reloj), se limpia junto con la cancha
  if (B.hora && esPasado(toMin(B.hora))) { B.hora = null; B.cancha = null; }
  let h = '';
  for (let x = CLUB_CONFIG.horaIni; x <= CLUB_CONFIG.horaFin; x++) {
    const t = String(x).padStart(2, '0') + ':00', pasado = esPasado(x * 60);
    h += `<button class="time ${B.hora === t ? 'on' : ''}" data-t="${t}" ${pasado ? 'disabled' : ''}>${t}</button>`;
  }
  $('#times').innerHTML = h;
}
let reqId = 0; // id incremental: descarta respuestas viejas de getAvailability()
async function refreshCourts() {
  const id = ++reqId;
  if (!B.hora) { $('#courts').innerHTML = '<p class="sub">Elegí un horario para ver las canchas.</p>'; return upd(); }
  const disp = await mockApi.getAvailability(dayKey(fechaSel()), B.hora, B.dur);
  if (id !== reqId) return; // llegó otra consulta más nueva mientras esperábamos
  if (B.cancha && !disp.find(d => d.id === B.cancha && d.libre)) B.cancha = null;
  if (B.pref && disp.find(d => d.id === B.pref && d.libre)) B.cancha = B.pref;
  B.pref = null;
  $('#courts').innerHTML = CLUB_CONFIG.canchas.map(c => {
    const ok = disp.find(d => d.id === c.id).libre;
    return `<button class="cc ${ok ? 'ok' : 'busy'} ${B.cancha === c.id ? 'on' : ''}" data-id="${c.id}" ${ok ? '' : 'disabled'}><b>${c.nombre}</b><small>${c.techada ? 'Techada' : 'Descubierta'}</small><small>${ok ? fmt(c.precio * B.dur / 60) : 'Ocupada'}</small></button>`;
  }).join('');
  upd();
}
function total() {
  const c = cancha(B.cancha); if (!c) return 0;
  return c.precio * B.dur / 60 + B.pal * CLUB_CONFIG.extras.paleta + (B.pel ? CLUB_CONFIG.extras.pelotas : 0);
}
function upd() {
  const t = total();
  $('#total').textContent = fmt(t); $('#each').textContent = fmt(Math.ceil(t / 4)); $('#palN').textContent = B.pal;
  // Qué falta para poder pagar
  const falta = [];
  if (!B.hora) falta.push('horario');
  if (!B.cancha) falta.push('cancha');
  if ($('#nombre').value.trim().length <= 2) falta.push('nombre');
  $('#pay').disabled = falta.length > 0;
  const ayuda = falta.length ? 'Falta completar: ' + (falta.length > 1 ? falta.slice(0, -1).join(', ') + ' y ' + falta[falta.length - 1] : falta[0]) + '.' : '';
  if ($('#payHint').textContent !== ayuda) $('#payHint').textContent = ayuda;
}
$('#days').onclick = e => { const b = e.target.closest('.day'); if (!b) return; B.dia = +b.dataset.i; B.hora = null; B.cancha = null; renderDays(); renderTimes(); refreshCourts(); };
$('#durs').onclick = e => { const b = e.target.closest('button'); if (!b) return; B.dur = +b.dataset.d; renderDurs(); renderTimes(); refreshCourts(); }; // renderTimes limpia hora y cancha si quedaron inválidas
$('#times').onclick = e => { const b = e.target.closest('.time'); if (!b) return; B.hora = b.dataset.t; renderTimes(); refreshCourts(); };
$('#courts').onclick = e => { const b = e.target.closest('.cc.ok'); if (!b) return; B.cancha = +b.dataset.id; refreshCourts(); };
$('#nombre').oninput = upd;
$('#pMas').onclick = () => { B.pal = Math.min(4, B.pal + 1); upd(); };
$('#pMenos').onclick = () => { B.pal = Math.max(0, B.pal - 1); upd(); };
$('#pel').onclick = e => { B.pel = !B.pel; e.currentTarget.setAttribute('aria-checked', B.pel); upd(); };
// Vuelve el formulario de reserva a cero después de pagar (el nombre se conserva)
function resetReserva() {
  B.hora = null; B.cancha = null; B.pref = null; B.pal = 0; B.pel = false;
  $('#pel').setAttribute('aria-checked', 'false');
  renderTimes(); refreshCourts(); // refreshCourts también actualiza totales, contador de paletas y ayuda del botón
}

/* ---------- 7. FLUJO MERCADO PAGO ---------- */
const mpHead = '<div class="mph"><svg viewBox="0 0 40 24"><use href="#mp"/></svg>Mercado Pago</div>';
$('#pay').onclick = () => {
  if ($('#pay').disabled) return;
  const c = cancha(B.cancha), t = total(), concepto = `${CLUB_CONFIG.nombre} · ${c.nombre} · ${B.hora} hs`;
  openSheet(`${mpHead}<small class="sub">Vas a pagar</small><div class="big">${fmt(t)}</div>
    <div class="row2"><span>Concepto</span><b style="text-align:right">${concepto}</b></div>
    <div class="mp-flow">
      <label class="opt"><input type="radio" name="m" checked>${ico('card')}<span>Tarjeta Visa terminada en 4242</span></label>
      <label class="opt"><input type="radio" name="m">${ico('wallet')}<span>Dinero en cuenta</span></label>
    </div>
    <button class="btn mp" id="conf" style="margin-top:16px">Confirmar pago</button>
    <button class="btn alt" id="cl">Cancelar</button>`);
  $('#cl').onclick = closeSheet;
  $('#conf').onclick = async () => {
    sheetBusy = true; // mientras se procesa el pago no se puede cerrar el sheet
    try {
      $('#box').innerHTML = `${mpHead}<div class="proc"><div class="spin"></div><p>Procesando pago con Mercado Pago...</p></div>`;
      const pago = await mockApi.processMercadoPagoPayment({ monto: t, concepto });
      $('#box').innerHTML = `${mpHead}<div class="proc"><div class="okc"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></div><p>Pago aprobado</p></div>`;
      const f = fechaSel();
      const r = await mockApi.createBooking({ canchaId: c.id, fecha: dayKey(f), hora: B.hora, dur: B.dur, nombre: $('#nombre').value.trim(), total: t, porJugador: Math.ceil(t / 4), diaTxt: `${DIAS[f.getDay()]} ${f.getDate()}`, pagoId: pago.paymentId });
      await wait(900);
      showTicket(r); renderMap();
      resetReserva();
    } catch (err) {
      closeSheet(); toast('No se pudo completar el pago. Probá de nuevo');
    } finally { sheetBusy = false; }
  };
};
function showTicket(r) {
  const c = cancha(r.canchaId);
  const msg = `Turno confirmado en ${CLUB_CONFIG.nombre}\n${c.nombre} - ${r.diaTxt} - ${r.hora} hs (${r.dur} min)\nCódigo de reserva: #${r.codigo}\nCada jugador pone ${fmt(r.porJugador)} (total ${fmt(r.total)})`;
  $('#box').innerHTML = `<div class="ok-h"><div class="okc"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></div><div><b>¡Listo! Tu reserva ya les aparece a ${CLUB_CONFIG.nombre}</b><small>Pago acreditado vía Mercado Pago · Comprobante #${r.codigo}</small></div></div>
    <div class="row2"><span>Cancha</span><b>${c.nombre}</b></div>
    <div class="row2"><span>Jugador</span><b>${r.nombre}</b></div>
    <div class="row2"><span>Día y hora</span><b>${r.diaTxt} · ${r.hora} hs</b></div>
    <div class="row2"><span>Duración</span><b>${r.dur} min</b></div>
    <div class="row2"><span>Total</span><b>${fmt(r.total)}</b></div>
    <div class="row2"><span>Cada jugador</span><b style="color:var(--lima)">${fmt(r.porJugador)}</b></div>
    <div class="code">#${r.codigo}</div>
    <button class="btn" id="wa">${ico('send')}Compartir al grupo de WhatsApp</button>
    <button class="btn alt" id="cp">${ico('copy')}Copiar detalles de la reserva</button>
    <button class="btn alt" id="cl">Cerrar</button>
    <p class="foot">Presentá el código #${r.codigo} en recepción al llegar para coordinar.</p>`;
  $('#wa').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
  $('#cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(msg) : Promise.reject()).then(() => toast('Detalles copiados'), () => toast('No se pudo copiar')); };
  $('#cl').onclick = closeSheet;
}

/* ---------- 8. LA BARRA ---------- */
function renderTabs() {
  $('#tabs').innerHTML = [...new Set(CLUB_CONFIG.barra.map(i => i[0]))].map(c => `<button class="${c === CLUB_STATE.catActiva ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
}
function renderMenu() {
  $('#menu').innerHTML = CLUB_CONFIG.barra.map((it, i) => it[0] !== CLUB_STATE.catActiva ? '' : `
    <article class="card item"><h4>${it[1]}</h4><p>${it[2]}</p><div class="row"><span class="pr">${fmt(it[3])}</span>
    <span class="q"><button data-i="${i}" data-d="-1" aria-label="Quitar">-</button><b>${CLUB_STATE.carrito[i] || 0}</b><button data-i="${i}" data-d="1" aria-label="Agregar">+</button></span></div></article>`).join('');
}
const cartCount = () => Object.values(CLUB_STATE.carrito).reduce((a, n) => a + n, 0);
const cartTotal = () => Object.keys(CLUB_STATE.carrito).reduce((a, k) => a + CLUB_CONFIG.barra[k][3] * CLUB_STATE.carrito[k], 0);
function syncCart() {
  const n = cartCount(), verFab = n > 0 && $('#v-barra').classList.contains('on');
  $('#cartN').textContent = n;
  $('#fabT').textContent = `Ver pedido · ${fmt(cartTotal())}`;
  $('#fab').hidden = !verFab;
  document.body.classList.toggle('cart-on', verFab); // reserva espacio inferior para que el FAB no tape las cards
  $('#badge').hidden = !(n || CLUB_STATE.pedidoActivo);
  $('#badge').textContent = n || 1;
}
// Suma o resta unidades de un ítem (lo usan el menú y el carrito) y refresca menú, FAB y badge
function setQty(i, d) {
  const n = Math.max(0, (CLUB_STATE.carrito[i] || 0) + d);
  if (n) CLUB_STATE.carrito[i] = n; else delete CLUB_STATE.carrito[i];
  renderMenu(); syncCart();
}
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; CLUB_STATE.catActiva = b.dataset.c; renderTabs(); renderMenu(); };
$('#menu').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.dataset.i, d = +b.dataset.d;
  setQty(i, d);
  if (d > 0) toast(`${CLUB_CONFIG.barra[i][1]} agregado`);
};
$('#fab').onclick = openCart;
function openCart() {
  if (!cartCount()) return;
  const fila = k => {
    const it = CLUB_CONFIG.barra[k], n = CLUB_STATE.carrito[k];
    return `<div class="crow ed"><span class="cn">${it[1]}</span><span class="q"><button data-i="${k}" data-d="-1" aria-label="Quitar uno de ${it[1]}">-</button><b>${n}</b><button data-i="${k}" data-d="1" aria-label="Agregar uno de ${it[1]}">+</button></span><b class="cp">${fmt(it[3] * n)}</b></div>`;
  };
  openSheet(`<h2>Tu pedido</h2><div id="cartList"></div>
    <h3>Entrega</h3>
    <label class="opt"><input type="radio" name="dest" value="barra" checked><span>Retirar en barra</span></label>
    <label class="opt"><input type="radio" name="dest" value="cancha"><span class="dl">Llevar a</span><select id="sC" class="field">${CLUB_CONFIG.canchas.map(c => `<option>${c.nombre}</option>`).join('')}</select></label>
    <label class="opt"><input type="radio" name="dest" value="deck"><span class="dl">Mesa del Deck</span><select id="sM" class="field">${Array.from({ length: CLUB_CONFIG.mesas }, (_, i) => `<option>Mesa ${i + 1}</option>`).join('')}</select></label>
    <input id="on" class="field" placeholder="Tu nombre (opcional)" style="margin-top:10px">
    <div class="row2"><span>Total</span><b id="cartTot"></b></div>
    <button class="btn" id="ord" style="margin-top:14px">Confirmar pedido</button><button class="btn alt" id="cl">Seguir pidiendo</button>`);
  let enviando = false;
  // Lista editable: re-renderiza filas y total sin tocar el resto del formulario (entrega, nombre)
  const paint = () => {
    $('#cartList').innerHTML = Object.keys(CLUB_STATE.carrito).map(fila).join('');
    $('#cartTot').textContent = fmt(cartTotal());
  };
  $('#cartList').onclick = e => {
    const b = e.target.closest('button'); if (!b || enviando) return;
    setQty(+b.dataset.i, +b.dataset.d); // actualiza también el menú, el FAB y el badge en vivo
    if (!cartCount()) { closeSheet(); toast('Pedido vacío'); return; }
    paint();
  };
  // Al tocar o cambiar un <select> se marca su opción de entrega
  ['sC', 'sM'].forEach(id => {
    const sel = $('#' + id), radio = sel.closest('.opt').querySelector('input[type=radio]');
    ['pointerdown', 'focus', 'change'].forEach(ev => sel.addEventListener(ev, () => { radio.checked = true; }));
  });
  paint();
  $('#cl').onclick = closeSheet;
  $('#ord').onclick = async () => {
    if (enviando) return;
    enviando = true; sheetBusy = true;
    const btn = $('#ord'); btn.disabled = true; btn.classList.add('busy'); btn.innerHTML = '<span class="spin"></span>Enviando pedido...';
    $('#cl').disabled = true;
    try {
      const ks = Object.keys(CLUB_STATE.carrito);
      const dest = document.querySelector('input[name=dest]:checked').value;
      const lugar = dest === 'cancha' ? $('#sC').value : dest === 'deck' ? $('#sM').value + ' del Deck' : 'la barra';
      const items = ks.map(k => `${CLUB_STATE.carrito[k]} × ${CLUB_CONFIG.barra[k][1]}`);
      const p = await mockApi.createBarOrder({ items, lugar, dest, nombre: $('#on').value.trim() });
      CLUB_STATE.carrito = {}; CLUB_STATE.pedidoActivo = true;
      sheetBusy = false; closeSheet(); renderMenu(); syncCart(); trackOrder(p);
      window.scrollTo({ top: 0, behavior: 'smooth' }); // el seguimiento está arriba de las tabs
      toast('Pedido enviado a la barra');
    } catch (err) {
      btn.disabled = false; btn.classList.remove('busy'); btn.textContent = 'Confirmar pedido'; $('#cl').disabled = false;
      toast('No se pudo enviar el pedido. Probá de nuevo');
    } finally { enviando = false; sheetBusy = false; }
  };
}
let trackT;
// Cerrar el seguimiento (solo aparece el botón cuando el pedido llegó al estado final)
$('#track').addEventListener('click', e => { if (e.target.closest('.trk-x')) $('#track').hidden = true; });
function trackOrder(p) {
  const L = ['Pedido recibido', 'Preparando', p.dest === 'barra' ? 'Listo para retirar' : 'En camino'];
  let paso = 0; const box = $('#track'); box.hidden = false;
  const draw = () => box.innerHTML = `<div class="trk-h"><b>Pedido #${p.id}${p.nombre ? ' · ' + p.nombre : ''}</b>${paso === 2 ? `<button class="trk-x" aria-label="Ocultar seguimiento">${ico('x')}</button>` : ''}</div><p class="sub" style="margin:4px 0 0">${p.items.join(' · ')} para ${p.lugar}</p>
    <div class="bar"><i style="width:${(paso + 1) * 33.4}%"></i></div><div class="steps">${L.map((l, i) => `<span class="${i <= paso ? 'on' : ''}">${l}</span>`).join('')}</div>`;
  draw(); clearInterval(trackT);
  trackT = setInterval(() => { if (paso < 2) { paso++; draw(); toast(L[paso]); } else { clearInterval(trackT); CLUB_STATE.pedidoActivo = false; syncCart(); } }, 5000);
}

/* ---------- 8b. CLIMA REAL · Open-Meteo (gratis, sin API key, 100% frontend) ---------- */
const CIUDAD = 'General Roca';
const WX_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-39.0333&longitude=-67.5833'
  + '&current=temperature_2m,weather_code,wind_speed_10m,is_day'
  + '&hourly=temperature_2m,precipitation_probability,weather_code,is_day'
  + '&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=2&wind_speed_unit=kmh';

// Código WMO -> texto, ícono y tipo de cielo (day / night / cloudy / rain)
function wmo(code, dia) {
  const d = !!dia;
  if (code === 0) return { t: 'Despejado', i: d ? 'wsun' : 'wmoon', k: d ? 'day' : 'night' };
  if (code <= 2) return { t: 'Algo nublado', i: d ? 'wcloud' : 'wcloudn', k: d ? 'day' : 'night' };
  if (code === 3) return { t: 'Nublado', i: 'wovercast', k: 'cloudy' };
  if (code === 45 || code === 48) return { t: 'Neblina', i: 'wovercast', k: 'cloudy' };
  if (code >= 51 && code <= 57) return { t: 'Llovizna', i: 'wrain', k: 'rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { t: 'Nieve', i: 'wovercast', k: 'cloudy' };
  if (code >= 95) return { t: 'Tormenta', i: 'wrain', k: 'rain' };
  return { t: 'Lluvia', i: 'wrain', k: 'rain' };
}
// GET a Open-Meteo: arma el clima actual y las próximas 8 horas desde la hora real
mockApi.getWeather = async () => {
  const r = await fetch(WX_URL);
  if (!r.ok) throw new Error('clima');
  const d = await r.json(), c = d.current, H = d.hourly;
  let i0 = H.time.indexOf(c.time.slice(0, 13) + ':00'); if (i0 < 0) i0 = 0;
  const horas = H.time.slice(i0, i0 + 8).map((t, k) => {
    const j = i0 + k, w = wmo(H.weather_code[j], H.is_day[j]);
    return { hora: k === 0 ? 'Ahora' : t.slice(11, 13) + ' h', temp: Math.round(H.temperature_2m[j]), lluvia: H.precipitation_probability[j] ?? 0, icono: w.i };
  });
  const w = wmo(c.weather_code, c.is_day);
  return { temp: Math.round(c.temperature_2m), estado: w.t, icono: w.i, cielo: w.k, llueve: w.k === 'rain',
           viento: Math.round(c.wind_speed_10m), lluvia: horas[0] ? horas[0].lluvia : 0, horas };
};
// Recomendación dinámica para las canchas descubiertas (5 y 6)
function recomendar(w) {
  const pMax = Math.max(...w.horas.map(h => h.lluvia)), tMin = Math.min(...w.horas.map(h => h.temp));
  if (w.llueve || pMax >= 45)
    return `${w.llueve ? 'Está lloviendo' : 'Hay ' + pMax + '% de probabilidad de lluvia'}: conviene reservar las canchas techadas (1 a 4) y dejar las 5 y 6 para otro momento.`;
  if (w.viento >= 35)
    return `Viento fuerte de ${w.viento} km/h, muy típico de la zona: en las canchas 5 y 6 la pelota se va a mover mucho. Te sugerimos las techadas (1 a 4).`;
  if (w.viento >= 22)
    return `Viento moderado de ${w.viento} km/h: se puede jugar al aire libre en las canchas 5 y 6, pero con precaución en los globos.`;
  return `Condiciones ideales para las canchas 5 y 6: viento calmo (${w.viento} km/h) y sin lluvia.` + (tMin <= 15 ? ` Más tarde baja hasta ${tMin}°: llevá abrigo.` : '');
}
const wi = n => `<svg class="wi"><use href="#${n}"/></svg>`;
function renderWx(w) {
  CLUB_STATE.clima = w;
  $('#wxT').textContent = w.temp + '°'; $('#wxS').textContent = w.estado;
  $('#wxD').textContent = `Viento ${w.viento} km/h · ${w.lluvia}% lluvia · ${CLUB_CONFIG.canchas.length} canchas`;
  const ic = $('#wxI'); ic.classList.remove('off'); ic.querySelector('use').setAttribute('href', '#' + w.icono);
  const el = $('#wx'); el.className = 'wx sky-' + w.cielo; // cielo dinámico: day / night / cloudy / rain
}
async function cargarClima() {
  try { renderWx(await mockApi.getWeather()); }
  catch (e) { if (!CLUB_STATE.clima) $('#wxS').textContent = 'Clima no disponible'; } // silencioso: conserva el último dato
}
$('#wx').onclick = () => {
  const w = CLUB_STATE.clima; if (!w) return;
  openSheet(`<div class="wxh sky-${w.cielo}">${wi(w.icono)}<div><div class="wt">${w.temp}°</div><b>${w.estado}</b><small>${CIUDAD} · Viento ${w.viento} km/h</small></div></div>
    <h3>Pronóstico por hora</h3>
    <div class="hours">${w.horas.map(h => `<div class="hr"><small>${h.hora}</small>${wi(h.icono)}<b>${h.temp}°</b><small>${h.lluvia}%</small></div>`).join('')}</div>
    <div class="reco"><b>Para las canchas al aire libre (5 y 6)</b><p>${recomendar(w)}</p></div>
    <button class="btn alt" id="cl">Cerrar</button>`);
  $('#cl').onclick = closeSheet;
};

/* ---------- 9. INICIO ---------- */
renderMap(); renderDays(); renderDurs(); renderTimes(); renderTabs(); renderMenu(); syncCart(); upd(); cargarClima(); setInterval(cargarClima, 15 * 60 * 1000); // actualiza cada 15 min

/* ---------- 10. SIN ZOOM EN MÓVILES ---------- */
// iOS Safari ignora user-scalable=no: se bloquean además los gestos de pellizco
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
