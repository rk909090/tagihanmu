// Membuat ikon PWA dari public/illustrations/icon.png dan mengecilkan ilustrasi agar ringan.
// Pemakaian: node scripts/make-icons.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const ill = path.join(root, "public", "illustrations");
const icons = path.join(root, "public", "icons");
fs.mkdirSync(icons, { recursive: true });

const src = path.join(ill, "icon.png");
const YELLOW = { r: 0xff, g: 0xd9, b: 0x3d, alpha: 1 };

await sharp(src).resize(512, 512).png({ compressionLevel: 9 }).toFile(path.join(icons, "icon-512.png"));
await sharp(src).resize(192, 192).png({ compressionLevel: 9 }).toFile(path.join(icons, "icon-192.png"));
await sharp(src).resize(180, 180).png({ compressionLevel: 9 }).toFile(path.join(icons, "apple-touch-icon.png"));
await sharp(src).resize(48, 48).png({ compressionLevel: 9 }).toFile(path.join(icons, "favicon-48.png"));
// Maskable: karakter diperkecil ke ~76% agar aman dari potongan lingkaran/rounded
const inner = await sharp(src).resize(390, 390).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: YELLOW } })
  .composite([{ input: inner, gravity: "center" }])
  .png({ compressionLevel: 9 })
  .toFile(path.join(icons, "icon-maskable-512.png"));
console.log("✓ Ikon PWA dibuat di public/icons");

// Kecilkan ilustrasi (maks 800px; logo maks 900px lebar), simpan asli di design/original
const origDir = path.join(root, "design", "original");
fs.mkdirSync(origDir, { recursive: true });
for (const f of fs.readdirSync(ill).filter((f) => f.endsWith(".png"))) {
  const p = path.join(ill, f);
  const orig = path.join(origDir, f);
  if (!fs.existsSync(orig)) fs.copyFileSync(p, orig);
  const meta = await sharp(orig).metadata();
  const maxW = f === "logo.png" ? 900 : 800;
  if ((meta.width ?? 0) <= maxW) continue;
  const buf = await sharp(orig).resize({ width: maxW }).png({ compressionLevel: 9, effort: 10 }).toBuffer();
  fs.writeFileSync(p, buf);
  console.log(`✓ ${f}: ${Math.round(fs.statSync(orig).size / 1024)}KB -> ${Math.round(buf.length / 1024)}KB`);
}
