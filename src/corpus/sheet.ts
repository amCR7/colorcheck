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
<fieldset><legend><b>Pregunta 1.</b> Mira solo la fila «original». ¿Cambia algo además del color? (texto, icono, forma, borde, subrayado, negrita, tamaño, posición)</legend>
<label><input type="radio" name="o${i}" value="si"> Sí, cambia algo más</label>
<label><input type="radio" name="o${i}" value="no"> No, solo cambia el color</label>
<label><input type="radio" name="o${i}" value="dudoso"> Dudo</label></fieldset>
<fieldset class="q2"><legend><b>Pregunta 2</b> (solo si en la 1 respondiste «solo cambia el color»). Mira las tres filas simuladas. ¿En alguna A y B se ven iguales o casi iguales?</legend>
<label><input type="radio" name="s${i}" value="si"> Sí, en alguna se ven iguales o casi</label>
<label><input type="radio" name="s${i}" value="no"> No, en las tres se distinguen bien</label>
<label><input type="radio" name="s${i}" value="dudoso"> Dudo</label></fieldset>
<p>Si hay otra señal, márcala: ${CUES.map((c) => `<label><input type="checkbox" value="${esc(c)}"> ${esc(c)}</label>`).join(' ')}</p>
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
img{max-width:100%;border:1px solid #d0d7de}fieldset{margin:8px 0}label{margin-right:12px}textarea{width:100%}
header{position:sticky;top:0;background:#fff;border-bottom:1px solid #d0d7de;padding:8px 0;z-index:1}
</style></head><body>
<p>Hoja para una persona con visión normal del color; si eres daltónico, no la uses para juzgar colores.
En cada tarjeta responde las dos preguntas. No hay respuestas buenas o malas: indica lo que ves. Escribe tu nombre o un apodo arriba antes de descargar.</p>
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
  labels.pairs.forEach(function (p) { if (p.review && p.review.answers && !saved[p.pairId]) saved[p.pairId] = p.review; });
  reviewer.value = localStorage.getItem('colorcheck-reviewer') || '';
  reviewer.oninput = function () { localStorage.setItem('colorcheck-reviewer', reviewer.value); };
  var cards = [].slice.call(document.querySelectorAll('.card'));
  function pick(card, name) {
    var x = card.querySelector('input[name^="' + name + '"]:checked');
    return x ? x.value : null;
  }
  // Veredicto derivado de las dos respuestas; null si falta alguna.
  function derive(o, s) {
    if (o === 'si') return 'PASA';
    if (o === 'dudoso') return 'DUDOSO';
    if (o !== 'no' || s === null) return null;
    return s === 'si' ? 'FALLA' : s === 'no' ? 'PASA' : 'DUDOSO';
  }
  function progress() {
    document.getElementById('progress').textContent =
      cards.filter(function (c) { return derive(pick(c, 'o'), pick(c, 's')) !== null; }).length + '/' + cards.length + ' revisados';
  }
  cards.forEach(function (card) {
    var id = card.dataset.id;
    var r = saved[id];
    var boxes = [].slice.call(card.querySelectorAll('input[type=checkbox]'));
    var notes = card.querySelector('textarea');
    if (r) {
      if (r.answers) {
        var ro = card.querySelector('input[name^="o"][value="' + r.answers.otherChange + '"]');
        if (ro) ro.checked = true;
        var rs = r.answers.sameInSimulation && card.querySelector('input[name^="s"][value="' + r.answers.sameInSimulation + '"]');
        if (rs) rs.checked = true;
      }
      boxes.forEach(function (b) { b.checked = r.nonChromaticCues.indexOf(b.value) !== -1; });
      notes.value = r.notes;
    }
    card.oninput = function () {
      var o = pick(card, 'o');
      var sim = o === 'no' ? pick(card, 's') : null;
      var verdict = derive(o, sim);
      if (verdict === null) { delete saved[id]; localStorage.setItem(key, JSON.stringify(saved)); progress(); return; }
      saved[id] = {
        answers: { otherChange: o, sameInSimulation: sim },
        reviewer: reviewer.value || 'anonimo',
        reviewedAt: new Date().toISOString(),
        humanVerdict: verdict,
        nonChromaticCues: boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }),
        notes: notes.value
      };
      localStorage.setItem(key, JSON.stringify(saved));
      progress();
    };
  });
  document.getElementById('download').onclick = function () {
    var missing = cards.filter(function (c) { return derive(pick(c, 'o'), pick(c, 's')) === null; }).length;
    if (!reviewer.value.trim()) { alert('Escribe tu nombre o un apodo arriba.'); return; }
    if (missing > 0 && !confirm('Faltan ' + missing + ' tarjetas por responder. ¿Descargar de todos modos?')) return;
    labels.pairs.forEach(function (p) { p.review = saved[p.pairId] && saved[p.pairId].answers ? saved[p.pairId] : null; });
    // El nombre se fija al descargar: así no depende de cuándo se escribió.
    labels.pairs.forEach(function (p) { if (p.review) p.review.reviewer = reviewer.value.trim(); });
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
