import type { Labels } from './labels.ts';

export interface SheetItem {
  pairId: string;
  name: string;
  /** Data URIs. */
  images: { label: string; a: string; b: string }[];
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CUES = ['texto', 'icono', 'forma', 'borde/subrayado', 'peso/tamaño', 'posición'];

/**
 * Hoja de revisión autocontenida y CIEGA: no muestra veredicto ni métricas. Guarda el avance en
 * el navegador y descarga el archivo de etiquetas completo.
 */
export function renderSheet(labels: Labels, items: SheetItem[]): string {
  const cards = items
    .map(
      (it, i) => `<section class="card" data-id="${esc(it.pairId)}">
<h3>${i + 1}/${items.length} · ${esc(it.name)}</h3>
${it.images
  .map(
    (row) =>
      `<div class="row"><figure><img src="${row.a}" alt="A"><figcaption>A · ${esc(row.label)}</figcaption></figure><figure><img src="${row.b}" alt="B"><figcaption>B · ${esc(row.label)}</figcaption></figure></div>`,
  )
  .join('')}
<fieldset><legend>¿Se distinguen A y B sin depender solo del color?</legend>
<label><input type="radio" name="v${i}" value="PASA"> PASA: cambia algo más que el color, O los colores se distinguen en las tres simulaciones</label><br>
<label><input type="radio" name="v${i}" value="FALLA"> FALLA: solo cambia el color Y además en alguna simulación NO se distinguen (las dos cosas)</label><br>
<label><input type="radio" name="v${i}" value="DUDOSO"> DUDOSO</label></fieldset>
<p>Señales no cromáticas: ${CUES.map((c) => `<label><input type="checkbox" value="${esc(c)}"> ${esc(c)}</label>`).join(' ')}</p>
<textarea rows="2" placeholder="Notas"></textarea>
</section>`,
    )
    .join('\n');
  // `<` escapado para que el JSON no pueda cerrar la etiqueta script.
  const data = JSON.stringify(labels).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Revisión — ${esc(labels.system)}</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:0 auto;padding:16px}
.card{border:1px solid #d0d7de;border-radius:8px;padding:12px;margin:16px 0}
.row{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0 0 8px}figcaption{font-size:12px;color:#586069}
img{max-width:100%;border:1px solid #d0d7de}textarea{width:100%}
header{position:sticky;top:0;background:#fff;border-bottom:1px solid #d0d7de;padding:8px 0;z-index:1}
</style></head><body>
<p>Referencia para una persona con visión normal. Si eres daltónico, no uses esta hoja para juzgar colores.</p>
<header><b>${esc(labels.system)}</b> · <span id="progress"></span>
· Revisor: <input id="reviewer" size="12"> <button id="download">Descargar etiquetas</button></header>
${cards}
<script type="application/json" id="data">${data}</script>
<script>
(function () {
  var labels = JSON.parse(document.getElementById('data').textContent);
  var key = 'colorcheck-' + labels.system + '-' + labels.indexSha256.slice(0, 12);
  var saved = JSON.parse(localStorage.getItem(key) || '{}');
  var reviewer = document.getElementById('reviewer');
  labels.pairs.forEach(function (p) { if (p.review && !saved[p.pairId]) saved[p.pairId] = p.review; });
  reviewer.value = localStorage.getItem('colorcheck-reviewer') || '';
  reviewer.oninput = function () { localStorage.setItem('colorcheck-reviewer', reviewer.value); };
  var cards = [].slice.call(document.querySelectorAll('.card'));
  function progress() {
    document.getElementById('progress').textContent =
      cards.filter(function (c) { return c.querySelector('input[type=radio]:checked'); }).length + '/' + cards.length + ' revisados';
  }
  cards.forEach(function (card) {
    var id = card.dataset.id;
    var r = saved[id];
    var boxes = [].slice.call(card.querySelectorAll('input[type=checkbox]'));
    var notes = card.querySelector('textarea');
    if (r) {
      var radio = card.querySelector('input[value="' + r.humanVerdict + '"]');
      if (radio) radio.checked = true;
      boxes.forEach(function (b) { b.checked = r.nonChromaticCues.indexOf(b.value) !== -1; });
      notes.value = r.notes;
    }
    card.oninput = function () {
      var v = card.querySelector('input[type=radio]:checked');
      if (!v) return;
      saved[id] = {
        reviewer: reviewer.value || 'anonimo',
        reviewedAt: new Date().toISOString(),
        humanVerdict: v.value,
        nonChromaticCues: boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }),
        notes: notes.value
      };
      localStorage.setItem(key, JSON.stringify(saved));
      progress();
    };
  });
  document.getElementById('download').onclick = function () {
    labels.pairs.forEach(function (p) { p.review = saved[p.pairId] || null; });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(labels, null, 2) + '\\n'], { type: 'application/json' }));
    a.download = labels.system + '.labels.json';
    a.click();
  };
  progress();
})();
</script>
</body></html>
`;
}
