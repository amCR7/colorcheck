# Calibración de umbrales (fixtures)

Generado por `pnpm calibrate` (Docker, imagen de Playwright fijada). No editar a mano.

## Método

1. Cada par de `fixtures/storybook/` lleva una etiqueta decidida por criterio WCAG, no por la salida de la herramienta (`expected.json`). Los pares sin criterio claro se marcan `dudoso`: se registran pero no cuentan.
2. Estadístico **S** = mínimo, entre protanopía/deuteranopía/tritanopía, del percentil 90 de ΔE00 sobre la máscara de píxeles que cambian.
3. FALLA si S < `failBelow`; PASA si S ≥ `passAtLeast`; entre ambos, NO CONCLUYENTE. Además, NO CONCLUYENTE si ΔE00 en visión normal < `normalFloor`.
4. Condición de umbrales: `failBelow` > máx. S de los FALLA etiquetados, y `passAtLeast` ≤ mín. S de los PASA etiquetados menos un margen. El margen es max(variación máxima de S al perturbar la captura (DPR 2, viewport, fondo de página, orden), 2,0 ΔE00): los rellenos planos casi no varían, así que se impone un mínimo por política.
5. Éxito: **cero falsos positivos** (esperado ≠ FALLA, obtenido FALLA).

## Valores vigentes

- `failBelow` = 10
- `passAtLeast` = 20
- `normalFloor` = 5
- percentil = 90

## Resultados por par

| Par | Etiqueta | S | Máx. variación | ΔE00 normal | Veredicto | Motivo |
|---|---|---:|---:|---:|---|---|
| BorderOnly (borde rojo vs verde) · status: error vs success | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| FillBadge (fondo rojo vs verde) · status: ok vs error | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| BorderIcon (borde + icono) · status: neutral vs error | PASA | — | 0.00 | — | PASA | secondary-signal |
| Luminance (claro vs oscuro) · status: ok vs error | PASA | 69.3 | 0.00 | 93.7 | PASA | color-only-distinguishable |
| TextChange (Activo vs Inactivo) · state: on vs off | PASA | — | 0.00 | — | PASA | secondary-signal |
| BlueYellow (tritan) · variant: a vs b | PASA | 36.4 | 0.00 | 53.9 | PASA | color-only-distinguishable |
| Subtle (verdes casi iguales) · variant: a vs b | NO_CONCLUYENTE | — | 0.00 | 2.1 | NO_CONCLUYENTE | tiny-difference |
| BorderWidth (2px vs 5px) · status: neutral vs error | PASA | — | 0.00 | — | PASA | secondary-signal |
| Identical (sin cambios) · variant: a vs b | NO_CONCLUYENTE | — | 0.00 | — | NO_CONCLUYENTE | mask-empty |
| RandomId (ids aleatorios) · variant: a vs b | NO_CONCLUYENTE | — | 0.00 | — | NO_CONCLUYENTE | mask-empty |
| AriaOnly (solo aria-invalid) · status: ok vs error | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| Swatches · color: red vs orange | no-FALLA | 13.8 | 0.00 | 26.5 | NO_CONCLUYENTE | borderline |
| Swatches · color: green vs brown | dudoso | 10.1 | 0.00 | 36.3 | NO_CONCLUYENTE | borderline |
| Swatches · color: blue vs violet | dudoso | 11.1 | 0.00 | 32.3 | NO_CONCLUYENTE | borderline |
| Swatches · color: turquoise vs gray | dudoso | 6.2 | 0.00 | 23.5 | FALLA | color-only-indistinguishable |
| Swatches · color: navy vs yellow | PASA | 60.5 | 0.00 | 79.2 | PASA | color-only-distinguishable |
| Switch (::after) · on: false vs true | PASA | — | 0.00 | — | PASA | secondary-signal |
| OpacityIcon · error: false vs true | PASA | — | 0.00 | — | PASA | secondary-signal |
| SoftShadow · error: false vs true | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| RingShadow · error: false vs true | PASA | — | 0.00 | — | PASA | secondary-signal |
| M text rojo/verde | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| M dot rojo/verde | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| M underline rojo/verde | FALLA | 5.2 | 0.00 | 66.0 | FALLA | color-only-indistinguishable |
| M fill rojo/verde Bootstrap | no-FALLA | 11.7 | 0.00 | 67.4 | NO_CONCLUYENTE | borderline |
| M border rojo/verde Bootstrap | no-FALLA | 11.7 | 0.00 | 67.4 | NO_CONCLUYENTE | borderline |
| M border marino/amarillo | PASA | 60.5 | 0.00 | 79.2 | PASA | color-only-distinguishable |
| M fill negro/gris claro | PASA | 78.9 | 0.00 | 78.9 | PASA | color-only-distinguishable |
| M text negro/rojo oscuro | dudoso | 16.5 | 0.00 | 27.4 | NO_CONCLUYENTE | borderline |
| M fill rojo oscuro/menta | PASA | 49.7 | 0.00 | 73.5 | PASA | color-only-distinguishable |
| M border rojo oscuro/menta | PASA | 49.7 | 0.00 | 73.5 | PASA | color-only-distinguishable |
| M dot rojo oscuro/menta | PASA | 49.7 | 0.00 | 73.5 | PASA | color-only-distinguishable |
| M fill rojo/verde + bold | PASA | — | 0.00 | — | PASA | secondary-signal |
| M border rojo/verde + dashed | PASA | — | 0.00 | — | PASA | secondary-signal |
| M fill rojo/verde + underline | PASA | — | 0.00 | — | PASA | secondary-signal |
| M border rojo/verde + icon | PASA | — | 0.00 | — | PASA | secondary-signal |
| M text rojo/verde + icon | PASA | — | 0.00 | — | PASA | secondary-signal |
| M dot rojo/verde + bold | PASA | — | 0.00 | — | PASA | secondary-signal |
| M fill rojo/verde + outline | PASA | — | 0.00 | — | PASA | secondary-signal |
| M dot rojo/verde + underline | PASA | — | 0.00 | — | PASA | secondary-signal |
| M text rojo/verde + underline | PASA | — | 0.00 | — | PASA | secondary-signal |
| M fill verdes casi iguales | NO_CONCLUYENTE | — | 0.00 | 1.1 | NO_CONCLUYENTE | tiny-difference |
| M border verdes casi iguales | NO_CONCLUYENTE | — | 0.00 | 1.1 | NO_CONCLUYENTE | tiny-difference |
| M fill grises casi iguales | NO_CONCLUYENTE | — | 0.00 | 2.0 | NO_CONCLUYENTE | tiny-difference |

