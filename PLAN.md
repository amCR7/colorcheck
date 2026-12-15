# PLAN: colorcheck

Estado: plan aprobado con cambios (2026-12-14). Fases 1, 2, 3, 4a y 5 completadas. 4b, 4c (revisor IA) y 6 completadas.
Marcar fases completadas y registrar decisiones en la sección "Registro de decisiones".

## 1. Arquitectura

```
colorcheck/
  src/
    core/        # puro: sin DOM ni Node. color, simulación, ΔE, contraste WCAG, máscara, percentil, veredictos
    tokens/      # parser W3C DTCG / JSON plano, resolución de alias
    capture/     # Playwright: URL de historia, render estable, snapshot DOM+estilos, PNG, estados :hover/:focus
    analysis/    # diff no cromático, comparación de estados (A/B) y de contexto (elemento vs contexto)
    report/      # report.json (schemaVersion), report.html, summary.md, consola
    config/      # carga (.ts vía jiti, .json) y validación con zod
    cli/         # comandos run y tokens
  fixtures/
    storybook/   # Storybook de fixtures + manifiesto de veredictos esperados
    tokens/
  corpus/
    <sistema>.config.ts        # componentes configurados (Carbon, Primer, Fluent)
    labels/<sistema>.labels.json   # etiquetado manual versionado
    validation/                # formato para validación con usuarios daltónicos (solo esquema)
  docker/        # Dockerfile fino sobre la imagen oficial de Playwright
  docs/          # calibration.md, g183.md, corpus-review.md, decisiones
  tests/{unit,integration,calibration}
  scripts/       # check-playwright-version, calibrate, corpus-*, label-*
```

- `core/` se valida con `tsconfig.core.json` (`lib: ["ES2022"]`, `types: []`). Si usa DOM o Node, `pnpm typecheck:core` falla.
- Flujo: `capture` produce `{png, snapshot}`; `analysis` consume y llama a `core`; el veredicto es una función pura `(métricas, umbrales) → PASA | FALLA | NO_CONCLUYENTE`. Se calibra sin navegador.
- Un solo paquete (no monorepo).

## 2. Decisiones técnicas

| Tema | Elegido | Descartado y por qué |
|---|---|---|
| PNG | `pngjs` (JS puro, determinista) | `sharp`: nativo, libvips puede cambiar píxeles. |
| CIEDE2000 | Implementación propia en `core` (sin dependencias), validada con los 34 pares de Sharma. `culori` como devDependency de contraste. | `culori` en runtime: pureza y control numérico del núcleo. |
| Simulación | Machado 2009, severidad 1.0, RGB lineal: linealizar sRGB → matriz → recortar [0,1] → sRGB. | Brettel/Viénot: Viénot no cubre tritan; el CLAUDE.md fija Machado. |
| Espacio ΔE | sRGB → XYZ (D65) → Lab (D65) → ΔE00, kL=kC=kH=1. | ΔE76/ΔE94: peor correlación perceptual. |
| Máscara | ΔE00 por píxel A vs B, sin simular, > ε (≈1.0, a calibrar). Se descartan píxeles aislados y se dilata 1 px (antialiasing). Degenerada si < N px o > 90 % del área. | `pixelmatch` (ruidoso), SSIM (sobredimensionado). |
| Estadístico | P90 de ΔE00-simulado sobre la máscara; mínimo entre las 3 simulaciones. Percentil parametrizable. | Media (diluida por bordes); mínimo (ruido). |
| Umbrales | `failBelow` y `passAtLeast`; entre ambos NO CONCLUYENTE. | Umbral único: sin margen contra falsos positivos. |
| Captura | Playwright, DPR 1, viewport 800×600, `colorScheme: light`, `reducedMotion: reduce`, `animations: disabled`, `caret: hide`, `document.fonts.ready`, espera de estabilidad del DOM. | — |
| Diff no cromático | Snapshot serializado en el navegador: árbol (tag, texto, aria, nº nodos, `content` de ::before/::after, SVG), estilos computados, bboxes. Se ignoran `color`, `background-color`, `border-color`, `outline-color`, `fill`, `stroke`, color de sombras y `class`. | HTML crudo: ruido por clases. |
| Config | `zod`, `jiti` para `.ts`, `node:util parseArgs`. | `commander`, `c12`: dependencias de más. |
| Build/test/lint | `tsup`, Vitest, ESLint, Prettier. | — |
| Fixtures | Storybook (`@storybook/html-vite`, última estable) compilado estático y servido con servidor Node mínimo; pasada de humo contra Storybook 7.x. | Dev server: lento y no determinista. |
| Playwright/Docker | Última versión estable verificada con `npm view playwright version`; imagen `mcr.microsoft.com/playwright:v<misma>-noble` verificada con `docker manifest inspect`. Versión exacta (sin `^`) en `package.json` y Dockerfile. `scripts/check-playwright-version` falla si difieren. Se fijan al empezar la fase 1. | — |
| axe-core | No se integra ni se reimplementa `link-in-text-block`. Se documenta como complemento. | Duplicar cobertura; nuestro valor es simulación + ΔE. |

