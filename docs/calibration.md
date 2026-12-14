# Calibración de umbrales (fixtures)

Generado por `pnpm calibrate` (Docker, imagen de Playwright fijada). No editar a mano.

## Método

1. Cada par de `fixtures/storybook/` lleva una etiqueta decidida por criterio WCAG, no por la salida de la herramienta (`expected.json`). Los pares sin criterio claro se marcan `dudoso`: se registran pero no cuentan.
2. Estadístico **S** = mínimo, entre protanopía/deuteranopía/tritanopía, del percentil 90 de ΔE00 sobre la máscara de píxeles que cambian.
3. FALLA si S < `failBelow`; PASA si S ≥ `passAtLeast`; entre ambos, NO CONCLUYENTE. Además, NO CONCLUYENTE si ΔE00 en visión normal < `normalFloor`.
4. Condición de umbrales: `failBelow` > máx. S de los FALLA etiquetados, y `passAtLeast` ≤ mín. S de los PASA etiquetados menos un margen. El margen es max(variación máxima de S al perturbar la captura DPR 1 → 2, 2,0 ΔE00): los rellenos planos casi no varían, así que se impone un mínimo por política.
5. Éxito: **cero falsos positivos** (esperado ≠ FALLA, obtenido FALLA).

## Valores vigentes

- `failBelow` = 10
- `passAtLeast` = 20
- `normalFloor` = 5
- percentil = 90

## Resultados por par

| Par | Etiqueta | S (DPR 1) | S (DPR 2) | ΔE00 normal | Veredicto | Motivo |
|---|---|---:|---:|---:|---|---|
| BorderOnly (borde rojo vs verde) · status: error vs success | FALLA | 5.2 | 5.2 | 66.0 | FALLA | color-only-indistinguishable |
| FillBadge (fondo rojo vs verde) · status: ok vs error | FALLA | 5.2 | 5.2 | 66.0 | FALLA | color-only-indistinguishable |
| BorderIcon (borde + icono) · status: neutral vs error | PASA | — | — | — | PASA | secondary-signal |
| Luminance (claro vs oscuro) · status: ok vs error | PASA | 69.3 | 69.3 | 93.7 | PASA | color-only-distinguishable |
| TextChange (Activo vs Inactivo) · state: on vs off | PASA | — | — | — | PASA | secondary-signal |
| BlueYellow (tritan) · variant: a vs b | PASA | 36.4 | 36.4 | 53.9 | PASA | color-only-distinguishable |
| Subtle (verdes casi iguales) · variant: a vs b | NO_CONCLUYENTE | — | — | 2.1 | NO_CONCLUYENTE | tiny-difference |
| BorderWidth (2px vs 5px) · status: neutral vs error | PASA | — | — | — | PASA | secondary-signal |
| Identical (sin cambios) · variant: a vs b | NO_CONCLUYENTE | — | — | — | NO_CONCLUYENTE | mask-empty |
| RandomId (ids aleatorios) · variant: a vs b | NO_CONCLUYENTE | — | — | — | NO_CONCLUYENTE | mask-empty |
| AriaOnly (solo aria-invalid) · status: ok vs error | PASA | — | — | — | PASA | secondary-signal |
| Swatches · color: red vs orange | no-FALLA | 13.8 | 13.8 | 26.5 | NO_CONCLUYENTE | borderline |
| Swatches · color: green vs brown | dudoso | 10.1 | 10.1 | 36.3 | NO_CONCLUYENTE | borderline |
| Swatches · color: blue vs violet | dudoso | 11.1 | 11.1 | 32.3 | NO_CONCLUYENTE | borderline |
| Swatches · color: turquoise vs gray | dudoso | 6.2 | 6.2 | 23.5 | FALLA | color-only-indistinguishable |
| Swatches · color: navy vs yellow | PASA | 60.5 | 60.5 | 79.2 | PASA | color-only-distinguishable |
| Switch (::after) · on: false vs true | PASA | — | — | — | PASA | secondary-signal |
| OpacityIcon · error: false vs true | PASA | — | — | — | PASA | secondary-signal |

## Comprobaciones

- Falsos positivos: **0** 
- Falsos negativos (esperado FALLA, obtenido otro): 0
- Pares con veredicto distinto al esperado (excluye dudosos): 0
- Pares cuyo veredicto cambia entre DPR 1 y DPR 2: 0
- Variación máxima de S entre DPR 1 y DPR 2: 0.00
- Máx. S entre FALLA etiquetados: 5.2 (n=2); mín. S entre PASA claros con comparación de píxeles: 36.4 (n=3).
- `failBelow` 10 > 5.2 + margen 2.00: sí
- `passAtLeast` 20 ≤ 36.4 − margen 2.00: sí

## Limitaciones

- Solo 2 pares FALLA etiquetados con comparación de píxeles (los dos dan el mismo S, 5,2, por usar el mismo rojo/verde): el intervalo admisible para `failBelow` es amplio (5.2 … 36.4) y los valores 10/20 son una elección prudente dentro de él, **no** un óptimo. Los pares `no-FALLA` (rojo/naranja) solo cuentan para falsos positivos, no para fijar `passAtLeast`. Se revisarán con el corpus público (fase 4c; Fluent UI como conjunto ciego).
- Los pares `dudoso` quedan en la franja que cae entre umbrales o cerca de ella; su comportamiento se documenta pero no valida los umbrales.
- Azul vs amarillo: con Machado 2009 a severidad 1.0 la tritanopía no colapsa el par (S ≈ 36); el modelo es conocido por ser menos fiable en tritan.
- Un cambio solo en aria (`AriaOnly`) cuenta como señal secundaria (CLAUDE.md), aunque no sea visual: caso no detectado conocido.
- No hay pruebas con personas daltónicas; la verdad de referencia es criterio experto.
