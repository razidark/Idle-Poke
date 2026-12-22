import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

const POKEAPI_SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
const POKEAPI_CRIES = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon';
const POKEMON_3D_MODELS = 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/refs/heads/main/models/opt';

const ITEMS = [
  'poke-ball',
  'great-ball',
  'ultra-ball',
  'master-ball',
  'rare-candy',
  'potion',
  'fire-stone',
  'water-stone',
  'thunder-stone',
  'leaf-stone',
  'moon-stone',
  'leftovers',
  'life-orb',
  'choice-band',
  'focus-sash',
  'lucky-egg',
  'amulet-coin',
  'eviolite'
];

const tasks = [];

function addTask(url, relPath, fallbackUrl = null) {
  tasks.push({ url, dest: path.join(publicDir, relPath), fallbackUrl });
}

// 1. Item sprites
for (const slug of ITEMS) {
  addTask(`${POKEAPI_SPRITES}/items/${slug}.png`, `sprites/items/${slug}.png`);
}

// 2. All 151 Kanto Pokémon assets
for (let id = 1; id <= 151; id++) {
  // Static pixel front/shiny/back
  addTask(`${POKEAPI_SPRITES}/pokemon/${id}.png`, `sprites/pokemon/${id}.png`);
  addTask(`${POKEAPI_SPRITES}/pokemon/shiny/${id}.png`, `sprites/pokemon/shiny/${id}.png`);
  addTask(`${POKEAPI_SPRITES}/pokemon/back/${id}.png`, `sprites/pokemon/back/${id}.png`);
  addTask(`${POKEAPI_SPRITES}/pokemon/back/shiny/${id}.png`, `sprites/pokemon/back/shiny/${id}.png`);

  // Gen-5 animated 2D front/back/shiny
  addTask(`${POKEAPI_SPRITES}/pokemon/versions/generation-v/black-white/animated/${id}.gif`, `sprites/pokemon/animated/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/versions/generation-v/black-white/animated/shiny/${id}.gif`, `sprites/pokemon/animated/shiny/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/versions/generation-v/black-white/animated/back/${id}.gif`, `sprites/pokemon/animated/back/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/versions/generation-v/black-white/animated/back/shiny/${id}.gif`, `sprites/pokemon/animated/back/shiny/${id}.gif`);

  // Showdown 3D animated front/back/shiny
  addTask(`${POKEAPI_SPRITES}/pokemon/other/showdown/${id}.gif`, `sprites/pokemon/showdown/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/other/showdown/shiny/${id}.gif`, `sprites/pokemon/showdown/shiny/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/other/showdown/back/${id}.gif`, `sprites/pokemon/showdown/back/${id}.gif`);
  addTask(`${POKEAPI_SPRITES}/pokemon/other/showdown/back/shiny/${id}.gif`, `sprites/pokemon/showdown/back/shiny/${id}.gif`);

  // HOME 3D HD renders front/shiny
  addTask(`${POKEAPI_SPRITES}/pokemon/other/home/${id}.png`, `sprites/pokemon/home/${id}.png`);
  addTask(`${POKEAPI_SPRITES}/pokemon/other/home/shiny/${id}.png`, `sprites/pokemon/home/shiny/${id}.png`);

  // Official Pokémon Cries (.ogg)
  addTask(`${POKEAPI_CRIES}/latest/${id}.ogg`, `cries/${id}.ogg`, `${POKEAPI_CRIES}/legacy/${id}.ogg`);

  // True 3D GLB Models (regular + shiny)
  addTask(`${POKEMON_3D_MODELS}/regular/${id}.glb`, `models/regular/${id}.glb`);
  addTask(`${POKEMON_3D_MODELS}/shiny/${id}.glb`, `models/shiny/${id}.glb`);
}

let downloaded = 0;
let skipped = 0;
let failed = 0;
let cursor = 0;
const shinyGlbIds = [];

async function downloadOne(task) {
  if (fs.existsSync(task.dest) && fs.statSync(task.dest).size > 0) {
    skipped++;
    const m = task.dest.match(/models[\\/]shiny[\\/](\d+)\.glb$/);
    if (m) shinyGlbIds.push(Number(m[1]));
    return;
  }

  fs.mkdirSync(path.dirname(task.dest), { recursive: true });
  const urls = task.fallbackUrl ? [task.url, task.fallbackUrl] : [task.url];

  for (const u of urls) {
    try {
      const res = await fetch(u);
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) continue;
      fs.writeFileSync(task.dest, buf);
      downloaded++;
      const m = task.dest.match(/models[\\/]shiny[\\/](\d+)\.glb$/);
      if (m) shinyGlbIds.push(Number(m[1]));
      return;
    } catch {
      // retry next url
    }
  }
  failed++;
}

async function worker() {
  while (true) {
    const idx = cursor++;
    if (idx >= tasks.length) break;
    await downloadOne(tasks[idx]);
    const done = downloaded + skipped + failed;
    if (done % 250 === 0 || done === tasks.length) {
      console.log(`Progress: ${done}/${tasks.length} (downloaded=${downloaded}, skipped=${skipped}, missing=${failed})`);
    }
  }
}

console.log(`Starting Kanto offline asset mirror (${tasks.length} files across 151 Pokémon)...`);
const CONCURRENCY = 20;
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

// Update exact local shiny GLB manifest so zero-404 shiny check is 100% accurate!
shinyGlbIds.sort((a, b) => a - b);
const manifestPath = path.join(rootDir, 'src', 'data', 'models3dManifest.ts');
fs.writeFileSync(
  manifestPath,
  `// Auto-generated manifest of local shiny 3D GLB models in public/models/shiny/\nexport const LOCAL_SHINY_GLB_IDS = new Set<number>([\n  ${shinyGlbIds.join(', ')}\n]);\n`,
  'utf8'
);

console.log(`Done! Downloaded=${downloaded}, Skipped=${skipped}, Missing=${failed}, ShinyGLBs=${shinyGlbIds.length}/151`);