## 3. Comparación de contexto (elemento vs contexto)

Genérica: compara un elemento objetivo contra su contexto dentro de un mismo render. Se reutilizará para leyendas de gráficos y etiquetas (fuera del MVP, pero la abstracción queda lista).

Config (esbozo):
```
{ id: "link-in-text", story: "...", compare: { mode: "context", target: "a.link", context: "p" } }
```

- Abstracción `ColorSource`: de dónde sale el color de cada lado. MVP implementa `computed-color` (color computado, compuesto sobre el fondo efectivo si hay alfa). Queda previsto `pixel-region` para gráficos.
- Métricas en `core`: razón de contraste WCAG (luminancia relativa), ΔE00, ambas en visión normal y bajo cada simulación.

### Criterio (técnica G183 completa)
1. **En reposo, señal no cromática** entre objetivo y contexto (text-decoration, font-weight, borde, outline, icono/contenido, bbox): → PASA.
2. **Sin señal en reposo**, exige las tres:
   - contraste ≥ 3:1 con el texto circundante (visión normal);
   - señal no cromática en `:hover`;
   - señal no cromática en `:focus`.
   Se comprueban hover y focus siempre, y el informe indica cuál subcomprobación falla.
3. Si falla alguna → FALLA, indicando cuál (`contrast`, `hover`, `focus`).
4. Elemento no encontrado, ambiguo (varias coincidencias), no enfocable/no hoverable → NO CONCLUYENTE.
- Bajo simulación: el contraste simulado y el ΔE00 se informan como **avisos** (`warnings`), sin cambiar el veredicto. Evita falsos positivos frente al criterio literal de WCAG. Se revisa tras calibrar.
- Hover con `locator.hover()`; focus con `locator.focus()` precedido de interacción de teclado para que aplique `:focus-visible`. Se compara contra el snapshot en reposo.

## 4. Fases y criterios de aceptación

Cada fase termina con tests en verde, resumen, desviaciones y commit propuesto. No se inicia una fase sin confirmación.

### Fase 1: andamiaje y núcleo de color [COMPLETADA]
- Entregables: pnpm, TS strict, Vitest, ESLint, `.gitattributes`, sección Comandos del CLAUDE.md, `core/` (sRGB↔lineal, Lab, ΔE00, Machado ×3, contraste WCAG, percentil, máscara) y spike de umbrales sobre muestras sintéticas.
- Aceptación: `pnpm test`; `pnpm typecheck:core`; `pnpm lint`; `pnpm build`; 34 pares de Sharma con error ≤ 1e-4; matrices idénticas a las publicadas; grises invariantes bajo simulación (error < 1e-6); contraste WCAG contra valores conocidos (negro/blanco = 21:1); tests de determinismo.

### Fase 2: tokens [COMPLETADA]
- Entregables: parser DTCG y JSON plano, alias, pares semánticos, veredicto por par, esqueleto de CLI con `colorcheck tokens`.
- Aceptación: `pnpm test`; `pnpm colorcheck tokens --tokens fixtures/tokens/ok.json --config …` sale con 0; con `bad.json` sale ≠ 0 e indica tipo afectado; alias roto o token inexistente da error claro.
- Desviación prevista: adelanto un esqueleto de CLI para verificar por comando.

