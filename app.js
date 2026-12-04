'use strict';

// Catálogo ficticio editable. No necesita servidor ni base de datos.
const seed = [
  {code:'COS001',name:'Sérum facial luminoso',cat:'Cuidado facial',price:125,stock:12,min:5,target:20,supplier:'Belleza Natural'},
  {code:'COS002',name:'Crema facial hidratante',cat:'Cuidado facial',price:95,stock:3,min:5,target:18,supplier:'Belleza Natural'},
  {code:'COS003',name:'Labial rosa suave',cat:'Maquillaje',price:55,stock:15,min:5,target:20,supplier:'Color y Estilo'},
  {code:'COS004',name:'Base de maquillaje tono medio',cat:'Maquillaje',price:110,stock:8,min:4,target:15,supplier:'Color y Estilo'},
  {code:'COS005',name:'Máscara de pestañas negra',cat:'Maquillaje',price:75,stock:0,min:4,target:15,supplier:'Color y Estilo'},
  {code:'COS006',name:'Crema corporal suave',cat:'Cuidado corporal',price:85,stock:10,min:5,target:20,supplier:'Cuidado Esencial'},
  {code:'COS007',name:'Limpiador facial suave',cat:'Cuidado facial',price:90,stock:4,min:5,target:18,supplier:'Belleza Natural'},
  {code:'COS008',name:'Rubor tono durazno',cat:'Maquillaje',price:65,stock:9,min:4,target:15,supplier:'Color y Estilo'}
];
const key = 'aura-local-demo-v1';
const $ = id => document.getElementById(id);
const money = n => 'Q ' + n.toFixed(2);
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validPhone = value => /^[1-9][0-9]{7,14}$/.test(value);
let persistenceAvailable = true;
let recoveredData = false;
let toastTimer;

function fresh() {
  return {products:seed.map(p => ({...p})), history:[], phone:''};
}

// Solo se recuperan campos válidos. Los nombres y precios provienen del catálogo.
function read() {
  let raw;
  try { raw = localStorage.getItem(key); }
  catch { persistenceAvailable = false; return fresh(); }
  if (!raw) return fresh();
  try {
    const value = JSON.parse(raw);
    if (!value || !Array.isArray(value.products) || value.products.length !== seed.length ||
        !Array.isArray(value.history) || value.history.length > 10000 ||
        typeof value.phone !== 'string' || (value.phone !== '' && !validPhone(value.phone))) throw Error();
    const products = seed.map(original => {
      const matches = value.products.filter(p => p && p.code === original.code);
      if (matches.length !== 1 || !Number.isInteger(matches[0].stock) || matches[0].stock < 0 || matches[0].stock > 99999) throw Error();
      return {...original, stock:matches[0].stock};
    });
    const history = value.history.map(row => {
      if (!row || !['Venta','Entrada'].includes(row.type)) throw Error();
      const product = seed.find(p => p.code === row.code);
      if (!product || !Number.isInteger(row.qty) || row.qty < 1 || row.qty > 9999 ||
          typeof row.date !== 'string' || !Number.isFinite(Date.parse(row.date))) throw Error();
      return {type:row.type, code:product.code, name:product.name, qty:row.qty,
        total:row.type === 'Venta' ? row.qty * product.price : 0, date:new Date(row.date).toISOString()};
    });
    return {products, history, phone:value.phone};
  } catch {
    recoveredData = true;
    return fresh();
  }
}

let state = read();

function save() {
  if (persistenceAvailable) {
    try { localStorage.setItem(key, JSON.stringify(state)); }
    catch { persistenceAvailable = false; }
  }
  render();
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').style.display = 'none'; }, 5000);
}

