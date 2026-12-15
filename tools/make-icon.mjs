// Renders the app icon and web icons from the logo (docs/assets/logo-mark.svg). Usage: npm run icon
import fs from 'node:fs';
import sharp from 'sharp';

const SVG = 'docs/assets/logo-mark.svg';
fs.copyFileSync(SVG, 'web/public/logo-mark.svg');
await sharp(SVG, { density: 600 }).resize(1024, 1024).png().toFile('build/resources/icon.png');
await sharp(SVG, { density: 300 }).resize(180, 180).flatten({ background: '#0B0716' }).png().toFile('docs/assets/apple-touch-icon.png');
await sharp(SVG, { density: 300 }).resize(64, 64).png().toFile('docs/assets/favicon-64.png');
console.log('wrote build/resources/icon.png, web/public/logo-mark.svg, docs/assets icons');