### Fase 3: captura, fixtures y Docker [COMPLETADA]
- Entregables: lectura de `index.json`, render con `args` por URL, captura del elemento raíz, snapshot DOM, estados `:hover`/`:focus`, Storybook de fixtures, Dockerfile.
- Aceptación: `pnpm test:integration` corre en Docker y pasa; `pnpm check:playwright-version`; dos capturas seguidas dan píxeles idénticos; Storybook caído o historia inexistente da error claro.

### Fase 4a: veredicto por par de estados + calibración con fixtures [COMPLETADA]
- Entregables: diff no cromático, máscara, estadístico, veredicto de tres zonas, `pnpm calibrate`, `docs/calibration.md`.
- Aceptación: `pnpm test:integration` da el veredicto esperado en todos los fixtures; cero falsos positivos; `pnpm calibrate` regenera el documento sin cambios entre ejecuciones.

### Fase 4b: comparación de contexto (G183) [COMPLETADA]
- Entregables: `mode: "context"`, `ColorSource`, comprobación en reposo/hover/focus, `docs/g183.md`.
- Fixtures y veredictos esperados:
  - enlace solo por color, contraste < 3:1 → FALLA (`contrast`);
  - enlace solo por color, ≥ 3:1, sin cambio en hover ni focus → FALLA (`hover`, `focus`);
  - ≥ 3:1, cue en hover pero `outline: none` en focus → FALLA (`focus`);
  - ≥ 3:1, cue en hover y en focus → PASA;
  - subrayado en reposo → PASA;
  - selector ambiguo o inexistente → NO CONCLUYENTE.
- Aceptación: `pnpm test:integration` pasa con todos; informe indica subcomprobación fallida.

### Fase 4c: corpus público y medición de precisión/recall [COMPLETADA con revisor IA; falta revisión humana]
- Etiquetado hecho por Claude (IA) el 2026-12-15 por indicación del usuario (sin acceso a una persona con visión normal; el usuario es daltónico): 0 falsos positivos, ver `docs/corpus-review.md`. **Pendiente: repetir con una persona con visión normal.** Fluent tiene 9 componentes (previstos 10-15).
- Entregables: `corpus/*.config.ts`, formato de etiquetas, scripts de revisión, informe de precisión y recall, `docs/corpus-review.md`.
- Aceptación: `pnpm corpus:run` genera informe por sistema; `pnpm label:validate` valida los archivos de etiquetas; `pnpm corpus:metrics` calcula precisión, recall estimado e intervalos; todo reproducible con la misma semilla.

### Fase 5: informes y CLI [COMPLETADA]
- Entregables: `report.json`, `report.html`, `summary.md`, consola, `colorcheck run`, modo fail/warn.
- Aceptación: JSON valida contra esquema y lleva `schemaVersion`; `grep -E 'https?://' report.html` sin recursos externos; tests de snapshot; exit code 1 en fail y 0 en warn.

### Fase 6: GitHub Action [COMPLETADA]
- Entregables: acción compuesta que ejecuta la CLI y comenta en la PR con marcador actualizable.
- Aceptación: `actionlint`; prueba real en una PR descartable (con confirmación).

## 5. Calibración y falsos positivos

1. Cada par de fixtures lleva su veredicto esperado en un manifiesto, decidido por criterio WCAG y no por la salida de la herramienta. Al menos 40 pares: los casos del CLAUDE.md más variantes de tono, luminancia, grosor y fondo.
2. Se calcula S (P90, mínimo entre simulaciones) por par.
3. `failBelow` queda por encima del máximo S de los "debe fallar"; `passAtLeast` queda por debajo del mínimo S de los "debe pasar" menos un margen; entre ambos, NO CONCLUYENTE.
4. Margen medido con perturbaciones: DPR 2, viewport ±, fondo distinto, orden de render. La variación de S fija el margen mínimo.
5. Métricas: FP (esperado PASA o NO CONCLUYENTE, obtenido FALLA), FN, tasa de NO CONCLUYENTE, distribución de S por clase. Éxito: FP = 0.
6. Barrido sintético de colores sin navegador como referencia fuera de los fixtures.
7. Leave-one-out sobre umbrales para detectar sobreajuste.
8. **Los umbrales se fijan solo con fixtures** (verdad por construcción). El corpus público se usa para **medir**, no para ajustar. Si tras medir se cambian umbrales, la medida se repite con una muestra nueva.

