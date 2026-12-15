# Validación con personas daltónicas

Objetivo: comprobar con personas reales si lo que la herramienta marca como «indistinguible bajo
daltonismo» (FALLA) lo es, y si lo que da por distinguible (PASA por color) lo es. Complementa la
revisión del corpus (`docs/corpus-review.md`), que necesita visión normal.

## Qué se pregunta

Una sola tarea por par: **«¿ves diferencia entre la imagen de la izquierda y la de la derecha?»**
(sí / no / no estoy seguro) y una confianza de 1 a 5.

- Solo se enseñan las capturas **originales**, nunca las simulaciones, los nombres ni los veredictos.
- Orden de los pares y lado de A/B aleatorios y fijos por participante (`swapped` queda registrado).
- Las dos imágenes se ven a la vez: es el caso más favorable para distinguirlas. Si no las distingue
  así, tampoco las distinguiría en estados que aparecen en momentos distintos.
- Pares: los de **solo color** del corpus (Carbon, Primer, Fluent) y de los fixtures. Los que tienen
  otra señal visible no se preguntan: no son una cuestión de color.
- Cuatro **pruebas de control** (dos pares idénticos y dos muy distintos). Quien falle alguna se
  excluye del análisis (se cuenta cuántos).

## Cómo se hace

```bash
pnpm validation:sheet     # genera corpus/runs/validation-sheet.html (Docker; hay que tener corpus:run hecho)
```

1. Pasa `corpus/runs/validation-sheet.html` a cada participante (un archivo, sin conexión). Dale un
   código `p-001`, `p-002`… y no apuntes quién es quién en el repositorio.
2. Cada participante indica su tipo de daltonismo, cómo lo sabe, pantalla y brillo, y acepta el
   consentimiento. Responde ~15 minutos y descarga `p-00N.jsonl`.
3. Copia los `.jsonl` a `corpus/validation/responses/` (**ignorada por git**).
4. `pnpm validation:report` escribe `corpus/validation/summary.md`: solo agregados, sin códigos ni
   datos de pantalla. Con menos de 5 participantes fiables escribe el resumen en
   `responses/summary.local.md` (ignorado por git), porque con tan pocas personas los agregados las
   identifican. A partir de 5 sí se puede versionar `summary.md`.

Condiciones que se piden: misma pantalla y brillo normal, zoom al 100 %, sin filtros de color ni
ayudas de daltonismo, sin capturas de pantalla.

## Cómo se interpreta

- **Acuerdo en FALLA**: de los participantes dicrómatas del tipo que la herramienta marca como
  afectado, qué proporción dice «no las distingo».
- **Posible falso positivo**: un FALLA que un dicrómata del tipo afectado distingue con confianza
  ≥ 4. Es el error grave del producto: cada caso se revisa a mano.
- **Posible omisión**: un PASA por color que alguien dice no distinguir.
- Los **tricrómatas anómalos** (daltonismo leve) ven mejor que la simulación al 100 %, así que que
  distingan un FALLA **no lo contradice**; se cuentan aparte.
- Intervalos de Wilson al 95 %. Con pocas personas son muy anchos: la validación es indicativa.

## Privacidad

El código de participante es anónimo, no se guardan nombres ni contacto, y los datos individuales
(`responses/`) no se suben al repositorio. Aun así, con pocos participantes, la combinación de tipo
de daltonismo, pantalla y fecha puede identificar a alguien: por eso solo se publica el resumen.
Formato de cada respuesta: `corpus/validation/schema.json` (generado con `pnpm schema`).

## Limitaciones

- Autodiagnóstico: lo habitual es no tener un test clínico. El tipo se registra como lo declara la
  persona y el método (`self-report`, `ishihara`…).
- No se controla la calibración de la pantalla del participante.
- Una persona no representa a todas las personas con ese tipo de daltonismo.