function fieldError(id, message) {
  const input = $(id);
  let error = $(id + 'Error');
  if (!error) {
    error = document.createElement('span');
    error.id = id + 'Error';
    error.className = 'field-error';
    error.setAttribute('aria-live','polite');
    input.after(error);
    input.setAttribute('aria-describedby', error.id);
  }
  error.textContent = message;
  error.hidden = !message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function render() {
  const q = $('search').value.toLocaleLowerCase('es').trim();
  const cat = $('category').value;
  const list = state.products.filter(p => (p.name.toLocaleLowerCase('es').includes(q) ||
    p.code.toLowerCase().includes(q)) && (!cat || p.cat === cat) && (!$('onlyAvailable').checked || p.stock > 0));
  $('catalogCount').textContent = list.length + ' productos';
  $('products').innerHTML = list.map(p => '<article class="product"><div class="product-art ' +
    p.cat.toLowerCase().replaceAll(' ','-') + '"><span class="tag">' + (p.stock > 0 ? 'Disponible' : 'Agotado') +
    '</span><div class="mini" aria-hidden="true">aura</div></div><h3>' + escapeHtml(p.name) +
    '</h3><p class="meta">' + escapeHtml(p.cat) + ' · ' + p.code + '</p><p class="price">' + money(p.price) +
    '</p><button data-consult="' + p.code + '" ' + (p.stock === 0 ? 'disabled' : '') + '>' +
    (p.stock > 0 ? 'Consultar por WhatsApp' : 'Sin existencias') + '</button></article>').join('') ||
    '<p class="empty">No encontramos productos con esos datos</p>';
  $('inventoryRows').innerHTML = state.products.map(p => '<tr><td>' + escapeHtml(p.name) + '<small>' + p.cat +
    '</small></td><td><code>' + p.code + '</code></td><td>' + money(p.price) + '</td><td>' + p.stock +
    '</td><td>' + p.min + '</td><td class="status ' + (p.stock === 0 ? 'out' : p.stock <= p.min ? 'low' : '') + '">' +
    (p.stock === 0 ? 'Agotado' : p.stock <= p.min ? 'Reponer' : 'Disponible') + '</td></tr>').join('');
  const low = state.products.filter(p => p.stock <= p.min);
  $('supplierRows').innerHTML = low.map(p => '<tr><td>' + escapeHtml(p.name) + '<small>' + p.code +
    '</small></td><td>' + escapeHtml(p.supplier) + '</td><td>' + p.stock + '</td><td>' + p.target +
    '</td><td>' + Math.max(0, p.target - p.stock) + ' unidades</td></tr>').join('') ||
    '<tr><td colspan="5">Todos los productos superan el mínimo</td></tr>';
  const sales = state.history.filter(x => x.type === 'Venta');
  const total = sales.reduce((sum, x) => sum + x.total, 0);
  $('metrics').innerHTML = [[state.products.reduce((sum,p) => sum + p.stock,0),'Unidades en existencia'],
    [sales.length,'Ventas registradas'],[money(total),'Total vendido en la muestra'],[low.length,'Productos para reponer']]
    .map(([n,label]) => '<div class="metric"><strong>' + n + '</strong><span>' + label + '</span></div>').join('');
  $('history').innerHTML = state.history.length ? state.history.slice().reverse().map(x =>
    '<div class="history-row"><div>' + x.type + ' · ' + escapeHtml(x.name) + '<br><small>' +
    escapeHtml(new Date(x.date).toLocaleString('es-GT')) + ' · ' + x.code + '</small></div><div>' + x.qty +
    ' unidades' + (x.type === 'Venta' ? ' · ' + money(x.total) : '') + '</div></div>').join('') :
    '<p class="muted">Todavía no hay movimientos registrados</p>';
  if (document.activeElement !== $('phone')) $('phone').value = state.phone;
  $('storageNotice').textContent = persistenceAvailable ?
    'Acceso de demostración · Datos simulados guardados en este navegador · Sin base de datos' :
    'Acceso de demostración · El navegador no permite guardar los cambios · Se conservarán solo mientras esta página esté abierta';
}

function consult(code) {
  if (persistenceAvailable) state = read();
  const product = state.products.find(p => p.code === code);
  if (code && (!product || product.stock === 0)) { render(); toast('Este producto no tiene existencias disponibles'); return; }
  const message = product ? 'Hola Aura Cosméticos me interesa ' + product.name + ' código ' + product.code +
    ' con precio de ' + money(product.price) + ' ¿Pueden confirmar disponibilidad y entrega?' :
    'Hola Aura Cosméticos quisiera conocer más sobre sus productos y entregas';
  $('messagePreview').textContent = message;
  const host = $('whatsappAction');
  host.replaceChildren();
  const simulate = document.createElement('button');
  simulate.type = 'button';
  simulate.className = 'btn';
  simulate.textContent = 'Simular contacto';
  simulate.onclick = () => { $('contactDialog').close(); toast('Contacto simulado correctamente · No se envió ningún mensaje'); };
  host.append(simulate);
  const explanation = document.createElement('p');
  explanation.className = 'muted';
  explanation.textContent = 'Puedes probar el contacto sin salir de la muestra ni enviar mensajes';
  host.append(explanation);
  if (state.phone) {
    const link = document.createElement('a');
    link.className = 'outline whatsapp-real';
    link.href = 'https://wa.me/' + state.phone + '?text=' + encodeURIComponent(message);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir WhatsApp real';
    host.append(link);
  }
  $('contactDialog').showModal();
}

function movement(type, codeId, qtyId) {
  if (persistenceAvailable) state = read();
  fieldError(codeId,'');
  fieldError(qtyId,'');
  const code = $(codeId).value.trim().toUpperCase();
  const rawQuantity = $(qtyId).value.trim();
  const quantity = Number(rawQuantity);
  const product = state.products.find(p => p.code === code);
  let firstError = null;
  if (!/^COS\d{3}$/.test(code) || !product) {
    fieldError(codeId, code ? 'Código no encontrado · Usa un código del inventario como COS001' : 'Ingresa o escanea el código del producto');
    firstError = codeId;
  }
  if (!/^\d+$/.test(rawQuantity) || !Number.isInteger(quantity) || quantity < 1 || quantity > 9999) {
    fieldError(qtyId,'Ingresa una cantidad entera entre 1 y 9999');
    firstError = firstError || qtyId;
  } else if (product && type === 'Venta' && quantity > product.stock) {
    fieldError(qtyId,'Existencias insuficientes · Solo hay ' + product.stock + ' unidades disponibles');
    firstError = firstError || qtyId;
  } else if (product && type === 'Entrada' && product.stock + quantity > 99999) {
    fieldError(qtyId,'La existencia máxima permitida en esta muestra es de 99999 unidades');
    firstError = firstError || qtyId;
  }
  if (firstError) { $(firstError).focus(); return false; }
  if (state.history.length >= 10000) { toast('El historial de muestra está lleno · Restablece la muestra para continuar'); return false; }
  product.stock += type === 'Venta' ? -quantity : quantity;
  state.history.push({type,code:product.code,name:product.name,qty:quantity,
    total:type === 'Venta' ? quantity * product.price : 0,date:new Date().toISOString()});
  save();
  toast(type === 'Venta' ? 'Venta simulada registrada y catálogo actualizado' : 'Entrada simulada registrada y existencias actualizadas');
  return true;
}

['saleForm','receiptForm','settingsForm'].forEach(id => { $(id).noValidate = true; });
['saleCode','saleQty','receiptCode','receiptQty','phone'].forEach(id => {
  fieldError(id,'');
  $(id).addEventListener('input', () => fieldError(id,''));
});
// El Enter enviado por un lector mueve el foco a cantidad. La venta requiere confirmación.
[['saleCode','saleQty'],['receiptCode','receiptQty']].forEach(([code,qty]) => {
  $(code).addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); $(qty).focus(); $(qty).select(); }
  });
});
$('search').addEventListener('input',render);
$('category').addEventListener('change',render);
$('onlyAvailable').addEventListener('change',render);
$('products').addEventListener('click',event => {
  const button = event.target.closest('[data-consult]');
  if (button && !button.disabled) consult(button.dataset.consult);
});
['contactBtn','contactBottom'].forEach(id => { $(id).onclick = () => consult(); });
$('closeDialog').onclick = () => $('contactDialog').close();
$('teamBtn').onclick = () => $('entryDialog').showModal();
$('cancelEntry').onclick = () => $('entryDialog').close();
$('enterDemo').onclick = () => {
  $('entryDialog').close(); $('store').hidden = true; $('staff').hidden = false;
  window.scrollTo(0,0); render();
};
function storeView() { $('store').hidden = false; $('staff').hidden = true; render(); }
$('logout').onclick = () => { storeView(); window.scrollTo(0,0); };
document.querySelectorAll('a[href="#tienda"]').forEach(link => { link.onclick = storeView; });
$('catalogLink').onclick = storeView;
document.querySelectorAll('[data-view]').forEach(button => { button.onclick = () => {
  document.querySelectorAll('.staff-view').forEach(section => { section.hidden = section.id !== button.dataset.view; });
  document.querySelectorAll('[data-view]').forEach(tab => {
    tab.classList.toggle('active',tab === button);
    tab.setAttribute('aria-selected',String(tab === button));
  });
  if (button.dataset.view === 'sales') $('saleCode').focus();
}; });
$('saleForm').onsubmit = event => {
  event.preventDefault();
  if (movement('Venta','saleCode','saleQty')) { $('saleCode').value = ''; $('saleQty').value = '1'; $('saleCode').focus(); }
};
$('receiptForm').onsubmit = event => {
  event.preventDefault();
  if (movement('Entrada','receiptCode','receiptQty')) { $('receiptCode').value = ''; $('receiptQty').value = '5'; $('receiptCode').focus(); }
};
$('sampleCode').onclick = () => { $('saleCode').value = 'COS001'; fieldError('saleCode',''); $('saleCode').focus(); };
$('settingsForm').onsubmit = event => {
  event.preventDefault();
  const phone = $('phone').value.trim();
  if (phone && !validPhone(phone)) {
    fieldError('phone','Usa de 8 a 15 dígitos con código de país · Sin espacios ni signo + y sin cero inicial');
    $('phone').focus(); return;
  }
  if (persistenceAvailable) state = read();
  state.phone = phone; save();
  toast(phone ? 'Número guardado · Ya puedes abrir WhatsApp desde la consulta' : 'Contacto real desactivado · Puedes seguir usando la simulación');
};
$('reset').onclick = () => {
  if (!confirm('¿Restablecer los productos y borrar las ventas y el número guardado de esta muestra?')) return;
  state = fresh();
  ['saleForm','receiptForm','settingsForm'].forEach(id => $(id).reset());
  ['saleCode','saleQty','receiptCode','receiptQty','phone'].forEach(id => fieldError(id,''));
  save(); toast('Muestra restablecida');
};
window.addEventListener('storage',event => {
  if (persistenceAvailable && (event.key === key || event.key === null)) { state = read(); render(); }
});
render();
if (recoveredData) toast('Los datos guardados no eran válidos · Se recuperó el catálogo de ejemplo');
