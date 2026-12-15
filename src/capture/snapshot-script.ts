/**
 * Expresión JS que se evalúa en la página: `(selector) => SnapshotNode`.
 * Está como cadena (y no como función TS) para que ninguna transformación del código
 * del proyecto (esbuild/vitest) altere lo que se ejecuta en el navegador.
 */
export const SNAPSHOT_EXPR = String.raw`(function (rootSelector) {
  var STYLE_PROPS = [
    'display', 'visibility',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
    'borderTopLeftRadius',
    'outlineWidth', 'outlineStyle', 'outlineOffset',
    'textDecorationLine', 'textDecorationStyle', 'textDecorationThickness',
    'fontWeight', 'fontStyle', 'fontSize', 'fontFamily', 'textTransform', 'letterSpacing',
    'listStyleType', 'boxShadow', 'backgroundImage', 'objectFit', 'transform'
  ];
  var KEEP_ATTRS = ['role', 'alt', 'title', 'type', 'disabled', 'checked', 'readonly', 'required',
    'placeholder', 'value', 'href', 'src', 'for', 'name', 'open', 'selected', 'hidden', 'd',
    'viewBox', 'points', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'x1', 'y1', 'x2', 'y2'];
  var ID_REF_ATTRS = ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns',
    'aria-activedescendant', 'aria-errormessage', 'aria-details', 'aria-flowto'];
  var SKIP_TAGS = ['script', 'style', 'template', 'noscript'];
  var COLOR_RE = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}\b|\b(?:transparent|currentcolor)\b/gi;
  function invisible(color) {
    return color === 'transparent' || /^rgba\([^)]*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
  }
  function stripColors(v) { return String(v).replace(COLOR_RE, 'C'); }
  var root = document.querySelector(rootSelector);
  if (!root) return null;
  var rr = root.getBoundingClientRect();
  function round(n) { return Math.round(n * 100) / 100; }
  // Contenido y forma de ::before / ::after (un interruptor o una marca suelen dibujarse así).
  var PSEUDO_PROPS = ['display', 'visibility', 'width', 'height', 'top', 'left', 'transform',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopLeftRadius'];
  function pseudoContent(el, which) {
    var cs = getComputedStyle(el, which);
    var c = cs.content;
    if (!c || c === 'none' || c === 'normal') return undefined;
    var shape = PSEUDO_PROPS.map(function (p) { return p + '=' + cs[p]; });
    shape.push('oculto=' + (cs.opacity === '0'));
    return c + ' [' + shape.join(';') + ']';
  }
  function walk(el) {
    var cs = getComputedStyle(el);
    var r = el.getBoundingClientRect();
    var attrs = {};
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      var n = a.name;
      if (n.indexOf('aria-') === 0) { if (ID_REF_ATTRS.indexOf(n) === -1) attrs[n] = a.value; }
      else if (KEEP_ATTRS.indexOf(n) !== -1) attrs[n] = a.value;
    }
    var style = {};
    for (var s = 0; s < STYLE_PROPS.length; s++) {
      var p = STYLE_PROPS[s];
      var val = cs[p];
      style[p] = (p === 'boxShadow' || p === 'backgroundImage') ? stripColors(val) : val;
    }
    style.hiddenByOpacity = cs.opacity === '0' ? 'si' : 'no';
    // Un borde u outline totalmente transparente no se ve (la geometría se compara aparte).
    ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
      if (invisible(cs['border' + s + 'Color'])) {
        style['border' + s + 'Width'] = '0px';
        style['border' + s + 'Style'] = 'none';
      }
    });
    if (invisible(cs.outlineColor) || cs.outlineStyle === 'none') {
      style.outlineWidth = '0px';
      style.outlineStyle = 'none';
      style.outlineOffset = '0px';
    }
    if (invisible(cs.textDecorationColor)) style.textDecorationLine = 'none';
    var text = '';
    var kids = [];
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) text += c.nodeValue;
      else if (c.nodeType === 1 && SKIP_TAGS.indexOf(c.tagName.toLowerCase()) === -1) kids.push(c);
    }
    var pseudo = {};
    var b = pseudoContent(el, '::before'); if (b !== undefined) pseudo.before = stripColors(b);
    var af = pseudoContent(el, '::after'); if (af !== undefined) pseudo.after = stripColors(af);
    return {
      tag: el.tagName.toLowerCase(),
      text: text.replace(/\s+/g, ' ').trim(),
      attrs: attrs,
      style: style,
      rect: { x: round(r.left - rr.left), y: round(r.top - rr.top), w: round(r.width), h: round(r.height) },
      pseudo: pseudo,
      children: kids.map(walk)
    };
  }
  return walk(root);
})`;

/** Verdadero cuando Storybook terminó de pintar (historia, error o sin vista previa). */
export const RENDER_DONE_EXPR = `(function () {
  var c = document.body.classList;
  return c.contains('sb-show-main') || c.contains('sb-show-errordisplay') || c.contains('sb-show-nopreview');
})()`;

export const RENDER_STATE_EXPR = `(function () {
  var c = document.body.classList;
  var m = document.querySelector('#error-message');
  return {
    error: c.contains('sb-show-errordisplay'),
    noPreview: c.contains('sb-show-nopreview'),
    message: ((m && m.textContent) || '').trim().slice(0, 300)
  };
})()`;

export const FONTS_READY_EXPR = `document.fonts.ready.then(function () { return true; })`;

/** Promesa que se resuelve cuando la caja del elemento no cambia durante 5 fotogramas. */
export function stableExpr(selector: string): string {
  return `new Promise(function (resolve) {
    var el = document.querySelector(${JSON.stringify(selector)});
    var last = '';
    var stable = 0;
    function tick() {
      var r = el && el.getBoundingClientRect();
      var key = r ? [r.x, r.y, r.width, r.height].join(',') : '';
      stable = key === last ? stable + 1 : 0;
      last = key;
      if (stable >= 5) resolve(true); else requestAnimationFrame(tick);
    }
    tick();
  })`;
}
