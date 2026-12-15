# GitHub Action

Ejecuta colorcheck en cada pull request y comenta el resumen. El comentario es único: se actualiza
en cada ejecución (lleva el marcador `<!-- colorcheck-report -->`).

## Uso

```yaml
name: colorcheck
on: pull_request

permissions:
  contents: read
  pull-requests: write # para comentar

jobs:
  colorcheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # ... compila y sirve tu Storybook en http://localhost:6006 ...
      - uses: <propietario>/colorcheck@<versión>
        with:
          storybook-url: http://localhost:6006
          config: colorcheck.config.json
      - uses: actions/upload-artifact@v4
        if: ${{ always() }}
        with:
          name: colorcheck-report
          path: colorcheck-report
```

Para tokens, usa `tokens: tokens.json` en lugar de `storybook-url`.

## Entradas y salidas

| Entrada         | Descripción                                                       |
| --------------- | ----------------------------------------------------------------- |
| `storybook-url` | Storybook 7+ ya levantado y accesible desde el runner.            |
| `tokens`        | Fichero de tokens (alternativa a `storybook-url`).                |
| `config`        | Ruta a `colorcheck.config.(ts\|json)`. Obligatoria.               |
| `mode`          | `fail` o `warn`. Vacío: el de la config.                          |
| `out-dir`       | Carpeta del informe (relativa al workspace). `colorcheck-report`. |
| `comment`       | `true` para comentar en la PR.                                    |
| `github-token`  | Token con `pull-requests: write`. Por defecto `github.token`.     |

Salidas: `exit-code` (0 sin fallos, 1 hay FALLA, 2 error) y `report-dir`.

## Cómo funciona

- La herramienta se instala y compila en cada ejecución dentro de la imagen oficial de Playwright
  (versión fijada en `docker/Dockerfile`), igual que en local. Tarda unos 40 s.
- El job falla si hay FALLA y el modo es `fail`; el comentario se publica antes de que el job falle.
- Las PR desde forks no tienen token de escritura: se avisa y no se comenta (el resumen sigue en el
  resumen del job, `GITHUB_STEP_SUMMARY`).
- `report.html` no se sube solo: usa `actions/upload-artifact` como en el ejemplo.
- Si el resumen supera 60 000 caracteres se recorta (límite de comentarios de GitHub: 65 536).

## Límites

- El Storybook tiene que estar servido en el mismo runner (red del host).
- Hasta que la herramienta se publique, la acción se usa desde este repositorio (`uses: ./`).

<!-- prueba de la acción: PR descartable -->
