# colorcheck — detector automático de "información solo por color" (WCAG 1.4.1)

## Qué es
Herramienta de CI que detecta en componentes de UI cuándo dos estados que deben distinguirse
(normal vs error, éxito vs error, seleccionado vs no seleccionado) solo se diferencian por el
color y además son indistinguibles para personas con daltonismo.
Hoy WCAG 1.4.1 se verifica a mano. Es la base de un producto comercial: prioriza fiabilidad
y claridad del informe sobre cobertura. Un falso positivo es peor que un caso no detectado.

## Forma de trabajo
- Trabajamos por fases definidas en `PLAN.md`. No empieces una fase sin mi confirmación.
- Al cerrar cada fase: tests en verde, resumen corto, desviaciones respecto al plan,
  mensaje de commit propuesto. Haz el commit solo cuando lo confirme.
- Si algo del plan resulta mal planteado, para y explícalo antes de improvisar un cambio grande.
- Pregunta solo cuando la respuesta cambie materialmente el diseño. Lo demás, decide y documenta.
- No ejecutes acciones destructivas (borrar ramas, reescribir historial, `rm -rf` fuera de
  artefactos generados) sin confirmación.
- Mantén `PLAN.md` actualizado: marca fases completadas y registra decisiones relevantes.

## Entorno
- Desarrollo en Ubuntu nativo. Repositorio en la partición ext4.
- Node LTS (gestionado con fnm o nvm), pnpm, TypeScript strict.
- Docker Engine. Todas las capturas, tests de integración y calibración se ejecutan dentro de
  la imagen oficial de Playwright (`mcr.microsoft.com/playwright`) con versión fijada,
  alineada con la versión del paquete `@playwright/test`/`playwright` del proyecto.
  Comprueba la versión estable actual al crear el proyecto y fíjala en ambos sitios.
- Los tests unitarios del núcleo de color pueden correr fuera de Docker.
- Line endings LF (`.gitattributes` con `* text=auto eol=lf`).

## Stack
- TypeScript, Node, pnpm, Vitest, Playwright.
- Librerías de color/imagen a criterio, justificadas en el plan (p. ej. culori para CIEDE2000,
  pngjs o sharp para píxeles). Sin dependencias pesadas innecesarias.

## Arquitectura (principios)
- Núcleo de color (`core/`) sin dependencias de navegador ni de Node específicas: debe poder
  reutilizarse en un plugin de Figma o en un servidor.
- Separar: captura (Playwright) / análisis (núcleo) / veredicto / informes / CLI.
- Determinismo: misma entrada → mismo resultado.
- Formato de `report.json` estable y versionado (campo `schemaVersion`).

## Alcance del MVP

### Entrada
- URL de Storybook 7+ (local o desplegado). Listar historias desde `index.json`.
- `colorcheck.config.(ts|json)`:
  - Por componente: id de historia + prop + valores a comparar
    (p. ej. `Input`, prop `status`, valores `["default","error","success"]`),
    renderizados con el parámetro `args` de la URL de Storybook.
  - O pares explícitos de ids de historia.
  - Umbrales configurables y tipos de simulación activos.

### Pipeline por par de estados (A, B)
1. Render en el iframe de Storybook: animaciones y transiciones desactivadas, viewport fijo,
   fuentes cargadas. Captura del elemento raíz.
2. Diferencias NO cromáticas entre A y B:
   - Texto visible, número/tipo de nodos, iconos/SVG.
   - Una diferencia solo en `aria-*` NO cuenta como señal (no es visual): se evalúan los píxeles.
   - Estilos computados: border-width/style, outline, text-decoration, font-weight,
     bounding boxes.
   Si hay diferencia no cromática relevante → PASA ("tiene señal secundaria").
3. Si solo difiere el color:
   - Máscara de píxeles que cambian entre A y B.
   - Simulación de protanopía, deuteranopía y tritanopía (Machado et al. 2009, severidad 1.0,
     en RGB lineal) sobre ambas capturas.
   - ΔE CIEDE2000 en la zona de la máscara, con percentil robusto (no media).
   - Bajo umbral en alguna simulación → FALLA, indicando el tipo afectado.
4. Si las capturas no son comparables (geometría distinta, máscara degenerada) →
   NO CONCLUYENTE. Nunca inventar un veredicto.

### Comprobación de tokens (sin navegador)
- Entrada: design tokens (formato W3C Design Tokens o JSON plano).
- Pares semánticos configurables (success/error, warning/info...).
- Mismo criterio de distinguibilidad bajo simulación con ΔE2000.