## 6. Corpus público

### Fuentes verificadas (2026-12-14)
Los tres exponen `index.json` accesible (v5, Storybook 8+, compatible con 7+) e `iframe.html`:

| Sistema | URL | Entradas / historias |
|---|---|---|
| Carbon (React) | https://react.carbondesignsystem.com | 668 / 530 |
| Primer (React) | https://primer.style/react/storybook | 1122 / 1121 |
| Fluent UI (React v9) | https://storybooks.fluentui.dev/react (redirige desde react.fluentui.dev) | 1149 / 877 |

### Configuración
- 10-15 componentes por sistema con estados claros (input con validación, checkbox/toggle/switch, tag/badge/label, notificación/banner/message bar, botón danger vs primario, etc.). La lista concreta se decide en la fase 4c explorando el `index.json` y se documenta en cada `corpus/<sistema>.config.ts`.
- Fluent UI es **conjunto ciego** (holdout): nunca se usa para ajustar umbrales. Carbon y Primer pueden usarse para entender fallos de método.
- Cortesía y reproducibilidad: concurrencia 1, máx. 2 peticiones/s, User-Agent genérico (`colorcheck`). Cada ejecución registra fecha, URL y SHA-256 del `index.json`. Las etiquetas guardan hash de captura; si la captura cambia, la etiqueta se marca obsoleta.
- El corpus no puentea CI: se ejecuta bajo demanda (`pnpm corpus:run`), por dependencia de la red y deriva de los sistemas.

### Sin ground truth: método de medida
- **Precisión:** revisión manual del 100 % de los FALLA del corpus. Precisión = FALLA confirmados / FALLA totales, con intervalo de Wilson al 95 %. FP = el revisor dice que sí es distinguible o que hay señal secundaria.
- **Recall estimado:** revisión manual de una muestra aleatoria de PASA (n = 40 por sistema, semilla fija en el archivo de etiquetas). Se estima la tasa de omisión p̂ = (PASA que el revisor marca como FALLA) / n. FN estimados = N_PASA × p̂, con intervalo de Wilson. Recall estimado = TP / (TP + FN estimados). Si p̂ es ~0, se informa el intervalo (regla de tres), no "recall perfecto".
- NO CONCLUYENTE: se informa la tasa y se revisa una muestra para entender causas.
- Revisión **ciega** para la muestra de PASA (la hoja de revisión no muestra el veredicto de la herramienta) para evitar sesgo de anclaje.
- Quién revisa: el usuario. Yo preparo las hojas (`pnpm corpus:review-sheet` genera HTML estático con A/B original y simulado) y no actúo como verdad de referencia.

### Formato de etiquetado (`corpus/labels/<sistema>.labels.json`, versionado)
```
{
  "schemaVersion": 1,
  "system": "fluent",
  "storybookUrl": "...",
  "indexSha256": "...",
  "samplingSeed": 12345,
  "pairs": [{
    "pairId": "fluent/input/status:default-vs-error",
    "a": { "storyId": "...", "args": {...}, "captureSha256": "..." },
    "b": { "storyId": "...", "args": {...}, "captureSha256": "..." },
    "sample": "all-fail" | "random-pass" | "random-inconclusive",
    "tool": { "verdict": "FALLA", "version": "...", "thresholdsVersion": "...", "metrics": {...} },
    "review": {
      "reviewer": "...", "reviewedAt": "...",
      "humanVerdict": "PASA" | "FALLA" | "DUDOSO",
      "nonChromaticCues": ["icon","text","border"],
      "notes": "..."
    }
  }]
}
```
- `pnpm label:validate` valida el esquema (zod) y detecta etiquetas obsoletas por hash.
- `pnpm calibrate` puede leer solo etiquetas PASA/FALLA no obsoletas. Aviso en la doc: la muestra no es aleatoria (todos los FALLA + muestra de PASA), por lo que sirve para restricciones y comprobación de FP, no como distribución no sesgada.
- `DUDOSO` alimenta el paso posterior de validación con usuarios.

