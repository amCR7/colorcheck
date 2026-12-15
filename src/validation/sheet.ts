export interface Trial {
  /** `pairId` del corpus o `catch-identical-N` / `catch-different-N`. */
  id: string;
  /** Data URIs de las dos imágenes. */
  a: string;
  b: string;
}

export const CONSENT_REF = 'consent-v1';

/**
 * Hoja de validación autocontenida para personas con daltonismo. Solo enseña las capturas
 * originales (nunca simulaciones, nombres ni veredictos), en orden aleatorio por participante y con
 * el lado de A y B aleatorio. Descarga un `.jsonl` que valida contra `responseSchema`.
 */
export function renderValidationSheet(trials: Trial[]): string {
  const data = JSON.stringify(trials).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Prueba de percepción del color</title><style>
body{font:16px/1.5 system-ui,sans-serif;max-width:900px;margin:0 auto;padding:16px}
fieldset{margin:12px 0}label{margin-right:14px}input,select{font:inherit}
.stage{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:16px 0;padding:24px;background:#f6f8fa;border:1px solid #d0d7de;border-radius:8px}
.stage figure{margin:0}.stage img{max-width:100%;image-rendering:auto}.stage figcaption{font-size:13px;color:#57606a;margin-top:6px}
button{font:inherit;padding:8px 16px}.hidden{display:none}
</style></head><body>
<section id="intro">
<h1>Prueba de percepción del color</h1>
<p>Vas a ver parejas de imágenes de componentes de interfaz. Para cada pareja respondes si <b>ves diferencia entre la imagen de la izquierda y la de la derecha</b>. No hay respuestas buenas ni malas: queremos saber qué ves tú. Dura unos 15 minutos; puedes parar y seguir luego en el mismo navegador.</p>
<ul>
<li>Usa siempre la misma pantalla, con el zoom del navegador al 100 % y brillo normal.</li>
<li>Desactiva filtros de color, modo noche y las ayudas para daltonismo del sistema o del navegador.</li>
<li>No hagas capturas ni uses herramientas que cambien los colores.</li>
<li>Si no estás seguro, responde «No estoy seguro»: es una respuesta válida.</li>
</ul>
<fieldset><legend>Tus datos (anónimos)</legend>
<p><label>Código de participante <input id="pid" placeholder="p-001" size="8"> (p-001, p-002… te lo da quien organiza la prueba)</label></p>
<p><label>Tipo de daltonismo <select id="cvd">
<option value="">— elige —</option><option value="protan">Protán (rojo)</option><option value="deutan">Deután (verde)</option><option value="tritan">Tritán (azul-amarillo)</option>
<option value="anomalous-protan">Protanomalía (leve)</option><option value="anomalous-deutan">Deuteranomalía (leve)</option><option value="anomalous-tritan">Tritanomalía (leve)</option><option value="unknown">No lo sé</option></select></label></p>
<p><label>Cómo lo sabes <select id="method"><option value="self-report">Lo sé yo (sin prueba)</option><option value="ishihara">Test de Ishihara</option><option value="farnsworth">Test de Farnsworth</option><option value="anomaloscope">Anomaloscopio</option></select></label>
<label>Resultado o detalle <input id="result" size="24" placeholder="p. ej. «rojo-verde, desde niño»"></label></p>
<p><label>Pantalla <input id="device" size="24" placeholder="p. ej. portátil 15&quot;, monitor IPS"></label>
<label>Brillo <input id="brightness" size="10" placeholder="p. ej. 70 %"></label></p>
</fieldset>
<p><label><input type="checkbox" id="consent"> Acepto que mis respuestas, sin nombre ni datos personales, se usen para evaluar la herramienta colorcheck y se publiquen agregadas.</label></p>
<button id="start">Empezar</button> <span id="introerr" style="color:#b00"></span>
</section>
<section id="trial" class="hidden">
<p><b id="count"></b></p>
<div class="stage"><figure><img id="imgL" alt="Imagen de la izquierda"><figcaption>Izquierda</figcaption></figure><figure><img id="imgR" alt="Imagen de la derecha"><figcaption>Derecha</figcaption></figure></div>
<fieldset><legend>¿Ves diferencia entre la imagen de la izquierda y la de la derecha?</legend>
<label><input type="radio" name="resp" value="distinguishable"> Sí, las distingo</label>
<label><input type="radio" name="resp" value="not-distinguishable"> No, las veo iguales</label>
<label><input type="radio" name="resp" value="unsure"> No estoy seguro</label></fieldset>
<fieldset><legend>¿Qué seguro estás? (1 = nada, 5 = totalmente)</legend>
<label><input type="radio" name="conf" value="1"> 1</label><label><input type="radio" name="conf" value="2"> 2</label><label><input type="radio" name="conf" value="3"> 3</label><label><input type="radio" name="conf" value="4"> 4</label><label><input type="radio" name="conf" value="5"> 5</label></fieldset>
<button id="next" disabled>Siguiente</button>
</section>
<section id="done" class="hidden">
<h2>Has terminado, gracias</h2>
<p>Descarga el archivo y envíaselo a quien organiza la prueba.</p>
<button id="download">Descargar respuestas</button>
</section>
<script type="application/json" id="data">${data}</script>
<script>
(function () {
  var CONSENT_REF = ${JSON.stringify(CONSENT_REF)};
  var trials = JSON.parse(document.getElementById('data').textContent);
  var $ = function (id) { return document.getElementById(id); };
  var profile = null, order = [], swaps = {}, answers = {}, index = 0, shownAt = 0, respMs = null, key = '';

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function plan(pid) {
    var r = rng(hash(pid)), idx = trials.map(function (_, i) { return i; });
    for (var i = idx.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    order = idx;
    swaps = {};
    trials.forEach(function (t) { swaps[t.id] = r() < 0.5; });
  }
  function save() { localStorage.setItem(key, JSON.stringify({ profile: profile, answers: answers })); }
  function show() {
    if (index >= order.length) { $('trial').classList.add('hidden'); $('done').classList.remove('hidden'); return; }
    var t = trials[order[index]], sw = swaps[t.id];
    $('count').textContent = (index + 1) + ' / ' + order.length;
    $('imgL').src = sw ? t.b : t.a;
    $('imgR').src = sw ? t.a : t.b;
    [].forEach.call(document.querySelectorAll('input[name=resp],input[name=conf]'), function (x) { x.checked = false; });
    $('next').disabled = true;
    respMs = null;
    shownAt = performance.now();
  }
  function ready() {
    var r = document.querySelector('input[name=resp]:checked'), c = document.querySelector('input[name=conf]:checked');
    $('next').disabled = !(r && c);
  }
  document.addEventListener('change', function (e) {
    if (e.target.name === 'resp' && respMs === null) respMs = Math.round(performance.now() - shownAt);
    if (e.target.name === 'resp' || e.target.name === 'conf') ready();
  });
  $('start').onclick = function () {
    var pid = $('pid').value.trim();
    var err = !/^p-[0-9]{3,}$/.test(pid) ? 'El código debe ser como p-001.' : !$('cvd').value ? 'Elige tu tipo de daltonismo (o «No lo sé»).' : !$('consent').checked ? 'Hace falta aceptar para participar.' : '';
    $('introerr').textContent = err;
    if (err) return;
    profile = { participantId: pid, cvdType: $('cvd').value, method: $('method').value, result: $('result').value.trim() || 'sin detalle', device: $('device').value.trim(), brightness: $('brightness').value.trim() };
    key = 'colorcheck-validation-' + pid;
    var saved = JSON.parse(localStorage.getItem(key) || 'null');
    answers = saved && saved.answers ? saved.answers : {};
    plan(pid);
    index = order.findIndex(function (i) { return !answers[trials[i].id]; });
    if (index < 0) index = order.length;
    save();
    $('intro').classList.add('hidden'); $('trial').classList.remove('hidden');
    show();
  };
  $('next').onclick = function () {
    var t = trials[order[index]];
    answers[t.id] = {
      response: document.querySelector('input[name=resp]:checked').value,
      confidence: Number(document.querySelector('input[name=conf]:checked').value),
      responseTimeMs: respMs === null ? 0 : respMs,
      swapped: swaps[t.id]
    };
    save();
    index++;
    show();
  };
  $('download').onclick = function () {
    var date = new Date().toISOString().slice(0, 10);
    var lines = Object.keys(answers).map(function (id) {
      var a = answers[id], d = {};
      if (profile.device) d.device = profile.device;
      if (profile.brightness) d.brightness = profile.brightness;
      return JSON.stringify({
        schemaVersion: 1, pairId: id, participantId: profile.participantId, cvdType: profile.cvdType,
        cvdAssessment: { method: profile.method, result: profile.result },
        task: 'forced-choice-distinguish', response: a.response, confidence: a.confidence,
        responseTimeMs: a.responseTimeMs, swapped: a.swapped, display: d, sessionDate: date, consentRef: CONSENT_REF
      });
    });
    var el = document.createElement('a');
    el.href = URL.createObjectURL(new Blob([lines.join('\\n') + '\\n'], { type: 'application/x-ndjson' }));
    el.download = profile.participantId + '.jsonl';
    el.click();
  };
})();
</script>
</body></html>
`;
}
