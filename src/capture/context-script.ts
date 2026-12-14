/**
 * Expresión JS `(target, context) => ContextSnapshot` para la comparación elemento vs contexto.
 * Los colores se convierten a sRGB dibujándolos en un canvas (admite oklch, color(), etc.).
 */
export const CONTEXT_EXPR = String.raw`(function (targetSel, contextSel) {
  var scope = document.querySelector('#storybook-root') || document.body;
  var targets = scope.querySelectorAll(targetSel);
  if (targets.length !== 1) return { targetCount: targets.length, contextCount: 0 };
  var target = targets[0];
  var contexts = contextSel === 'parent' ? [target.parentElement] : scope.querySelectorAll(contextSel);
  if (contexts.length !== 1) return { targetCount: 1, contextCount: contexts.length };
  var context = contexts[0];
  var canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  var g = canvas.getContext('2d', { willReadFrequently: true });
  function rgba(css) {
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = '#000';
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    var d = g.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  }
  // Fondo efectivo: compone los background-color de los antepasados sobre blanco.
  function backdrop(el) {
    var layers = [];
    var image = false;
    var translucent = false;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (parseFloat(cs.opacity) < 1) translucent = true;
      if (cs.backgroundImage !== 'none') image = true;
      var c = rgba(cs.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
    }
    var out = [1, 1, 1];
    for (var i = layers.length - 1; i >= 0; i--) {
      var l = layers[i];
      out = [0, 1, 2].map(function (k) { return l[k] * l[3] + out[k] * (1 - l[3]); });
    }
    return { color: out, image: image, translucent: translucent };
  }
  function pseudo(el, which) {
    var c = getComputedStyle(el, which).content;
    return c && c !== 'none' && c !== 'normal' && c !== '""' ? c : '';
  }
  // Rasgos visuales NO cromáticos; una línea o borde totalmente transparente no cuenta.
  function features(el) {
    var cs = getComputedStyle(el);
    var r = el.getBoundingClientRect();
    var sides = ['Top', 'Right', 'Bottom', 'Left'];
    var border = sides.map(function (s) {
      var visible = parseFloat(cs['border' + s + 'Width']) > 0 && cs['border' + s + 'Style'] !== 'none'
        && rgba(cs['border' + s + 'Color'])[3] > 0;
      return visible ? cs['border' + s + 'Width'] + ' ' + cs['border' + s + 'Style'] : '';
    }).join('|');
    var outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && rgba(cs.outlineColor)[3] > 0
      ? cs.outlineStyle + ' ' + cs.outlineWidth : '';
    var line = cs.textDecorationLine !== 'none' && rgba(cs.textDecorationColor)[3] > 0
      ? cs.textDecorationLine + ' ' + cs.textDecorationStyle + ' ' + cs.textDecorationThickness : '';
    var shadow = cs.boxShadow === 'none' || /rgba\([^)]*,\s*0\)/.test(cs.boxShadow) ? ''
      : cs.boxShadow.replace(/(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^)]*\)/g, 'C');
    var tag = el.tagName.toLowerCase();
    return {
      decoration: line,
      border: border === '|||' ? '' : border,
      outline: outline,
      shadow: shadow,
      fontWeight: cs.fontWeight,
      fontStyle: cs.fontStyle,
      fontSize: cs.fontSize,
      fontFamily: cs.fontFamily,
      textTransform: cs.textTransform,
      letterSpacing: cs.letterSpacing,
      transform: cs.transform,
      before: pseudo(el, '::before'),
      after: pseudo(el, '::after'),
      icon: tag === 'svg' || tag === 'img' ? tag : '',
      shown: cs.display !== 'none' && cs.visibility !== 'hidden' ? 'si' : 'no',
      size: Math.round(r.width) + 'x' + Math.round(r.height)
    };
  }
  function side(el) {
    var bd = backdrop(el);
    return {
      foreground: rgba(getComputedStyle(el).color),
      background: bd.color,
      backgroundImage: bd.image,
      translucent: bd.translucent
    };
  }
  return {
    targetCount: 1,
    contextCount: 1,
    target: side(target),
    context: side(context),
    targetFeatures: [features(target)].concat(Array.prototype.map.call(target.querySelectorAll('*'), features)),
    contextFeatures: features(context),
    wrapperFeatures: features(target.parentElement)
  };
})`;

/** Verdadero si el foco está en el objetivo o dentro de él. */
export function focusedExpr(selector: string): string {
  return `(function () {
    var scope = document.querySelector('#storybook-root') || document.body;
    var n = scope.querySelector(${JSON.stringify(selector)});
    return !!n && n.contains(document.activeElement);
  })()`;
}
