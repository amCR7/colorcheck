// Genera la hoja de revisión ciega de cada sistema: pnpm corpus:review-sheet [sistema…]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from '../src/analysis/png.ts';
import { cropImage, maskBox, simulateImage } from '../src/analysis/simulate-image.ts';
import { CVD_TYPES, type Mask, type RgbaImage } from '../src/core/index.ts';
import { labelsSchema, type Labels } from '../src/corpus/labels.ts';
import { isStale } from '../src/corpus/metrics.ts';
import type { CorpusRun } from '../src/corpus/run-data.ts';
import { selectForReview } from '../src/corpus/sample.ts';
import { renderSheet, type SheetItem } from '../src/corpus/sheet.ts';

const SEED = 20261214;
const systems = JSON.parse(readFileSync('corpus/systems.json', 'utf8')) as Record<string, unknown>;
const wanted = process.argv.slice(2);
const uri = (img: RgbaImage) => `data:image/png;base64,${encodePng(img).toString('base64')}`;

/** Recorta A y B a la zona donde difiere algún píxel (si tienen el mismo tamaño). */
function crop(a: RgbaImage, b: RgbaImage): [RgbaImage, RgbaImage] {
  if (a.width !== b.width || a.height !== b.height) return [a, b];
  const data = new Uint8Array(a.width * a.height);
  let count = 0;
  for (let i = 0; i < data.length; i++) {
    for (let k = 0; k < 3; k++) {
      if (a.data[i * 4 + k] !== b.data[i * 4 + k]) {
        data[i] = 1;
        count++;
        break;
      }
    }
  }
  const mask: Mask = { width: a.width, height: a.height, data, count };
  const box = maskBox(mask, 24, 240, 64);
  return [cropImage(a, box), cropImage(b, box)];
}

for (const name of wanted.length ? wanted : Object.keys(systems)) {
  const dir = `corpus/runs/${name}`;
  if (!existsSync(`${dir}/run.json`)) {
    console.log(`${name}: sin ejecución (pnpm corpus:run ${name})`);
    continue;
  }
  const run = JSON.parse(readFileSync(`${dir}/run.json`, 'utf8')) as CorpusRun;
  const file = `corpus/labels/${name}.labels.json`;
  const previous: Labels | null = existsSync(file)
    ? labelsSchema.parse(JSON.parse(readFileSync(file, 'utf8')))
    : null;
  const items: SheetItem[] = [];
  const labels: Labels = {
    schemaVersion: 1,
    system: name,
    storybookUrl: run.storybookUrl,
    indexSha256: run.indexSha256,
    samplingSeed: previous?.samplingSeed ?? SEED,
    pairs: [],
  };
  for (const { pair, sample } of selectForReview(run.pairs, labels.samplingSeed)) {
    const old = previous?.pairs.find((p) => p.pairId === pair.pairId);
    const side = (s: NonNullable<typeof pair.a>) => ({
      storyId: s.storyId,
      args: s.args,
      captureSha256: s.captureSha256,
    });
    labels.pairs.push({
      pairId: pair.pairId,
      a: side(pair.a!),
      b: side(pair.b!),
      sample,
      tool: {
        verdict: pair.verdict,
        version: run.toolVersion,
        thresholdsVersion: run.thresholdsVersion,
        metrics: pair.metrics,
      },
      review: old && !isStale(old, run) ? old.review : null,
    });
    const [a, b] = crop(
      decodePng(readFileSync(`${dir}/${pair.a!.image}`)),
      decodePng(readFileSync(`${dir}/${pair.b!.image}`)),
    );
    items.push({
      pairId: pair.pairId,
      name: pair.name,
      images: [
        { label: 'original', a: uri(a), b: uri(b) },
        ...CVD_TYPES.map((t) => ({
          label: t,
          a: uri(simulateImage(a, t)),
          b: uri(simulateImage(b, t)),
        })),
      ],
    });
  }
  writeFileSync(`${dir}/review.html`, renderSheet(labels, items));
  console.log(`${name}: ${items.length} pares a revisar → ${dir}/review.html`);
}
