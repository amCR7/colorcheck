# Spike de umbrales (fase 1)

Generado con `pnpm spike:thresholds`: ΔE00 entre colores sintéticos, en visión normal y bajo
cada simulación (Machado 2009, severidad 1.0). Es una referencia de órdenes de magnitud; **no
fija umbrales**. Estos se calibran con capturas reales en la fase 4a (ver `PLAN.md`, sección 5).

Observaciones:

- Rojo/verde de Material (#d32f2f/#388e3c): ΔE00 66 en visión normal, pero 5,2 en deuteranopía
  y 17,0 en protanopía. Es el caso que `colorcheck` debe marcar cuando no hay otra señal.
- Con luminancia muy distinta (rojo oscuro vs verde claro) el mínimo bajo simulación sigue en ~50:
  la luminancia protege.
- Pares de tono cercano (±30°) en verde/amarillo/oliva caen a 1–4 incluso con saturación media:
  cambios sutiles de color deben acabar en FALLA o NO CONCLUYENTE según calibración.
- Azul vs amarillo: con Machado a severidad 1.0 la tritanopía no colapsa el par (ΔE00 ≥ 36 en
  los dos casos probados). Es la limitación conocida del modelo, a documentar en la fase 4a.
- Grises vecinos (ΔL* ≈ 4,7) dan ΔE00 ≈ 4,4 en todas las simulaciones: los grises no cambian.

| Par                                                                |   ΔL* | ΔE00 normal | protan | deutan | tritan | mín. sim |
| ------------------------------------------------------------------ | ----: | ----------: | -----: | -----: | -----: | -------: |
| rojo vs verde (Material 700) (#d32f2f/#388e3c)                     |   5.3 |        66.0 |   17.0 |    5.2 |   61.3 |      5.2 |
| rojo vs verde, misma luminancia aprox. (#c0392b/#2e8b57)           |   6.9 |        60.4 |   15.8 |   11.3 |   62.5 |     11.3 |
| rojo puro vs verde puro (#ff0000/#00ff00)                          |  34.5 |        86.6 |   42.4 |   19.4 |   75.7 |     19.4 |
| rojo vs naranja (#d32f2f/#f57c00)                                  |  17.7 |        26.5 |   23.6 |   16.1 |   13.8 |     13.8 |
| verde vs marrón (#388e3c/#8d6e63)                                  |   3.3 |        36.3 |   17.0 |   10.1 |   42.5 |     10.1 |
| azul vs amarillo (#1565c0/#f9a825)                                 |  31.8 |        61.2 |   62.4 |   69.1 |   59.8 |     59.8 |
| azul vs amarillo, luminancia similar (#4a6fa5/#9a8f2a)             |  12.3 |        53.9 |   48.9 |   50.4 |   36.4 |     36.4 |
| azul vs violeta (#1976d2/#7b1fa2)                                  |  15.7 |        32.3 |   18.4 |   11.1 |   49.6 |     11.1 |
| azul claro vs rosa claro (#90caf9/#f8bbd0)                         |   2.8 |        35.6 |   11.9 |   19.5 |   54.6 |     11.9 |
| turquesa vs gris (#26a69a/#8a8a8a)                                 |   4.2 |        23.5 |    6.3 |    6.2 |   24.0 |      6.2 |
| rojo oscuro vs verde claro (luminancia distinta) (#7f0000/#a5d6a7) |  55.9 |        73.5 |   64.8 |   49.7 |   67.7 |     49.7 |
| negro vs blanco (#000000/#ffffff)                                  | 100.0 |       100.0 |  100.0 |  100.0 |  100.0 |    100.0 |
| gris 50% vs gris 55% (#808080/#8c8c8c)                             |   4.7 |         4.4 |    4.4 |    4.4 |    4.4 |      4.4 |
| idénticos (#336699/#336699)                                        |   0.0 |         0.0 |    0.0 |    0.0 |    0.0 |      0.0 |

Barrido: S=0.6, L(HSL)=0.45, desplazamiento de tono y mínimo ΔE00 entre simulaciones.

| tono base | +30° | +60° | +120° | +180° |
| --------: | ---: | ---: | ----: | ----: |
|        0° | 11.4 | 25.1 |  17.5 |  38.6 |
|       30° | 13.9 |  8.9 |  12.7 |  48.7 |
|       60° |  2.0 |  3.0 |  33.2 |  48.1 |
|       90° |  1.0 |  8.6 |  19.8 |  43.7 |
|      120° |  2.1 |  6.2 |  38.2 |  51.5 |
|      150° |  4.1 | 18.6 |  47.1 |  22.0 |
|      180° | 19.2 | 37.8 |  18.7 |  38.6 |
|      210° | 14.2 |  7.7 |  15.2 |  48.7 |
|      240° |  2.9 |  8.1 |  47.3 |  48.1 |
|      270° |  5.3 | 12.2 |  27.9 |  43.7 |
|      300° |  9.3 | 16.2 |  32.4 |  51.5 |
|      330° |  7.4 | 13.3 |  30.9 |  22.0 |
