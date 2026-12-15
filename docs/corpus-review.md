# Revisión del corpus público

No hay ground truth: la precisión y el recall salen de tu revisión manual.

## Pasos

```bash
pnpm corpus:run              # los tres sistemas (o: pnpm corpus:run primer). Docker y red
pnpm corpus:review-sheet     # corpus/runs/<sistema>/review.html
xdg-open corpus/runs/primer/review.html
# Marca cada par, pulsa «Descargar etiquetas» y guarda el archivo en corpus/labels/
pnpm label:validate
pnpm corpus:metrics          # tabla en consola y corpus/metrics.md
```

La hoja es **ciega**: no muestra el veredicto ni las métricas. El avance se guarda en el navegador.
El archivo de etiquetas sí contiene el veredicto de la herramienta: no lo abras antes de revisar.

## Qué responder

Cada tarjeta tiene dos preguntas (el veredicto sale de ellas; no se elige a mano). Hace falta visión
normal del color.

1. **Mirando solo la fila «original», ¿cambia algo además del color?** (texto, icono, forma, borde,
   subrayado, peso, posición). Sí → PASA y se acaba. Dudo → DUDOSO.
2. **Solo si solo cambia el color:** en las tres filas simuladas, ¿en alguna A y B se ven iguales o
   casi iguales? Sí → FALLA. No → PASA. Dudo → DUDOSO.

DUDOSO no cuenta en las métricas y alimenta la validación con usuarios daltónicos
(`corpus/validation/schema.json`). Cada etiqueta guarda las dos respuestas (`answers`), de modo que
se pueden analizar por separado la detección de señales y la distinguibilidad.

`aria-*` no es una señal visual: júzgalo por lo que se ve.

## Muestra y cálculo

Todos los FALLA, 40 PASA y 10 NO CONCLUYENTE al azar (semilla en el archivo de etiquetas).
Precisión = FALLA confirmados / FALLA revisados. Recall estimado = TP / (TP + N_PASA × p̂), donde
p̂ es la fracción de PASA muestreados que marcas como FALLA. Intervalos de Wilson al 95 %.
Si una captura cambia, su etiqueta queda obsoleta y no cuenta.

## Reglas

- Fluent UI es **conjunto ciego**: no se ajustan umbrales ni reglas a partir de sus resultados.
- Los umbrales se fijan con los fixtures; el corpus solo mide.

## Componentes excluidos

Sus historias ignoran el `arg` por URL (A y B idénticos): Carbon `Button`; Primer `CheckboxGroup`,
`RadioGroup` y `ToggleSwitch`; Fluent `MessageBar`, `PresenceBadge` y `Checkbox`.
Quedan 12 componentes en Carbon, 11 en Primer y **9 en Fluent** (por debajo de los 10 previstos).

## Resultados (2026-12-15)

**Aviso importante:** las etiquetas actuales las hizo **Claude (IA)** mirando las capturas, no una
persona con visión normal. Es una aproximación útil para detectar problemas, no una medición
independiente: el revisor comparte sesgos con quien escribió la herramienta y no se midió su
fiabilidad. Las cifras no deben citarse como precisión validada hasta que una persona repita la
revisión (`pnpm label:validate && pnpm corpus:metrics` con sus archivos). La tabla de
`corpus/metrics.md` muestra el revisor de cada sistema.

| Sistema        | FALLA / PASA / NC | Precisión | Recall estimado       |
| -------------- | ----------------- | --------- | --------------------- |
| Carbon         | 0 / 18 / 1        | sin FALLA | 0 omitidos de 18 PASA |
| Primer         | 6 / 16 / 1        | 6/6       | 2 omitidos de 16 PASA |
| Fluent (ciego) | 1 / 18 / 2        | 1/1       | 0 omitidos de 17 PASA |

- **Falsos positivos: 0.** Todos los FALLA de la herramienta se confirmaron.
- **Omisiones (PASA que el revisor marcó FALLA):** Primer `Button` default vs danger y `IconButton`
  default vs danger (S ≈ 24, texto o trazo fino de color en un botón gris). Con trazos finos la
  diferencia percibida parece menor que la que mide ΔE00. Es el error que el producto prefiere
  (un caso no detectado antes que un falso positivo): no se cambian los umbrales.
- **NO CONCLUYENTE donde el revisor sí vio diferencia:** `IconButton selected` (Carbon) y
  `ToggleButton` (Fluent): solo cambia el gris de fondo, ΔE00 normal < 5.
- Las muestras son pequeñas (1 a 6 FALLA por sistema): los intervalos son muy anchos.
