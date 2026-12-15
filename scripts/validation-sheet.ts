// Genera la hoja para participantes daltónicos: pnpm validation:sheet
// Solo pares donde la diferencia es de color (sin señal no cromática), más pruebas de control.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from '../src/analysis/png.ts';
import { cropImage, maskBox } from '../src/analysis/simulate-image.ts';
import type { Mask, RgbaImage } from '../src/core/index.ts';
import { validationRuns } from './validation-runs.ts';
import { renderValidationSheet, type Trial } from '../src/validation/sheet.ts';
import { isColorQuestion, truthId } from '../src/validation/truths.ts';

const uri = (img: RgbaImage) => `data:image/png;base64,${encodePng(img).toString('base64')}`;
const solid = (w: number, h: number, rgb: [number, number, number]): RgbaImage => {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...rgb, 255], i * 4);
  return { width: w, height: h, data };
};

/** Recorta A y B a la zona donde difieren (con margen), como en la hoja de revisión. */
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

const trials: Trial[] = [];
for (const { system, dir, run } of validationRuns()) {
  for (const p of run.pairs.filter(isColorQuestion)) {
    const [a, b] = crop(
      decodePng(readFileSync(`${dir}/${p.a!.image}`)),
      decodePng(readFileSync(`${dir}/${p.b!.image}`)),
    );
    trials.push({ id: truthId(system, p.pairId), a: uri(a), b: uri(b) });
  }
}
// Pruebas de control: dos pares idénticos y dos muy distintos.
const gray = solid(80, 40, [120, 120, 120]);
trials.push({ id: 'catch-identical-1', a: uri(gray), b: uri(gray) });
const olive = solid(80, 40, [90, 100, 60]);
trials.push({ id: 'catch-identical-2', a: uri(olive), b: uri(olive) });
trials.push({
  id: 'catch-different-1',
  a: uri(solid(80, 40, [0, 0, 0])),
  b: uri(solid(80, 40, [255, 255, 255])),
});
trials.push({
  id: 'catch-different-2',
  a: uri(solid(80, 40, [20, 20, 90])),
  b: uri(solid(80, 40, [240, 240, 180])),
});

writeFileSync('corpus/runs/validation-sheet.html', renderValidationSheet(trials));
console.log(
  `${trials.length - 4} pares de color + 4 de control → corpus/runs/validation-sheet.html`,
);
