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
