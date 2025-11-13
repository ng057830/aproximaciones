/* ================== Configuración general ================== */
const $ = s => document.querySelector(s);
const pow10 = d => Math.pow(10, d);
const floorTo = (x, d) => Math.floor(x * pow10(d)) / pow10(d);
const ceilTo  = (x, d) => Math.ceil (x * pow10(d)) / pow10(d);
const roundTo = (x, d) => Math.round(x * pow10(d)) / pow10(d);
const Ea = (x, xa) => Math.abs(x - xa);
const Er = (x, xa) => x === 0 ? NaN : Ea(x, xa) / Math.abs(x);
const fnum = (v, dec = 6) =>
  (Math.round(v * 1e12) / 1e12).toFixed(dec).replace(/\.?0+$/, "");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const snapTo = (x, step) => Math.round(x / step) * step;

/* Rango pedagógico solicitado para la “bolita”: de 1 a 10 */
const XMIN = 1, XMAX = 10;

/* ================== Estado ================== */
let state = {
  x: 5.43,     // valor real
  d: 1,        // decimales
  zoom: 3,     // 🔹 empezar en 3 (tu preferencia)
  range: { start: 0, end: 1 } // ventana visible actual en la recta
};

/* ================== Entradas de UI ================== */
const inX = $("#valorReal");
const inD = $("#decimales");
const inZoom = $("#zoom");
const zoomVal = $("#zoomVal");

/* ================== Pestañas ================== */
document.querySelectorAll(".tab").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const id = btn.dataset.tab;
    document.querySelectorAll(".tabpanel").forEach(p => p.classList.remove("show"));
    $("#tab-" + id).classList.add("show");
  });
});

/* ================== Eventos principales ================== */
$("#btnMostrar").addEventListener("click", () => {
  state.x = clamp(parseFloat(inX.value), XMIN, XMAX);
  inX.value = state.x;
  state.d = parseInt(inD.value, 10);
  recompute();
});

$("#btnAleatorio").addEventListener("click", () => {
  // aleatorio en [1, 10] con 3 decimales
  const r = Math.round((XMIN + Math.random() * (XMAX - XMIN)) * 1000) / 1000;
  inX.value = r;
  $("#btnMostrar").click();
});

inZoom.addEventListener("input", () => {
  state.zoom = parseInt(inZoom.value, 10);
  zoomVal.textContent = state.zoom;
  updateRangeFill(inZoom);
  drawNumberLine();
});

/* Relleno visual del range según su valor */
function updateRangeFill(rangeEl) {
  const min = +rangeEl.min || 0;
  const max = +rangeEl.max || 100;
  const val = +rangeEl.value;
  const pct = ((val - min) * 100) / (max - min);
  rangeEl.style.setProperty("--range-value", pct + "%");
}

/* ================== Cálculo y render ================== */
function recompute() {
  const x = state.x = clamp(parseFloat(inX.value), XMIN, XMAX);
  const d = state.d = parseInt(inD.value, 10);

  const xDef = floorTo(x, d);
  const xExc = ceilTo(x, d);
  const xRed = roundTo(x, d);

  $("#vDef").textContent = fnum(xDef, d);
  $("#vExc").textContent = fnum(xExc, d);
  $("#vRed").textContent = fnum(xRed, d);

  if (window.katex) {
    katex.render(`E_a=\\lvert x-\\tilde x\\rvert`, $("#f1"), { throwOnError: false });
    katex.render(`E_r=\\dfrac{E_a}{\\lvert x\\rvert}`, $("#f2"), { throwOnError: false });
  }

  fillTabla(x, d, [
    ["Defecto",  xDef],
    ["Exceso",   xExc],
    ["Redondeo", xRed],
  ]);

  drawNumberLine();

  const eDef = Ea(x, xDef), eExc = Ea(x, xExc);
  const maxE = Math.max(eDef, eExc) || Math.pow(10, -d);
  $("#barDef").style.width = (100 * eDef / maxE) + "%";
  $("#barExc").style.width = (100 * eExc / maxE) + "%";
  $("#txtDistDef").textContent = `|x - defecto| = ${fnum(eDef, d + 2)}`;
  $("#txtDistExc").textContent = `|exceso - x| = ${fnum(eExc, d + 2)}`;
}

