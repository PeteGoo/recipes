// Renders the home-screen icons from public/icons/icon.svg.
// Run after changing the SVG: node scripts/make-icons.mjs
import sharp from 'sharp';

const svg = 'public/icons/icon.svg';
const out = (name) => `public/icons/${name}`;

await sharp(svg).resize(192, 192).png().toFile(out('icon-192.png'));
await sharp(svg).resize(512, 512).png().toFile(out('icon-512.png'));
await sharp(svg).resize(180, 180).flatten({ background: '#1e3528' }).png().toFile(out('apple-touch-icon.png'));
// Maskable: full-bleed background with the artwork inside the 80% safe zone.
const inner = await sharp(svg).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1e3528' } })
  .composite([{ input: inner, gravity: 'centre' }])
  .png()
  .toFile(out('icon-maskable-512.png'));
console.log('icons written');