### Validación con usuarios daltónicos [IMPLEMENTADA 2026-12-15; sin participantes aún] (ver `docs/validation.md`)
`corpus/validation/schema.json` + registros `*.jsonl`, uno por respuesta:
```
{ "schemaVersion": 1, "pairId": "...", "participantId": "p-007 (anónimo)",
  "cvdType": "protan|deutan|tritan|anomalous-*|unknown",
  "cvdAssessment": { "method": "self-report|anomaloscope|farnsworth|ishihara", "result": "..." },
  "task": "forced-choice-distinguish",
  "response": "distinguishable|not-distinguishable|unsure",
  "confidence": 1-5, "responseTimeMs": 0,
  "display": { "device": "...", "colorProfile": "...", "brightness": "..." },
  "sessionDate": "...", "consentRef": "..." }
```
Sin datos personales identificables en el repositorio. Se enlaza con `pairId` de las etiquetas.

## 7. Riesgos y detección temprana

| Riesgo | Detección |
|---|---|
| Fuentes y antialiasing distintos entre máquinas | Todo en Docker; doble captura con píxeles idénticos (fase 3). |
| Ruido de antialiasing en la máscara | Tests con A=B (máscara vacía → NO CONCLUYENTE, no PASA) y bordes de 1 px. |
| Tritanopía poco fiable en Machado a 1.0 | Spike sintética en fase 1; caso azul/amarillo documentado como límite. |
| Máscara pequeña, percentil inestable | Mínimo N de píxeles; si no se alcanza → NO CONCLUYENTE; medido en perturbaciones. |
| Layout distinto entre A y B | Comparar bboxes antes del diff. |
| Diffs no cromáticos accidentales (ids, aria generados) | Normalizar atributos volátiles; lista de ignorados configurable; fixture con id aleatorio. |
| `args` por URL solo admite primitivos | Validar en config y error claro. |
| `index.json` distinto entre Storybook 7 y 8+ | Humo contra 7.x en fase 3. |
| Deriva Playwright/imagen | `check-playwright-version` en CI y antes de `test:integration`. |
| Cambio de estado fuera del elemento raíz | Fixture que lo cubra; si no se detecta → NO CONCLUYENTE. |
| Hover/focus poco fiables en headless (`:focus-visible`, estados por JS) | Fixtures G183 en fase 4b; si no se puede ejercitar el estado → NO CONCLUYENTE. |
| Deriva o caída de los Storybook públicos | Registro de fecha e `indexSha256`; etiquetas obsoletas por hash; corpus fuera de CI. |
| Historias del corpus con `play` functions o dependientes de datos | Esperar a `storyRendered`; descartar en config las que no se estabilizan. |
| Carga de revisión manual (todos los FALLA) | Cap en nº de componentes (10-15 por sistema); hoja de revisión eficiente; medir tiempo en el primer sistema. |
| Sesgo de anclaje y de muestreo en etiquetas | Revisión ciega para PASA; semilla fija; Fluent como holdout. |
| Solapamiento con axe-core | Documentar alcance; no duplicar. |

## 8. Preguntas abiertas
Ninguna bloqueante. Supuesto a confirmar: el usuario es quien revisa y etiqueta el corpus en la fase 4c.

## Registro de decisiones
- 2026-12-14: modo de comparación de contexto genérico (no específico de enlaces), con G183 completa (reposo, 3:1, hover y focus). Simulación solo como aviso hasta calibrar.
- 2026-12-14: fase 4 dividida en 4a (pares de estados), 4b (contexto/G183) y 4c (corpus). Cada una cierra con parada.
- 2026-12-14: corpus = Carbon, Primer, Fluent UI (verificados). Fluent es holdout. Umbrales solo con fixtures.
- 2026-12-14: validación con usuarios daltónicos: solo formato de registro, sin implementar.
- 2026-12-14 (fase 1): sin dilatación de la máscara. Los píxeles vecinos sin cambio tendrían
  ΔE≈0 y hundirían el percentil en bordes finos (falso positivo). El antialiasing parcial se
  maneja con el percentil alto (P90) y `epsilon`.
- 2026-12-14 (fase 1): grises invariantes bajo simulación con tolerancia 1e-5 (no 1e-6): las
  matrices publicadas tienen 6 decimales y sus filas suman 1 ± 2e-6.
