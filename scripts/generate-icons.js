// scripts/generate-icons.js
const { PNG } = require('pngjs');
const fs = require('fs');
const path = require('path');

const SIZES = [16, 32, 48, 128];
const FG = { r: 59, g: 130, b: 246 };    // #3b82f6 blue
const DOT = { r: 255, g: 255, b: 255 };  // white center dot

for (const size of SIZES) {
  const png = new PNG({ width: size, height: size });
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 0.5;
  const innerR = size / 6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) * 4;
      const dist = Math.sqrt(Math.pow(x + 0.5 - cx, 2) + Math.pow(y + 0.5 - cy, 2));

      if (dist <= innerR) {
        png.data[idx] = DOT.r;
        png.data[idx + 1] = DOT.g;
        png.data[idx + 2] = DOT.b;
        png.data[idx + 3] = 255;
      } else if (dist <= outerR) {
        png.data[idx] = FG.r;
        png.data[idx + 1] = FG.g;
        png.data[idx + 2] = FG.b;
        png.data[idx + 3] = 255;
      } else {
        png.data[idx + 3] = 0;
      }
    }
  }

  const buf = PNG.sync.write(png);
  fs.writeFileSync(path.join(__dirname, '..', 'icons', 'icon' + size + '.png'), buf);
  console.log('Generated icons/icon' + size + '.png (' + buf.length + ' bytes)');
}
