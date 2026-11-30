// Generator ilustrasi Tagihanmu via OpenRouter (model OpenAI GPT Image "Sunburst").
// Pemakaian:
//   node scripts/generate-images.mjs            -> buat semua gambar yang belum ada
//   node scripts/generate-images.mjs mascot     -> buat ulang satu gambar (nama key)
//   node scripts/generate-images.mjs --force    -> buat ulang semua
// Membutuhkan env OPENROUTER_API_KEY. Hasil disimpan di public/illustrations/.
import fs from "node:fs";
import path from "node:path";

const MODEL = process.env.OPENROUTER_IMAGE_MODEL || "openai/gpt-image-2.6-sunburst";
const OUT_DIR = path.join(process.cwd(), "public", "illustrations");
const KEY = process.env.OPENROUTER_API_KEY;
if (!KEY) {
  console.error("OPENROUTER_API_KEY belum diset.");
  process.exit(1);
}

const STYLE =
  "Style: playful kawaii cartoon sticker illustration, thick bold black outlines (uniform heavy ink line), flat bright colors with simple cel shading, " +
  "palette of sunny yellow #FFD93D, coral pink #FF8FAB, mint green #6EE7B7, sky blue #7DD3FC, lavender #C4B5FD and warm cream. " +
  "Transparent background (only the character and its props, no scenery, no backdrop), no ground shadow, no frame, NO text, NO letters, NO words, NO numbers anywhere in the image. Centered subject with generous empty margin.";

const MASCOT =
  "The mascot 'Tagi': a cute chubby cartoon invoice paper character, cream-white paper body with a zigzag torn bottom edge, " +
  "three short horizontal coral and mint lines on its belly like invoice rows, big shiny round black eyes with white sparkles, rosy pink cheeks, " +
  "a small happy open smile, tiny stubby arms and legs with black outlines, a little sunny-yellow pencil tucked behind its top corner like an ear.";

/** @type {Record<string, {prompt: string, ref?: string}>} */
const IMAGES = {
  mascot: {
    prompt: `${MASCOT} Full body, standing and waving one hand cheerfully, friendly and welcoming pose. ${STYLE}`,
  },
  "empty-invoices": {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It is sitting on a stack of blank papers, holding a big pencil, looking up curiously with a thought bubble containing a small sparkle star. Mood: ready to start. ${STYLE}`,
  },
  "empty-clients": {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It is happily shaking hands with a small cute cartoon laptop character (sky blue, with a smiley face on the screen) - a friendly handshake between partners, small hearts floating. ${STYLE}`,
  },
  paid: {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It is jumping with joy, both arms raised, hugging a big golden coin (blank coin face, no symbols), colorful confetti and stars bursting around. Mood: celebration, invoice paid. ${STYLE}`,
  },
  overdue: {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It looks slightly worried but still cute, holding a big red-and-yellow cartoon alarm clock that is ringing (motion lines), a small sweat drop on its head. Mood: gentle reminder, deadline. ${STYLE}`,
  },
  offline: {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It is sitting and holding an unplugged cartoon cable plug in one hand, the other hand scratching its head, a small cloud with a crossed wifi-like arc above. Mood: oops, no internet, still cute. ${STYLE}`,
  },
  login: {
    ref: "mascot",
    prompt: `Use the exact same character as the reference image (same design, colors and proportions). ${MASCOT} It is flying on a paper airplane through small puffy clouds, delivering a sealed envelope with a pink heart sticker, joyful expression. Mood: sending invoices to clients is fun. ${STYLE}`,
  },
  logo: {
    ref: "mascot",
    background: "transparent",
    aspect: "3:1",
    prompt: `Playful cartoon logo for an invoicing app named "Tagihanmu". On the left: the same character as the reference image (same design and colors), small, happily peeking and waving: ${MASCOT} On the right: the wordmark "Tagihanmu" spelled EXACTLY T-a-g-i-h-a-n-m-u (one word, capital T, all other letters lowercase), chunky rounded bubbly display lettering, letters filled sunny yellow #FFD93D with a thick black outline and a hard black offset drop shadow, the dot of the letter i replaced by a tiny pink heart, slight playful bounce in the baseline. Flat colors, thick bold black outlines, sticker style. Transparent background, no other text, no tagline, no frame.`,
  },
  icon: {
    ref: "mascot",
    background: "opaque",
    prompt: `App icon. Close-up of the face and upper body of the same character as the reference image (same design and colors): ${MASCOT} Centered on a solid flat sunny yellow (#FFD93D) square background that fills the entire canvas edge to edge, the character occupies about 70% of the canvas, thick bold black outlines, flat colors, no text, no letters, no border, no rounded corners.`,
  },
};

async function generate(name, { prompt, ref, background = "transparent", aspect = "1:1" }) {
  const body = {
    model: MODEL,
    prompt,
    background,
    aspect_ratio: aspect,
    output_format: "png",
    quality: "high",
    n: 1,
    response_format: "b64_json",
  };
  if (ref) {
    const refPath = path.join(OUT_DIR, `${ref}.png`);
    if (!fs.existsSync(refPath)) throw new Error(`Gambar acuan ${ref}.png belum ada. Buat dulu.`);
    const b64 = fs.readFileSync(refPath).toString("base64");
    body.input_references = [{ type: "image_url", image_url: { url: `data:image/png;base64,${b64}` } }];
  }
  const res = await fetch("https://openrouter.ai/api/v1/images", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      "X-Title": "Tagihanmu (local dev)",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 500)}`);
  const json = JSON.parse(text);
  const b64 = json.data?.[0]?.b64_json;
  if (!b64) throw new Error(`Tidak ada gambar di respons: ${text.slice(0, 300)}`);
  const file = path.join(OUT_DIR, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  const cost = json.usage?.cost;
  console.log(`✓ ${name} -> ${path.relative(process.cwd(), file)}${cost != null ? ` (biaya ~$${cost})` : ""}`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.filter((a) => !a.startsWith("--"));
const names = only.length ? only : Object.keys(IMAGES);

for (const name of names) {
  const spec = IMAGES[name];
  if (!spec) {
    console.error(`Nama tidak dikenal: ${name}. Pilihan: ${Object.keys(IMAGES).join(", ")}`);
    process.exitCode = 1;
    continue;
  }
  const exists = fs.existsSync(path.join(OUT_DIR, `${name}.png`));
  if (exists && !force && !only.length) {
    console.log(`- ${name} sudah ada, dilewati`);
    continue;
  }
  try {
    await generate(name, spec);
  } catch (e) {
    console.error(`✗ ${name}: ${e.message}`);
    process.exitCode = 1;
  }
}