### Salida
- `report.json` estructurado.
- `report.html` autocontenido: capturas A/B originales y simuladas lado a lado, ΔE, tipo de
  daltonismo afectado, sugerencia (icono, texto, borde, patrón).
- Resumen en consola y `summary.md` apto para comentario de PR.
- Exit code ≠ 0 si hay fallos (modo configurable: fail / warn).

### CLI
- `colorcheck run --storybook <url> --config <path>`
- `colorcheck tokens --tokens <path> --config <path>`

## Calibración y tests (crítico)
- Storybook de fixtures dentro del repo con casos de veredicto conocido, como mínimo:
  - Borde rojo vs verde sin más diferencia → FALLA (deutan/protan).
  - Borde rojo + icono de error vs normal → PASA.
  - Cambio de color con cambio claro de luminancia → PASA.
  - Texto "Activo" → "Inactivo" con cambio de color → PASA.
  - Enlace solo por color dentro de un párrafo → FALLA.
  - Azul vs amarillo de luminancia similar → caso tritan, documentar comportamiento.
  - Casos límite dudosos → NO CONCLUYENTE, nunca falso positivo.
- Tests unitarios de la matemática (matrices de simulación, linealización sRGB, CIEDE2000)
  contra valores de referencia publicados (p. ej. datos de test de Sharma et al. para CIEDE2000).
- Umbrales: proponer método de calibración, documentar valores y justificación en `docs/`.
- Objetivo: cero falsos positivos en el conjunto de fixtures que deben pasar.

## Fases (orientativas; el plan aprobado manda)
1. Núcleo de color: simulación + ΔE2000 + tests de referencia.
2. Comprobación de tokens.
3. Render y captura desde Storybook + Storybook de fixtures + Docker.
4. Diferencias no cromáticas + veredicto por par + calibración.
5. Informes (JSON, HTML, MD) y CLI.
6. GitHub Action que ejecute la CLI y comente el resumen en la PR.

## Fuera de alcance
- Detección automática de pares sin configuración.
- Análisis de gráficos (canvas/SVG): solo dejar la arquitectura preparada.
- Plugin de Figma, backend SaaS, autenticación, base de datos, ML.

## Calidad
- Errores claros cuando falle Storybook, una historia o la config.
- README con instalación, ejemplo de config y explicación del criterio de decisión.
- Comandos de desarrollo documentados aquí abajo cuando existan.

## Comandos
Requieren Node LTS (`nvm use`, ver `.nvmrc`) y pnpm (`corepack enable`).

- `pnpm install`: instala dependencias. pnpm aplica `minimumReleaseAge`: no se pueden instalar
  versiones publicadas hace menos de 24 h (no relajar la política; fijar la versión anterior).
- `pnpm test`: tests unitarios (Vitest), fuera de Docker.
- `pnpm typecheck` / `pnpm typecheck:core`: TypeScript. El segundo comprueba que `src/core` no usa
  DOM ni Node.
- `pnpm lint` / `pnpm format`: ESLint / Prettier (solo comprueba).
- `pnpm build`: compila con tsup a `dist/`.
- `pnpm check:playwright-version`: falla si Playwright difiere entre `package.json`, el
  `Dockerfile` y `node_modules`.
- `pnpm spike:thresholds`: ΔE00 sobre pares sintéticos (salida en `docs/spike-thresholds.md`).
- `pnpm fixtures:build`: compila el Storybook de fixtures (`fixtures/storybook-static`).
- `pnpm test:integration`: fixtures reales dentro de Docker (imagen oficial de Playwright fijada).
- `pnpm calibrate`: recalcula `docs/calibration.md` (Docker). Falla si hay falsos positivos.
- `pnpm schema`: regenera `docs/report.schema.json` y `corpus/validation/schema.json`.
- `pnpm demo`: genera `colorcheck-report/` con los fixtures (Docker).
- `pnpm docker:run <cmd>`: ejecuta cualquier comando dentro de la imagen de Playwright.
- `pnpm colorcheck run|tokens ...`: CLI desde las fuentes (`node src/cli/main.ts`).
- `pnpm corpus:run [sistema]` (Docker y red), `pnpm corpus:review-sheet`, `pnpm label:validate`,
  `pnpm corpus:metrics`: corpus público (ver `docs/corpus-review.md`).
- `pnpm validation:sheet` (Docker) / `pnpm validation:report`: validación con personas daltónicas (ver `docs/validation.md`).