function fillTabla(x, d, rows) {
  const tbody = $("#tablaErrores");
  tbody.innerHTML = "";
  rows.forEach(([tipo, xt]) => {
    const ea = Ea(x, xt), er = Er(x, xt);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td style="text-align:left">${tipo}</td>
      <td>${fnum(xt, d)}</td>
      <td>${fnum(ea, d + 2)}</td>
      <td>${isNaN(er) ? "—" : fnum(er, d + 4)}</td>
      <td>${isNaN(er) ? "—" : fnum(100 * er, d + 2)}</td>
    `;
    tbody.appendChild(tr);
  });
}

/* ================== Recta numérica (SVG) ================== */
function drawNumberLine() {
  const svg = $("#svgLine");
  svg.innerHTML = "";

  const W = svg.viewBox.baseVal.width;
  const H = svg.viewBox.baseVal.height;
  const Mx = 60, y0 = H / 2 + 20;
  const d = state.d, step = Math.pow(10, -d);
  const k = state.zoom;

  const x = state.x;

  // Colores desde tu CSS
  const C_DEF  = "var(--def-color)";
  const C_EXC  = "var(--exc-color)";
  const C_REAL = "var(--real-color)";

  /* Ventana visible centrada en x, pero siempre dentro de [1,10].
     Para favorecer comprensión, aseguramos al menos 10 pasos. */
  const wanted = Math.max((2 * k + 1) * step, 10 * step);
  const width  = Math.min(XMAX - XMIN, wanted);
  let start = x - width / 2;
  start = clamp(start, XMIN, XMAX - width);
  const end = start + width;

  state.range = { start, end }; // guardamos para información, aunque el drag usa [1,10]

  const X = t => Mx + (t - start) / (end - start) * (W - 2 * Mx);

  // Base
  svg.appendChild(svLine(Mx, y0, W - Mx, y0, "#6c79b8", 3));

  // Ticks a paso 10^-d, etiquetando ~8 para no saturar
  const firstTick = Math.ceil((start - 1e-12) / step) * step;
  const tickCount = Math.floor((end - firstTick) / step) + 1;
  const every = Math.max(1, Math.ceil(tickCount / 8));
  for (let i = 0; i <= tickCount; i++) {
    const t = firstTick + i * step;
    const xi = X(t);
    const h  = (i % every === 0) ? 12 : 7;
    svg.appendChild(svLine(xi, y0 - h, xi, y0 + h, "#44508c", 1.6));
    if (i % every === 0) {
      const lbl = svText(fnum(t, d), xi, y0 + h + 18, "#ffffff");
      lbl.setAttribute("text-anchor", "middle");
      lbl.setAttribute("font-size", "13");
      svg.appendChild(lbl);
    }
  }

  // Aproximaciones
  const xDef = floorTo(x, d), xExc = ceilTo(x, d);

  // Segmentos
  svg.appendChild(seg(X(xDef), X(x),    y0, C_DEF));
  svg.appendChild(seg(X(x),    X(xExc), y0, C_EXC));

  // Puntos
  svg.appendChild(dot(X(xDef), y0, 7, C_DEF));
  svg.appendChild(dot(X(xExc), y0, 7, C_EXC));
  svg.appendChild(dot(X(x),    y0, 9, C_REAL));

  // Etiquetas
  svg.appendChild(badge(`defecto = ${fnum(xDef, d)}`, X(xDef), y0 - 26, C_DEF));
  svg.appendChild(badge(`x = ${fnum(x, 6)}`,          X(x),    y0 - 46, C_REAL));
  svg.appendChild(badge(`exceso = ${fnum(xExc, d)}`,  X(xExc), y0 - 26, C_EXC));
}

/* --------- helpers SVG --------- */
function svLine(x1, y1, x2, y2, stroke = "#999", sw = 1) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "line");
  el.setAttribute("x1", x1); el.setAttribute("y1", y1);
  el.setAttribute("x2", x2); el.setAttribute("y2", y2);
  el.setAttribute("stroke", stroke); el.setAttribute("stroke-width", sw);
  return el;
}
function dot(cx, cy, r, fill) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  el.setAttribute("cx", cx); el.setAttribute("cy", cy);
  el.setAttribute("r", r);  el.setAttribute("fill", fill);
  el.setAttribute("stroke", "#0a1538"); el.setAttribute("stroke-width", "2");
  return el;
}
function svText(str, x, y, fill) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "text");
  el.textContent = str; el.setAttribute("x", x); el.setAttribute("y", y);
  el.setAttribute("fill", fill);
  el.setAttribute("font-family", "system-ui, Inter, Arial");
  return el;
}
function badge(str, x, y, color) {
  const svg = $("#svgLine");
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  const padX = 8, padY = 5;

  const tmp = svText(str, x, y, "#ffffff");
  tmp.setAttribute("font-size", "12");
  tmp.setAttribute("text-anchor", "middle");
  svg.appendChild(tmp);
  const bb = tmp.getBBox();
  svg.removeChild(tmp);

  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.setAttribute("x", bb.x - padX);
  rect.setAttribute("y", bb.y - padY);
  rect.setAttribute("width", bb.width + 2 * padX);
  rect.setAttribute("height", bb.height + 2 * padY);
  rect.setAttribute("rx", 8); rect.setAttribute("ry", 8);
  rect.setAttribute("fill", color);
  rect.setAttribute("opacity", ".95");
  rect.setAttribute("stroke", "#0a1538");
  rect.setAttribute("stroke-width", "2.5");

  const txt = svText(str, x, y, "#ffffff");
  txt.setAttribute("font-size", "12");
  txt.setAttribute("text-anchor", "middle");

  g.appendChild(rect); g.appendChild(txt);
  return g;
}
function seg(x1, x2, y, color) {
  return svLine(x1, y, x2, y, color, 6);
}

/* ================== Interacción: arrastrar & teclado ================== */
const svg = $("#svgLine");
let dragging = false;

function valueFromClientX(clientX) {
  // Mapea toda el área del SVG a [1, 10] para que la bolita se pueda mover libremente
  const box = svg.getBoundingClientRect();
  const px = clamp(clientX - box.left, 0, box.width);
  const t = px / box.width;
  const val = XMIN + t * (XMAX - XMIN);
  // Ajuste fino: 10^{-max(3, d+1)} para evitar “dientes de sierra”
  const snap = Math.pow(10, -Math.max(3, state.d + 1));
  return clamp(snapTo(val, snap), XMIN, XMAX);
}

function updateFromPointer(evt) {
  const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
  const val = valueFromClientX(clientX);
  state.x = val;
  inX.value = val;
  recompute(); // recentra ventana y redibuja
}

svg.addEventListener("mousedown", e => { dragging = true; updateFromPointer(e); });
svg.addEventListener("touchstart", e => { dragging = true; updateFromPointer(e); }, {passive:true});
window.addEventListener("mousemove", e => { if (dragging) updateFromPointer(e); });
window.addEventListener("touchmove", e => { if (dragging) updateFromPointer(e); }, {passive:true});
window.addEventListener("mouseup",   () => { dragging = false; });
window.addEventListener("touchend",  () => { dragging = false; });

/* Flechas: saltos que ayudan a “sentir” la precisión de 10^{-d}
   Shift = salto grande (×10), Alt = salto fino (÷10). */
document.addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const base = Math.pow(10, -state.d);
  let step = base;
  if (e.shiftKey) step *= 10;
  if (e.altKey)   step /= 10;
  const sign = e.key === "ArrowLeft" ? -1 : 1;
  state.x = clamp(snapTo(state.x + sign * step, Math.pow(10, -6)), XMIN, XMAX);
  inX.value = state.x;
  recompute();
  e.preventDefault();
});

/* ================== Práctica ================== */
const pDef = $("#pDef"), pExc = $("#pExc"), pRed = $("#pRed"), fb = $("#feedback");

$("#btnCheck").addEventListener("click", () => {
  const d = state.d, x = state.x;
  const ok1 = Math.abs((+pDef.value) - floorTo(x, d)) < 1e-9;
  const ok2 = Math.abs((+pExc.value) - ceilTo (x, d)) < 1e-9;
  const ok3 = Math.abs((+pRed.value) - roundTo(x, d)) < 1e-9;
  const all = ok1 && ok2 && ok3;
  fb.textContent = all ? "¡Perfecto! ✅" :
    `${ok1 ? "" : "Defecto ❌  "}${ok2 ? "" : "Exceso ❌  "}${ok3 ? "" : "Redondeo ❌"}`;
  fb.className = "feedback " + (all ? "ok" : "bad");
});

$("#btnNuevo").addEventListener("click", () => {
  const d = [0, 1, 1, 2, 3][Math.floor(Math.random() * 5)];
  inD.value = d;
  const x = Math.round((XMIN + Math.random() * (XMAX - XMIN)) * 1000) / 1000;
  inX.value = x;
  pDef.value = ""; pExc.value = ""; pRed.value = ""; fb.textContent = ""; fb.className = "feedback";
  $("#btnMostrar").click();
});

/* ================== Inicio ================== */
function init() {
  inZoom.value = state.zoom;
  zoomVal.textContent = state.zoom;
  updateRangeFill(inZoom);
  inX.value = clamp(state.x, XMIN, XMAX);
  inD.value = state.d;
  $("#btnMostrar").click();
}
document.addEventListener("DOMContentLoaded", init);