## Comprobaciones

- Falsos positivos: **0** 
- Falsos negativos (esperado FALLA, obtenido otro): 0
- Pares con veredicto distinto al esperado (excluye dudosos): 0
- Pares cuyo veredicto cambia con alguna perturbación: 0
- Variación máxima de S entre condiciones: 0.00
- Máx. S entre FALLA etiquetados: 5.2 (n=7); mín. S entre PASA claros con comparación de píxeles: 36.4 (n=8).
- `failBelow` 10 > 5.2 + margen 2.00: sí
- `passAtLeast` 20 ≤ 36.4 − margen 2.00: sí
- Leave-one-out (15 particiones): límite inferior máx. 5.2, superior mín. 36.4; umbrales dentro en todas: sí

## Limitaciones

- Los FALLA con comparación de píxeles (n=7) usan casi todos el mismo rojo/verde (S ≤ 5.2): el intervalo admisible para `failBelow` es amplio (5.2 … 36.4) y 10/20 es una elección prudente dentro de él, **no** un óptimo.
- Los pares `dudoso` quedan en la franja que cae entre umbrales o cerca de ella; su comportamiento se documenta pero no valida los umbrales.
- Azul vs amarillo: con Machado 2009 a severidad 1.0 la tritanopía no colapsa el par (S ≈ 36); el modelo es conocido por ser menos fiable en tritan.
- No hay pruebas con personas daltónicas; la verdad de referencia es criterio experto.
