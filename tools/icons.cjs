// Development-only rasterization. All four PNGs ship with the extension.
const path = require('node:path');
const sharp = require('sharp');
const dir = path.join(__dirname, '../extension/icons');
for (const size of [16, 32, 48, 128]) {
  sharp(path.join(dir, 'mark.svg'), { density: 288 })
    .resize(size, size).png().toFile(path.join(dir, size + '.png'));
}
