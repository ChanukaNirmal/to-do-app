// Generates DailyWin PWA icons + favicon from inline vector artwork.
// Usage: npm run icons
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const CHECK = "M136 264 L212 342 L360 174";

function artwork({ size, rounded, scale = 1, showCheck = true, showDot = true, showDecor = true }) {
  const center = size / 2;
  const transform =
    scale === 1 ? "" : ` transform="translate(${center} ${center}) scale(${scale}) translate(${-center} ${-center})"`;
  const radius = rounded ? Math.round(size * 0.2266) : 0;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">
  <defs>
    <linearGradient id="bg" x1="${size * 0.08}" y1="${size * 0.04}" x2="${size * 0.94}" y2="${size * 0.97}" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2F9578"/>
      <stop offset="0.55" stop-color="#1E6B57"/>
      <stop offset="1" stop-color="#114A3A"/>
    </linearGradient>
    <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(${size * 0.84} ${size * 0.12}) rotate(135) scale(${size * 0.6})">
      <stop stop-color="#FFC27A" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#FFC27A" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="clip"><rect width="${size}" height="${size}" rx="${radius}"/></clipPath>
  </defs>
  <g clip-path="url(#clip)">
    <rect width="${size}" height="${size}" rx="${radius}" fill="url(#bg)"/>
    <rect width="${size}" height="${size}" rx="${radius}" fill="url(#glow)"/>
    <g${transform}>
      ${
        showDecor
          ? `<circle cx="${size * 0.1}" cy="${size * 0.93}" r="${size * 0.29}" stroke="#ffffff" stroke-opacity="0.07" stroke-width="${size * 0.086}"/>
      <circle cx="${size * 0.93}" cy="${size * 0.06}" r="${size * 0.16}" stroke="#ffffff" stroke-opacity="0.06" stroke-width="${size * 0.05}"/>`
          : ""
      }
      ${
        showCheck
          ? `<path d="${CHECK}" stroke="#ffffff" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/>`
          : ""
      }
      ${
        showDot
          ? `<circle cx="398" cy="112" r="50" fill="#FFB45E" stroke="#175946" stroke-width="24"/>`
          : ""
      }
    </g>
  </g>
</svg>`;
}

const BADGE_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72" fill="none">
  <path d="M19.1 37.1 L29.8 48.1 L50.6 24.5" stroke="#ffffff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function pngToIco(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, png]);
}

async function render(svg, size, outPath) {
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(outPath, buf);
  return buf;
}

async function main() {
  const iconsDir = path.join(root, "public", "icons");
  await mkdir(iconsDir, { recursive: true });

  const regular = artwork({ size: 512, rounded: true });
  const maskable = artwork({ size: 512, rounded: false, scale: 0.74 });
  const apple = artwork({ size: 512, rounded: false, scale: 0.94 });

  await writeFile(path.join(iconsDir, "icon.svg"), regular.trim());
  await render(regular, 192, path.join(iconsDir, "icon-192.png"));
  await render(regular, 512, path.join(iconsDir, "icon-512.png"));
  await render(maskable, 512, path.join(iconsDir, "icon-maskable-512.png"));
  await render(apple, 180, path.join(iconsDir, "apple-touch-icon.png"));
  await render(BADGE_SVG, 72, path.join(iconsDir, "badge-72.png"));

  const fav32 = await render(regular, 32, path.join(iconsDir, "favicon-32.png"));
  await writeFile(path.join(root, "app", "favicon.ico"), pngToIco(fav32, 32));

  console.log("DailyWin icons generated in public/icons and app/favicon.ico");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
