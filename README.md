# colorcheck

Detecta en componentes de UI cuándo dos estados que deben distinguirse (normal vs error, éxito vs
error, seleccionado vs no seleccionado) **solo** se diferencian por el color **y** son
indistinguibles para personas con daltonismo (WCAG 1.4.1, uso del color).

> Estado: MVP en desarrollo. Los umbrales son provisionales (ver `docs/calibration.md`).

## Instalación

Requisitos: Node LTS (`nvm use`), pnpm (`corepack enable`) y, para capturar, Docker.

```bash
pnpm install
pnpm build            # opcional: genera dist/ y el binario `colorcheck`
```

## Probarlo en 1 minuto (con Storybook de fixtures)

```bash
pnpm demo             # compila el Storybook de fixtures y lo analiza dentro de Docker
xdg-open colorcheck-report/report.html
```

## Uso

```bash
# Storybook 7+ (local o desplegado). Las capturas deben hacerse en la imagen oficial de Playwright:
pnpm docker:run node src/cli/main.ts run --storybook http://localhost:6006 --config colorcheck.config.json

# Design tokens (W3C DTCG o JSON plano), sin navegador:
pnpm colorcheck tokens --tokens tokens.json --config colorcheck.config.json
```

Opciones: `--out <dir>` (por defecto `colorcheck-report/`), `--mode fail|warn`.
Códigos de salida: `0` sin fallos (o modo `warn`), `1` hay FALLA, `2` error de uso, config o Storybook.
Con `--network=host` (ya incluido en `pnpm docker:run`) el contenedor alcanza `localhost`.

Salida: `report.html` (autocontenido), `report.json` (`schemaVersion: 1`, esquema en `docs/report.schema.json`),
`summary.md` (para PR).

## Configuración

`colorcheck.config.json` (o `.ts` con `export default`):

```json
{
  "components": [
    {
      "name": "Input",
      "story": "forms-input--default",
      "prop": "status",
      "values": ["default", "error", "success"]
    }
  ],
  "pairs": [
    {
      "name": "Enlace",
      "a": "link--default",
      "b": { "story": "link--default", "args": { "visited": true } }
    }
  ],
  "tokens": { "pairs": [{ "name": "éxito vs error", "a": "color.success", "b": "color.error" }] },
  "thresholds": { "failBelow": 10, "passAtLeast": 20, "normalFloor": 5 },
  "percentile": 90,
  "simulations": ["protanopia", "deuteranopia", "tritanopia"],
  "mode": "fail",
  "viewport": { "width": 800, "height": 600 }
}
```

- `components`: variar el arg `prop` por URL (`args=status:error`); se comparan todas las parejas de `values`.
  Los valores solo pueden tener letras, números, espacios, `_`, `-` y `.`.
- `root`: selector del elemento a capturar (por defecto, el primer hijo de `#storybook-root`).

## Criterio de decisión

Para cada par de estados (A, B):

1. **Señal no cromática** (texto, número/tipo de nodos, iconos/SVG, `border-width/style`,
   `outline`, `text-decoration`, `font-weight`, geometría): si existe, **PASA** («tiene señal secundaria»).
2. Si solo cambia el color: máscara de píxeles que cambian (ΔE00 > 1 sin simular); se simula protanopía,
   deuteranopía y tritanopía (Machado et al. 2009, severidad 1.0, RGB lineal) y se calcula el **percentil
   90 de ΔE00** en la máscara. S = mínimo entre simulaciones.
   - S < `failBelow` → **FALLA** (indicando el tipo afectado).
   - S ≥ `passAtLeast` → **PASA**.
   - Entre ambos → **NO CONCLUYENTE**.
3. **NO CONCLUYENTE** también si las capturas no son comparables, la máscara es degenerada (vacía o con
   muy pocos píxeles) o la diferencia es mínima incluso con visión normal (ΔE00 < `normalFloor`).
   Un falso positivo es peor que un caso no detectado: ante la duda, no se concluye.

## Comparación de contexto (elemento vs texto circundante, técnica G183)

Para enlaces dentro de un párrafo y casos similares, en la configuración:

```json
{
  "context": [
    { "name": "Enlace en párrafo", "story": "link--default", "target": "a", "context": "p" }
  ]
}
```

Ver `docs/g183.md`.

Limitaciones conocidas: una diferencia en `aria-*`, `title`, `role`, `alt`, `href`, `name`, `for`, `required` o `readonly`, y los bordes transparentes, no cuentan como señal (no se ven);
Machado a severidad 1.0 es poco fiable en tritanopía; `:hover`/`:focus` solo se comprueban en `context`, no en los pares de estados.

## Corpus público

Para medir precisión y recall contra Carbon, Primer y Fluent UI: `docs/corpus-review.md`.

## GitHub Action

Ejecuta la CLI en cada PR y comenta el resumen en un comentario único que se actualiza. Ver `docs/github-action.md`.

## Desarrollo

Ver la sección «Comandos» de `CLAUDE.md` y el plan en `PLAN.md`.