- 2026-12-14 (fase 1): versiones fijadas: Node 26.15.0 (LTS vigente vía nvm), pnpm 12.29.0,
  TypeScript 6.0.3 (typescript-eslint 8.x exige <6.1; TS 7 queda fuera), Vitest 5.1.2,
  Playwright 1.66.0 + imagen `mcr.microsoft.com/playwright:v1.66.0-noble` (tag verificado con
  `docker manifest inspect`). typescript-eslint 8.75.0 y prettier 3.10.2: las versiones más nuevas
  tenían <24 h y pnpm las rechaza por `minimumReleaseAge`.
- 2026-12-14 (fase 1): `src/core` usa imports con extensión `.ts` y `erasableSyntaxOnly` para
  poder ejecutar scripts con Node directamente.
- 2026-12-14 (fase 2): esqueleto de CLI adelantado (`colorcheck tokens`) para verificar por comando.
- 2026-12-14 (fase 3): Storybook de fixtures con Storybook 11.0.5 + `@storybook/html-vite` (index v5). Capturas siempre en Docker (`scripts/docker.sh`, `--network=host`, usuario del host). El código que corre en la página se mantiene como cadenas JS (`snapshot-script.ts`) para que ninguna transformación de esbuild lo altere.
- 2026-12-14 (fase 4a): se elimina el límite superior de área de la máscara por defecto (`maxAreaFraction: 1`): una insignia/botón relleno cambia el 100 % de la captura y es un caso válido (la regla del 90 % lo marcaba NO CONCLUYENTE).
- 2026-12-14 (fase 4a): nuevo umbral `normalFloor` (5): si ΔE00 en visión normal es menor, NO CONCLUYENTE (la diferencia no parece un cambio de estado intencionado). Solo para pares de estados; en tokens el usuario declara el par, así que sigue siendo FALLA.
- 2026-12-14 (fase 4a): etiquetas de fixtures con `verdict`, `acceptable` (p. ej. "nunca FALLA") o `uncertain` (se registra sin contar). Umbrales vigentes 10/20, **provisionales**: solo 2 pares FALLA etiquetados (mismo S = 5,2); intervalo admisible 5,2…36,4. A revisar con el corpus (4c).
- 2026-12-14 (fase 4a): margen mínimo de calibración 2,0 ΔE00 por política (los rellenos planos no varían al perturbar DPR 1→2).
- 2026-12-14 (fase 5): `report.json` sin marcas de tiempo (determinismo). `report.html` sin JS ni recursos externos; el veredicto se indica con icono + texto + borde, no solo con color.
- 2026-12-14 (fase 5): una diferencia solo en `aria-*` cuenta como señal secundaria (CLAUDE.md) aunque no sea visual; el informe lo anota. Caso no detectado conocido (fixture `AriaOnly`).
- 2026-12-14 (fase 4b): config `context: [{story, args, target, context}]` (lista propia) en lugar del `compare.mode` del esbozo. Color computado convertido a sRGB con canvas; fondo efectivo compuesto. Fondo con imagen, opacidad o distinto entre objetivo y contexto: NO CONCLUYENTE.
- 2026-12-14 (fase 4b): una línea, borde u outline totalmente transparente no cuenta como señal; hacerse visible en :hover/:focus sí.
- 2026-12-14 (fase 4b): exigir señal en hover/focus con contraste ≥ 3:1 es más estricto que una lectura literal de WCAG 1.4.1 (G183 es una técnica suficiente). Decisión del usuario; documentado en `docs/g183.md`.
- 2026-12-14 (fase 4c): el snapshot incluye forma de `::before`/`::after`, `transform` y opacidad 0, para no marcar FALLA cambios de forma (fixtures `Switch`, `OpacityIcon`).
- 2026-12-14 (fase 4c): configs del corpus en JSON (no `.ts`). Límite de cortesía: concurrencia 1 y una carga de historia cada 500 ms como máximo (cada historia descarga varios recursos). User-Agent con sufijo `colorcheck`.
- 2026-12-14 (fase 4c): la hoja de revisión es ciega para todos los pares, no solo para PASA.
- 2026-12-14 (fase 4c): excluidos componentes cuyas historias ignoran `args` (ver `docs/corpus-review.md`). Ningún umbral ni regla se ha cambiado mirando Fluent.
- 2026-12-14 (fase 4c): en Primer, TextInput, Textarea y Select con validación error/success pasan solo por `aria-invalid`. Pendiente de decisión (¿NO CONCLUYENTE en lugar de PASA?).
- 2026-12-14: **cambio de regla aprobado por el usuario**: una diferencia solo en `aria-*` ya no da PASA; no es visual. Se evalúan los píxeles (FALLA / PASA / NO CONCLUYENTE) y el informe lo avisa. Sustituye las entradas anteriores sobre `aria-*` (fixture `AriaOnly` pasa a FALLA). `CLAUDE.md` actualizado. Motivado por Primer, no por Fluent.
- 2026-12-14: `box-shadow` solo es señal en pares de estados si cambia la extensión ≥ 1px o el desplazamiento ≥ 2px (falso PASA en Primer `Button` default vs primary). La comparación de contexto no cambia. Fixtures `SoftShadow` y `RingShadow`.
- 2026-12-14: por confirmar con revisión válida si ΔE00 sobrestima la diferencia en elementos pequeños (contorno fino, texto pequeño; p. ej. Primer `Label` attention vs accent). Umbrales sin cambios.
- 2026-12-14: cerrados los pendientes: humo contra Storybook 7.6 (index v4; 52 pares con el veredicto esperado, ejecución manual en carpeta aislada), 43 pares de estados etiquetados de antemano, perturbaciones (DPR 2, viewport, fondo, orden) y leave-one-out, esquema `docs/report.schema.json` y tests de snapshot. La variación de S fue 0,00: los fixtures de color plano apenas estresan las perturbaciones.
- 2026-12-14: tampoco son señal `title`, `role`, `alt`, `href`, `name`, `for`, `required`, `readonly`, ni bordes, outlines o líneas totalmente transparentes (no se ven en reposo).
- 2026-12-15: fase 6. Acción compuesta (`action.yml`, `action/run.sh`, `action/comment.sh`): ejecuta la CLI en la imagen de Playwright fijada (instala pnpm con npm, `pnpm install --frozen-lockfile`, `pnpm build`), comenta con marcador y actualiza, no comenta en forks (aviso), recorta a 60 000 caracteres, el job falla con el código de la CLI tras comentar. Sin acciones de terceros dentro de la acción (usa `gh` y `jq` del runner). Verificada en local con Docker real y un `gh` simulado (crear y actualizar) y con `actionlint` y `shellcheck`. Workflows `ci.yml` y `colorcheck-fixtures.yml` sin ejecutar nunca en GitHub. 
- 2026-12-15: prueba real en la PR #1 de `amCR7/colorcheck` (repo público, rama `master` subida; `main` conserva solo el README inicial): `ci.yml` y `colorcheck-fixtures.yml` en verde, un único comentario con marcador que se actualiza en el segundo push. PR cerrada sin fusionar y rama de prueba borrada.
- 2026-12-15: primera ronda de etiquetas descartada: el revisor entendió FALLA como «solo cambia el color» (mitad del criterio), con 22/23 FALLA en Primer. Hojas rehechas con dos preguntas explícitas (otra señal / iguales en simulación) de las que se deriva el veredicto, y campo opcional `answers` en las etiquetas (schemaVersion sigue en 1, cambio aditivo). Las etiquetas antiguas se ignoran en la hoja. Corregido: el criterio de FALLA es doble y la hoja lo hacía ambiguo.
- 2026-12-15: etiquetas del corpus hechas por Claude (IA) mirando las capturas, sin ver los veredictos de la herramienta; firmadas como «Claude (IA, no humano)». Resultado: 0 FP; 2 omisiones en Primer con trazos finos. No se tocaron umbrales (Fluent es ciego). Fix: el revisor se fija al descargar la hoja, no al responder. Test de integración de la hoja en navegador real.
- 2026-12-15: validación con personas daltónicas implementada a petición del usuario (antes solo había formato): hoja autocontenida `pnpm validation:sheet` (solo capturas originales, orden y lado aleatorios, consentimiento, 4 pruebas de control), análisis `pnpm validation:report` (acuerdo en FALLA, posibles falsos positivos y omisiones; los anómalos no contradicen un FALLA porque la simulación es al 100 %) y resumen agregado versionable. Las respuestas individuales van en `corpus/validation/responses/` (ignorada por git). Estímulos: pares de solo color de corpus y fixtures (53 pares + 4 de control).
