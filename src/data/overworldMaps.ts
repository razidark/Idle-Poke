import { ROUTES } from './pokemon';

export const OVERWORLD_COLS = 28;
export const OVERWORLD_ROWS = 22;
export const OVERWORLD_TILE_SIZE = 1.75;

export type OverworldTileType =
  | 'grass_short'
  | 'tall_grass'
  | 'road'
  | 'plaza'
  | 'water'
  | 'bridge'
  | 'sand'
  | 'cave_floor'
  | 'tree_wall'
  | 'rock_wall'
  | 'building';

export type OverworldBiomeArchetype =
  | 'pallet_village'
  | 'town_route'
  | 'dense_forest'
  | 'gym_plaza'
  | 'river_harbor'
  | 'mountain_cave'
  | 'urban_landmark'
  | 'power_plant'
  | 'ocean_ice'
  | 'volcano_island'
  | 'legendary_shrine';

export type OverworldBuildingKind =
  | 'house'
  | 'lab'
  | 'pokecenter'
  | 'pokemart'
  | 'gym'
  | 'tower'
  | 'shrine'
  | 'gate';

export interface TileCoord {
  tx: number;
  tz: number;
}

export interface OverworldBuilding {
  id: string;
  kind: OverworldBuildingKind;
  label: string;
  tx: number; // top-left grid x
  tz: number; // top-left grid z
  w: number;  // width in tiles
  d: number;  // depth in tiles
  doorTile: TileCoord; // walkable tile directly in front of entrance
  roofHex: number;
  wallHex: number;
  accentHex: number;
}

export interface OverworldProp {
  kind: 'tree' | 'pine' | 'palm' | 'boulder' | 'crystal' | 'lamp' | 'sign' | 'flower' | 'fence' | 'pillar' | 'coil';
  tx: number;
  tz: number;
  scale?: number;
}

export interface OverworldNpc {
  id: string;
  name: string;
  role: 'professor' | 'gym_leader' | 'rival' | 'rocket' | 'trainer' | 'ranger';
  tx: number;
  tz: number;
  facingYaw: number;
  coatHex: number;
  pantsHex: number;
  hairHex: number;
  hatHex?: number;
  dialogue: string;
  challengePokemonId?: number;
}

export interface OverworldZoneMap {
  routeId: number;
  archetype: OverworldBiomeArchetype;
  cols: number;
  rows: number;
  tileSize: number;
  tiles: OverworldTileType[][]; // tiles[tz][tx]
  buildings: OverworldBuilding[];
  props: OverworldProp[];
  npcs: OverworldNpc[];
  spawnTile: TileCoord;
  exitGateTile: TileCoord;
  pokeCenterDoorTile: TileCoord | null;
  pokeMartDoorTile: TileCoord | null;
  gymDoorTile: TileCoord | null;
  tallGrassTiles: TileCoord[];
  itemBallSpots: TileCoord[];
  ambientWildSpots: TileCoord[];
  isWaterLava?: boolean;
  isIceWater?: boolean;
  isAbyssWater?: boolean;
}

export function tileToWorld(tx: number, tz: number): { x: number; z: number } {
  return {
    x: (tx - (OVERWORLD_COLS - 1) / 2) * OVERWORLD_TILE_SIZE,
    z: (tz - (OVERWORLD_ROWS - 1) / 2) * OVERWORLD_TILE_SIZE
  };
}

export function worldToTile(wx: number, wz: number): TileCoord {
  return {
    tx: Math.max(0, Math.min(OVERWORLD_COLS - 1, Math.round(wx / OVERWORLD_TILE_SIZE + (OVERWORLD_COLS - 1) / 2))),
    tz: Math.max(0, Math.min(OVERWORLD_ROWS - 1, Math.round(wz / OVERWORLD_TILE_SIZE + (OVERWORLD_ROWS - 1) / 2)))
  };
}

export function isWalkableTile(tile: OverworldTileType | undefined): boolean {
  if (!tile) return false;
  return (
    tile === 'grass_short' ||
    tile === 'tall_grass' ||
    tile === 'road' ||
    tile === 'plaza' ||
    tile === 'bridge' ||
    tile === 'sand' ||
    tile === 'cave_floor'
  );
}

export function getSurfaceSoundKind(tile: OverworldTileType): 'grass' | 'road' | 'wood' | 'stone' | 'water' {
  if (tile === 'tall_grass' || tile === 'grass_short') return 'grass';
  if (tile === 'bridge') return 'wood';
  if (tile === 'plaza' || tile === 'cave_floor') return 'stone';
  if (tile === 'water') return 'water';
  return 'road';
}

export function getArchetypeForRoute(routeId: number): OverworldBiomeArchetype {
  if (routeId === 1) return 'pallet_village';
  if (routeId === 3) return 'dense_forest';
  if ([4, 8, 12, 17, 19, 22, 27, 28, 30].includes(routeId)) return 'gym_plaza';
  if (routeId === 7 || routeId === 10) return 'river_harbor';
  if ([6, 11, 13, 29].includes(routeId)) return 'mountain_cave';
  if ([14, 16, 18].includes(routeId)) return 'urban_landmark';
  if (routeId === 23) return 'power_plant';
  if (routeId === 24 || routeId === 25) return 'ocean_ice';
  if (routeId === 26) return 'volcano_island';
  if (routeId === 31 || routeId === 32) return 'legendary_shrine';
  return 'town_route';
}

// Deterministic seeded PRNG so every zone's trees/flowers/grass clusters are stable across reloads
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const zoneMapCache = new Map<number, OverworldZoneMap>();

export function getOverworldZoneMap(routeId: number): OverworldZoneMap {
  const cached = zoneMapCache.get(routeId);
  if (cached) return cached;

  const built = buildOverworldZoneMap(routeId);
  zoneMapCache.set(routeId, built);
  return built;
}

function buildOverworldZoneMap(routeId: number): OverworldZoneMap {
  const archetype = getArchetypeForRoute(routeId);
  const route = ROUTES[routeId] || ROUTES[1];
  const rand = mulberry32(routeId * 7919 + 1337);

  const isCave = archetype === 'mountain_cave';
  const isOcean = archetype === 'ocean_ice';
  const isVolcano = archetype === 'volcano_island';
  const isShrine = archetype === 'legendary_shrine';

  const baseGround: OverworldTileType = isCave
    ? 'cave_floor'
    : isOcean
    ? 'sand'
    : isShrine
    ? 'plaza'
    : 'grass_short';

  const borderWall: OverworldTileType = isCave || isVolcano ? 'rock_wall' : isOcean || isShrine ? 'water' : 'tree_wall';

  // Initialize grid
  const tiles: OverworldTileType[][] = Array.from({ length: OVERWORLD_ROWS }, () =>
    Array.from({ length: OVERWORLD_COLS }, () => baseGround)
  );

  const setTile = (tx: number, tz: number, t: OverworldTileType) => {
    if (tx >= 0 && tx < OVERWORLD_COLS && tz >= 0 && tz < OVERWORLD_ROWS) {
      tiles[tz][tx] = t;
    }
  };

  const fillRect = (x0: number, z0: number, w: number, h: number, t: OverworldTileType) => {
    for (let z = z0; z < z0 + h; z++) {
      for (let x = x0; x < x0 + w; x++) {
        setTile(x, z, t);
      }
    }
  };

  // Perimeter border (2 tiles on sides, 1 tile top/bottom)
  for (let x = 0; x < OVERWORLD_COLS; x++) {
    setTile(x, 0, borderWall);
    setTile(x, OVERWORLD_ROWS - 1, borderWall);
  }
  for (let z = 0; z < OVERWORLD_ROWS; z++) {
    setTile(0, z, borderWall);
    setTile(1, z, borderWall);
    setTile(OVERWORLD_COLS - 1, z, borderWall);
    setTile(OVERWORLD_COLS - 2, z, borderWall);
  }

  const buildings: OverworldBuilding[] = [];
  const props: OverworldProp[] = [];

  const placeBuilding = (b: OverworldBuilding, frontTile: OverworldTileType = 'road') => {
    fillRect(b.tx, b.tz, b.w, b.d, 'building');
    // Ensure walkable entry apron directly in front of door
    for (let dx = -1; dx <= 1; dx++) {
      const fx = b.doorTile.tx + dx;
      if (fx >= 2 && fx < OVERWORLD_COLS - 2) {
        setTile(fx, b.doorTile.tz, frontTile);
      }
    }
    buildings.push(b);
  };

  // Carve a walkable road segment (respects existing bridges over water!)
  const carvePath = (x0: number, z0: number, x1: number, z1: number, width = 2, tileType: OverworldTileType = 'road') => {
    let cx = x0;
    let cz = z0;
    const paint = (px: number, pz: number) => {
      for (let ox = 0; ox < width; ox++) {
        const tx = px + ox;
        if (tx < 2 || tx >= OVERWORLD_COLS - 2 || pz < 1 || pz >= OVERWORLD_ROWS - 1) continue;
        const cur = tiles[pz][tx];
        if (cur === 'building') continue;
        tiles[pz][tx] = cur === 'water' || cur === 'bridge' ? 'bridge' : tileType;
      }
    };
    while (cx !== x1) {
      paint(cx, cz);
      cx += cx < x1 ? 1 : -1;
    }
    while (cz !== z1) {
      paint(cx, cz);
      cz += cz < z1 ? 1 : -1;
    }
    paint(x1, z1);
  };

  // Standard entry/exit anchors
  let spawnTile: TileCoord = { tx: 13, tz: 19 };
  let exitGateTile: TileCoord = { tx: 13, tz: 2 };
  let pokeCenterDoorTile: TileCoord | null = null;
  let pokeMartDoorTile: TileCoord | null = null;
  let gymDoorTile: TileCoord | null = null;

  const pokeCenterBuilding = (tx: number, tz: number): OverworldBuilding => {
    const door = { tx: tx + 1, tz: tz + 3 };
    pokeCenterDoorTile = door;
    return {
      id: `pokecenter_${routeId}`,
      kind: 'pokecenter',
      label: 'Centro Pokémon',
      tx,
      tz,
      w: 3,
      d: 3,
      doorTile: door,
      roofHex: 0xdc2626,
      wallHex: 0xf8fafc,
      accentHex: 0xf43f5e
    };
  };

  const pokeMartBuilding = (tx: number, tz: number): OverworldBuilding => {
    const door = { tx: tx + 1, tz: tz + 3 };
    pokeMartDoorTile = door;
    return {
      id: `pokemart_${routeId}`,
      kind: 'pokemart',
      label: 'PokéMart',
      tx,
      tz,
      w: 3,
      d: 3,
      doorTile: door,
      roofHex: 0x2563eb,
      wallHex: 0xf1f5f9,
      accentHex: 0x38bdf8
    };
  };

  // Helper to paint an organic horizontal river with gentle meander
  const paintRiver = (baseZ: number, thickness: number, amp = 1.2) => {
    for (let x = 1; x < OVERWORLD_COLS - 1; x++) {
      const zOff = Math.round(Math.sin(x * 0.28 + routeId) * amp);
      for (let t = 0; t < thickness; t++) {
        setTile(x, baseZ + zOff + t, 'water');
      }
    }
  };

  // Helper to paint tall grass safely without overwriting buildings/roads/water
  const paintTallGrass = (x0: number, z0: number, w: number, h: number) => {
    for (let z = z0; z < z0 + h; z++) {
      for (let x = x0; x < x0 + w; x++) {
        if (x < 2 || x >= OVERWORLD_COLS - 2 || z < 2 || z >= OVERWORLD_ROWS - 2) continue;
        const cur = tiles[z][x];
        if (cur === 'grass_short' || cur === 'cave_floor' || cur === 'sand' || cur === 'plaza') {
          tiles[z][x] = 'tall_grass';
        }
      }
    }
  };

  // ============================================================================
  // BUILD EACH OF THE 11 AUTHENTIC KANTO ARCHETYPES
  // ============================================================================
  if (archetype === 'pallet_village') {
    // South Pallet Town square + scenic brook + North Route 1 tall grass
    paintRiver(11, 2, 0.8);

    // Town plaza
    fillRect(4, 15, 20, 5, 'plaza');

    // Red's House (SW), Blue's House (SE), Oak's Lab (East-mid), Mini Center + Mart
    placeBuilding({
      id: 'reds_house',
      kind: 'house',
      label: 'Casa do Red',
      tx: 4,
      tz: 14,
      w: 3,
      d: 2,
      doorTile: { tx: 5, tz: 16 },
      roofHex: 0xe11d48,
      wallHex: 0xfef3c7,
      accentHex: 0xfbbf24
    }, 'plaza');

    placeBuilding({
      id: 'oaks_lab',
      kind: 'lab',
      label: 'Lab. Prof. Carvalho',
      tx: 19,
      tz: 14,
      w: 4,
      d: 3,
      doorTile: { tx: 20, tz: 17 },
      roofHex: 0xd97706,
      wallHex: 0xfefce8,
      accentHex: 0x38bdf8
    }, 'plaza');

    placeBuilding(pokeCenterBuilding(9, 13), 'plaza');
    placeBuilding(pokeMartBuilding(15, 13), 'plaza');

    // Main dirt road north across wooden bridge to Viridian Gate
    carvePath(13, 19, 13, 2, 2, 'road');
    carvePath(5, 17, 20, 17, 1, 'road');
    // Scenic side branches to tall grass patches
    carvePath(13, 8, 6, 8, 1, 'road');
    carvePath(14, 6, 21, 6, 1, 'road');

    // Lush Route 1 Tall Grass clearings
    paintTallGrass(3, 4, 8, 5);
    paintTallGrass(17, 3, 8, 6);
    paintTallGrass(4, 13, 4, 2);

    // North Route Gate arch
    placeBuilding({
      id: 'gate_pallet',
      kind: 'gate',
      label: 'Saída: Rota 1 → Viridian',
      tx: 12,
      tz: 1,
      w: 4,
      d: 1,
      doorTile: { tx: 13, tz: 2 },
      roofHex: 0x15803d,
      wallHex: 0xd6d3d1,
      accentHex: 0xfacc15
    }, 'road');

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'dense_forest') {
    // Viridian Forest: dense woodland walls, S-curving mossy trail, forest stream + log bridge
    fillRect(2, 2, OVERWORLD_COLS - 4, OVERWORLD_ROWS - 4, 'tree_wall');
    fillRect(4, 3, 20, 16, 'grass_short');

    // Inner forest tree groves creating winding corridors
    fillRect(9, 6, 3, 4, 'tree_wall');
    fillRect(16, 11, 3, 4, 'tree_wall');

    paintRiver(10, 2, 0.7);

    // Winding S-curve trail
    carvePath(13, 19, 7, 15, 2, 'road');
    carvePath(7, 15, 7, 8, 2, 'road');
    carvePath(7, 8, 19, 8, 2, 'road');
    carvePath(19, 8, 13, 2, 2, 'road');

    // Forest Ranger Outpost (Pokémon Center)
    placeBuilding(pokeCenterBuilding(19, 14), 'road');
    carvePath(13, 17, 20, 17, 1, 'road');

    // Abundant tall grass thickets
    paintTallGrass(4, 12, 6, 6);
    paintTallGrass(4, 3, 8, 5);
    paintTallGrass(13, 3, 10, 5);
    paintTallGrass(12, 12, 5, 5);

    placeBuilding({
      id: 'gate_forest',
      kind: 'gate',
      label: 'Saída: Pewter City',
      tx: 12,
      tz: 1,
      w: 4,
      d: 1,
      doorTile: { tx: 13, tz: 2 },
      roofHex: 0x166534,
      wallHex: 0x78350f,
      accentHex: 0xa3e635
    }, 'road');

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'gym_plaza') {
    // Iconic Kanto Gym Town Square: Grand Gym north, Pokémon Center west, PokéMart + House east, fountain/canal
    const gymRoofByRoute: Record<number, number> = {
      4: 0xb45309,  // Brock Rock
      8: 0x0284c7,  // Misty Water
      12: 0xeab308, // Surge Electric
      17: 0x16a34a, // Erika Grass
      19: 0x9333ea, // Sabrina Psychic
      22: 0x7e22ce, // Koga Poison
      27: 0xdc2626, // Blaine Fire
      28: 0x78350f, // Giovanni Ground
      30: 0xf59e0b  // Indigo League Champion
    };
    const gymRoof = gymRoofByRoute[routeId] || 0xf59e0b;

    // Decorative canal with central grand bridge
    paintRiver(10, 2, 0);

    // Grand central stone plaza
    fillRect(8, 5, 12, 14, 'plaza');

    // Grand Pokémon Gym building at north plaza
    const gymDoor = { tx: 13, tz: 6 };
    gymDoorTile = gymDoor;
    placeBuilding({
      id: `gym_${routeId}`,
      kind: 'gym',
      label: route.leaderName ? `Ginásio (${route.leaderName})` : 'Arena da Liga',
      tx: 11,
      tz: 2,
      w: 6,
      d: 4,
      doorTile: gymDoor,
      roofHex: gymRoof,
      wallHex: 0xe2e8f0,
      accentHex: 0xfacc15
    }, 'plaza');

    // West Pokémon Center & East PokéMart
    placeBuilding(pokeCenterBuilding(4, 13), 'plaza');
    placeBuilding(pokeMartBuilding(21, 13), 'plaza');

    // Town Houses flanking north-west & north-east
    placeBuilding({
      id: `gym_house_w_${routeId}`,
      kind: 'house',
      label: 'Residência Local',
      tx: 4,
      tz: 5,
      w: 3,
      d: 2,
      doorTile: { tx: 5, tz: 7 },
      roofHex: 0x475569,
      wallHex: 0xf1f5f9,
      accentHex: gymRoof
    }, 'plaza');

    placeBuilding({
      id: `gym_house_e_${routeId}`,
      kind: 'house',
      label: 'Clube de Treinadores',
      tx: 21,
      tz: 5,
      w: 3,
      d: 2,
      doorTile: { tx: 22, tz: 7 },
      roofHex: 0x0f766e,
      wallHex: 0xf8fafc,
      accentHex: 0x38bdf8
    }, 'plaza');

    // Grand Avenue straight up to Gym + side streets
    carvePath(13, 19, 13, 6, 2, 'road');
    carvePath(5, 16, 22, 16, 1, 'road');
    carvePath(5, 7, 22, 7, 1, 'road');
    // Exit road out east-north
    carvePath(14, 7, 23, 2, 1, 'road');

    // Garden tall-grass beds on edges
    paintTallGrass(3, 8, 5, 2);
    paintTallGrass(20, 8, 5, 2);
    paintTallGrass(3, 17, 5, 2);

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 23, tz: 2 };
  } else if (archetype === 'river_harbor') {
    // Cerulean Nugget Bridge (#7) or Vermilion Harbor (#10): wide sparkling water + iconic bridge/pier
    paintRiver(9, 4, 0.4);

    // Town hub on south bank
    fillRect(4, 14, 20, 5, 'plaza');
    placeBuilding(pokeCenterBuilding(5, 14), 'plaza');
    placeBuilding(pokeMartBuilding(20, 14), 'plaza');
    placeBuilding({
      id: `harbor_house_${routeId}`,
      kind: 'house',
      label: routeId === 7 ? 'Cabana do Bill' : 'Fã-Clube Pokémon',
      tx: 19,
      tz: 3,
      w: 4,
      d: 3,
      doorTile: { tx: 20, tz: 6 },
      roofHex: 0x0ea5e9,
      wallHex: 0xf8fafc,
      accentHex: 0xfacc15
    }, 'road');

    // Wide Nugget Bridge / Harbor Pier spanning the river!
    carvePath(13, 19, 13, 2, 3, 'road');
    carvePath(6, 17, 21, 17, 1, 'road');
    carvePath(6, 6, 21, 6, 1, 'road');

    // Lush riverside tall grass on north cape & southwest
    paintTallGrass(3, 3, 9, 5);
    paintTallGrass(17, 7, 8, 2);
    paintTallGrass(9, 14, 3, 3);

    placeBuilding({
      id: `gate_harbor_${routeId}`,
      kind: 'gate',
      label: routeId === 7 ? 'Cabo de Cerulean' : 'Porto de Vermilion',
      tx: 12,
      tz: 1,
      w: 4,
      d: 1,
      doorTile: { tx: 13, tz: 2 },
      roofHex: 0x0284c7,
      wallHex: 0xe2e8f0,
      accentHex: 0xfacc15
    }, 'road');

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'mountain_cave') {
    // Mt. Moon, Diglett's Cave, Rock Tunnel, Victory Road: rocky cavern + underground spring + crystal clearings
    fillRect(2, 2, OVERWORLD_COLS - 4, OVERWORLD_ROWS - 4, 'rock_wall');
    fillRect(4, 3, 20, 16, 'cave_floor');
    // Rock formations inside cavern
    fillRect(10, 7, 3, 3, 'rock_wall');
    fillRect(17, 12, 3, 3, 'rock_wall');

    paintRiver(11, 2, 0.8);

    carvePath(13, 19, 8, 14, 2, 'road');
    carvePath(8, 14, 8, 6, 2, 'road');
    carvePath(8, 6, 18, 6, 2, 'road');
    carvePath(18, 6, 13, 2, 2, 'road');

    // Expedition Field Center near cave mouth
    placeBuilding(pokeCenterBuilding(19, 15), 'cave_floor');
    carvePath(13, 18, 20, 18, 1, 'road');

    // Cavern encounter patches
    paintTallGrass(4, 13, 5, 5);
    paintTallGrass(4, 3, 6, 4);
    paintTallGrass(14, 3, 8, 4);
    paintTallGrass(11, 13, 5, 4);

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'urban_landmark') {
    // Lavender Tower (#14), Celadon Rocket Casino (#16), Saffron Silph Co (#18)
    fillRect(3, 3, 22, 16, 'plaza');
    paintRiver(12, 2, 0);

    const towerRoof = routeId === 14 ? 0x6b21a8 : routeId === 16 ? 0xe11d48 : 0x0284c7;
    const towerLabel = routeId === 14 ? 'Torre Pokémon' : routeId === 16 ? 'Cassino Rocket' : 'Edifício Silph Co.';
    const landmarkDoor = { tx: 19, tz: 7 };
    if (routeId === 18) gymDoorTile = landmarkDoor;

    placeBuilding({
      id: `tower_${routeId}`,
      kind: 'tower',
      label: towerLabel,
      tx: 17,
      tz: 3,
      w: 5,
      d: 4,
      doorTile: landmarkDoor,
      roofHex: towerRoof,
      wallHex: 0x334155,
      accentHex: 0x38bdf8
    }, 'plaza');

    placeBuilding(pokeCenterBuilding(5, 14), 'plaza');
    placeBuilding(pokeMartBuilding(20, 14), 'plaza');
    placeBuilding({
      id: `urban_house_${routeId}`,
      kind: 'house',
      label: 'Residência Urbana',
      tx: 5,
      tz: 4,
      w: 3,
      d: 2,
      doorTile: { tx: 6, tz: 6 },
      roofHex: 0x475569,
      wallHex: 0xf1f5f9,
      accentHex: 0xfacc15
    }, 'plaza');

    carvePath(13, 19, 13, 2, 2, 'road');
    carvePath(6, 17, 21, 17, 1, 'road');
    carvePath(6, 7, 20, 7, 1, 'road');

    // Urban park tall grass gardens
    paintTallGrass(4, 8, 7, 3);
    paintTallGrass(16, 8, 7, 3);

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'power_plant') {
    fillRect(3, 3, 22, 16, 'grass_short');
    paintRiver(11, 2, 0.6);

    placeBuilding({
      id: 'power_plant_hq',
      kind: 'tower',
      label: 'Usina Elétrica de Kanto',
      tx: 10,
      tz: 3,
      w: 7,
      d: 4,
      doorTile: { tx: 13, tz: 7 },
      roofHex: 0xeab308,
      wallHex: 0x475569,
      accentHex: 0x38bdf8
    }, 'plaza');

    placeBuilding(pokeCenterBuilding(4, 14), 'plaza');

    carvePath(13, 19, 13, 7, 2, 'road');
    carvePath(5, 17, 14, 17, 1, 'road');
    carvePath(14, 7, 23, 2, 1, 'road');

    paintTallGrass(3, 4, 6, 6);
    paintTallGrass(18, 4, 6, 6);
    paintTallGrass(17, 14, 7, 4);

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 23, tz: 2 };
  } else if (archetype === 'ocean_ice') {
    // Sea Routes 19-21 & Seafoam Islands: Open water surrounding connected sand/ice islands via bridges
    fillRect(0, 0, OVERWORLD_COLS, OVERWORLD_ROWS, 'water');
    // South Island
    fillRect(8, 14, 12, 6, 'sand');
    // West Island
    fillRect(3, 5, 8, 7, 'sand');
    // East Island
    fillRect(17, 5, 8, 7, 'sand');
    // North Reef Island
    fillRect(10, 2, 8, 4, 'sand');

    // Bridges connecting all islands
    carvePath(13, 19, 13, 2, 2, 'road');
    carvePath(7, 9, 20, 9, 2, 'road');

    placeBuilding(pokeCenterBuilding(9, 15), 'sand');

    // Shallow surf / glacial encounter patches
    paintTallGrass(4, 6, 6, 4);
    paintTallGrass(18, 6, 6, 4);
    paintTallGrass(11, 3, 6, 2);

    spawnTile = { tx: 13, tz: 19 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'volcano_island') {
    // Cinnabar Island: surrounded by glowing sea/lava channels, Mansion + Fossil Lab + Center
    fillRect(0, 0, OVERWORLD_COLS, OVERWORLD_ROWS, 'water');
    fillRect(3, 2, 22, 18, 'cave_floor');
    paintRiver(11, 2, 0.5);

    placeBuilding({
      id: 'cinnabar_mansion',
      kind: 'tower',
      label: 'Mansão Pokémon',
      tx: 18,
      tz: 3,
      w: 5,
      d: 4,
      doorTile: { tx: 20, tz: 7 },
      roofHex: 0x991b1b,
      wallHex: 0x44403c,
      accentHex: 0xf97316
    }, 'plaza');

    placeBuilding({
      id: 'cinnabar_lab',
      kind: 'lab',
      label: 'Lab. de Fósseis',
      tx: 5,
      tz: 4,
      w: 4,
      d: 3,
      doorTile: { tx: 6, tz: 7 },
      roofHex: 0xea580c,
      wallHex: 0xf5f5f4,
      accentHex: 0xfacc15
    }, 'plaza');

    placeBuilding(pokeCenterBuilding(5, 14), 'plaza');
    placeBuilding(pokeMartBuilding(19, 14), 'plaza');

    carvePath(13, 19, 13, 2, 2, 'road');
    carvePath(6, 17, 20, 17, 1, 'road');
    carvePath(6, 7, 20, 7, 1, 'road');

    paintTallGrass(4, 8, 7, 3);
    paintTallGrass(16, 8, 7, 3);

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  } else if (archetype === 'legendary_shrine') {
    // Floating sanctuary causeway over glowing abyss/ocean leading up to Legendary Altar
    fillRect(0, 0, OVERWORLD_COLS, OVERWORLD_ROWS, 'water');
    fillRect(10, 15, 8, 5, 'plaza');
    fillRect(7, 4, 14, 9, 'plaza');

    carvePath(13, 19, 13, 6, 2, 'road');

    const shrineDoor = { tx: 13, tz: 6 };
    gymDoorTile = shrineDoor;
    placeBuilding({
      id: `shrine_${routeId}`,
      kind: 'shrine',
      label: routeId === 31 ? 'Altar das Aves Lendárias' : 'Santuário Mítico de Mewtwo',
      tx: 11,
      tz: 2,
      w: 6,
      d: 4,
      doorTile: shrineDoor,
      roofHex: routeId === 31 ? 0x0284c7 : 0x7c3aed,
      wallHex: 0x1e293b,
      accentHex: routeId === 31 ? 0xfacc15 : 0xe879f9
    }, 'plaza');

    placeBuilding(pokeCenterBuilding(10, 16), 'plaza');
    carvePath(11, 19, 14, 19, 1, 'road');

    paintTallGrass(8, 7, 4, 5);
    paintTallGrass(16, 7, 4, 5);

    spawnTile = { tx: 13, tz: 19 };
    exitGateTile = { tx: 13, tz: 6 };
  } else {
    // Classic Kanto Town & Route (#2, #5, #9, #15, #20, #21)
    const riverZ = 9 + (routeId % 3);
    paintRiver(riverZ, 2, 0.9);

    // Cozy town corner in south
    fillRect(4, 14, 20, 5, 'plaza');
    placeBuilding(pokeCenterBuilding(5, 14), 'plaza');
    placeBuilding(pokeMartBuilding(20, 14), 'plaza');

    const houseColors = [0xdc2626, 0x0284c7, 0xd97706, 0x16a34a, 0x7c3aed];
    placeBuilding({
      id: `route_house_${routeId}`,
      kind: 'house',
      label: route.cityHub ? `Casa de ${route.cityHub}` : 'Casa da Rota',
      tx: 19,
      tz: 4,
      w: 3,
      d: 2,
      doorTile: { tx: 20, tz: 6 },
      roofHex: houseColors[routeId % houseColors.length],
      wallHex: 0xfef3c7,
      accentHex: 0x38bdf8
    }, 'road');

    // Main road curving gracefully from south to north across bridge
    const bridgeX = 11 + (routeId % 5);
    carvePath(13, 19, bridgeX, 14, 2, 'road');
    carvePath(bridgeX, 14, bridgeX, 6, 2, 'road');
    carvePath(bridgeX, 6, 13, 2, 2, 'road');
    carvePath(6, 17, 21, 17, 1, 'road');
    carvePath(bridgeX, 6, 20, 6, 1, 'road');

    // Generous Tall Grass patches flanking both sides of the route
    paintTallGrass(3, 3, 7, 5);
    paintTallGrass(16, 3, 7, 5);
    paintTallGrass(3, 12, 6, 2);
    paintTallGrass(18, 12, 6, 2);

    placeBuilding({
      id: `gate_route_${routeId}`,
      kind: 'gate',
      label: `Rota #${routeId + 1}`,
      tx: 12,
      tz: 1,
      w: 4,
      d: 1,
      doorTile: { tx: 13, tz: 2 },
      roofHex: 0x15803d,
      wallHex: 0xe2e8f0,
      accentHex: 0xfacc15
    }, 'road');

    spawnTile = { tx: 13, tz: 18 };
    exitGateTile = { tx: 13, tz: 2 };
  }

  // Guarantee spawn & exit gate tiles are always walkable
  if (!isWalkableTile(tiles[spawnTile.tz]?.[spawnTile.tx])) {
    setTile(spawnTile.tx, spawnTile.tz, 'road');
  }
  if (!isWalkableTile(tiles[exitGateTile.tz]?.[exitGateTile.tx])) {
    setTile(exitGateTile.tx, exitGateTile.tz, 'road');
  }

  // Collect all tall grass tiles
  const tallGrassTiles: TileCoord[] = [];
  for (let z = 1; z < OVERWORLD_ROWS - 1; z++) {
    for (let x = 1; x < OVERWORLD_COLS - 1; x++) {
      if (tiles[z][x] === 'tall_grass') {
        tallGrassTiles.push({ tx: x, tz: z });
      }
    }
  }

  // Populate scenic props (trees on tree_wall, boulders/crystals on rock_wall, lamps along roads, flowers in short grass)
  for (let z = 0; z < OVERWORLD_ROWS; z++) {
    for (let x = 0; x < OVERWORLD_COLS; x++) {
      const t = tiles[z][x];
      if (t === 'tree_wall') {
        props.push({
          kind: archetype === 'dense_forest' ? 'pine' : archetype === 'ocean_ice' ? 'palm' : rand() > 0.45 ? 'tree' : 'pine',
          tx: x,
          tz: z,
          scale: 0.85 + rand() * 0.4
        });
      } else if (t === 'rock_wall') {
        props.push({
          kind: isCave && rand() > 0.72 ? 'crystal' : 'boulder',
          tx: x,
          tz: z,
          scale: 0.8 + rand() * 0.5
        });
      } else if (t === 'grass_short' && rand() > 0.88 && (Math.abs(x - spawnTile.tx) > 2 || Math.abs(z - spawnTile.tz) > 2)) {
        props.push({ kind: 'flower', tx: x, tz: z, scale: 0.9 + rand() * 0.35 });
      }
    }
  }

  // Place glowing street lanterns flanking main roads / plazas (light up warmly at dusk & night!)
  for (let z = 4; z <= 17; z += 4) {
    for (let x = 3; x < OVERWORLD_COLS - 3; x++) {
      if (tiles[z][x] === 'road' && tiles[z][x - 1] !== 'road' && tiles[z][x - 1] !== 'building' && tiles[z][x - 1] !== 'water') {
        props.push({
          kind: archetype === 'power_plant' ? 'coil' : isShrine ? 'pillar' : 'lamp',
          tx: x - 1,
          tz: z,
          scale: 1
        });
        break;
      }
    }
  }

  // Place wooden route sign near spawn
  if (tiles[spawnTile.tz - 1]?.[spawnTile.tx + 2] === 'grass_short' || tiles[spawnTile.tz - 1]?.[spawnTile.tx + 2] === 'plaza') {
    props.push({ kind: 'sign', tx: spawnTile.tx + 2, tz: spawnTile.tz - 1, scale: 1 });
  }

  // Place charming white picket fences around Pallet Town & classic town yards
  if (archetype === 'pallet_village' || archetype === 'town_route') {
    const fenceRow = archetype === 'pallet_village' ? 19 : 18;
    for (let fx = 4; fx <= 10; fx++) {
      if (tiles[fenceRow]?.[fx] === 'grass_short' || tiles[fenceRow]?.[fx] === 'plaza') {
        props.push({ kind: 'fence', tx: fx, tz: fenceRow, scale: 1 });
      }
    }
    for (let fx = 17; fx <= 22; fx++) {
      if (tiles[fenceRow]?.[fx] === 'grass_short' || tiles[fenceRow]?.[fx] === 'plaza') {
        props.push({ kind: 'fence', tx: fx, tz: fenceRow, scale: 1 });
      }
    }
  }

  // Populate Lore-Accurate 3D Kanto NPCs (Prof. Carvalho, Rival Blue, 8 Gym Leaders, Rocket Grunts & Route Trainers)
  const npcs: OverworldNpc[] = [];
  const findNearestWalkable = (tx: number, tz: number): TileCoord => {
    if (isWalkableTile(tiles[tz]?.[tx])) return { tx, tz };
    for (let r = 1; r <= 3; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (isWalkableTile(tiles[tz + dz]?.[tx + dx])) return { tx: tx + dx, tz: tz + dz };
        }
      }
    }
    return spawnTile;
  };

  const leaderPalette: Record<number, { coat: number; pants: number; hair: number; quote: string; aceId: number }> = {
    4: { coat: 0x92400e, pants: 0x334155, hair: 0x1c1917, quote: 'Minha defesa é sólida como rocha! Vamos batalhar!', aceId: 95 },
    8: { coat: 0xfacc15, pants: 0x0284c7, hair: 0xea580c, quote: 'Meus Pokémon Aquáticos vão varrer a arena!', aceId: 121 },
    12: { coat: 0x3f6212, pants: 0x1e293b, hair: 0xfde047, quote: 'Ei garoto! Pronto para sentir a alta voltagem?', aceId: 26 },
    17: { coat: 0x16a34a, pants: 0xf472b6, hair: 0x0f172a, quote: 'Que belo dia no jardim... vamos testar seus Pokémon!', aceId: 45 },
    19: { coat: 0xe11d48, pants: 0x1e1b4b, hair: 0x312e81, quote: 'Eu já previ a nossa batalha há três anos...', aceId: 65 },
    22: { coat: 0x6b21a8, pants: 0x1e1b4b, hair: 0x0f172a, quote: 'Fwahahaha! Sinta o veneno secreto da técnica ninja!', aceId: 110 },
    27: { coat: 0xf8fafc, pants: 0x991b1b, hair: 0xe2e8f0, quote: 'Espero que tenha Burn Heal! Vai esquentar aqui!', aceId: 59 },
    28: { coat: 0x18181b, pants: 0x09090b, hair: 0x1c1917, quote: 'O poder supremo do solo e da Equipe Rocket está diante de você.', aceId: 112 },
    30: { coat: 0x1e3a8a, pants: 0x0f172a, hair: 0xdc2626, quote: 'Bem-vindo ao Planalto Índigo! Mostre se é digno do título de Campeão!', aceId: 149 }
  };

  if (routeId === 1) {
    const oakSpot = findNearestWalkable(20, 17);
    npcs.push({
      id: 'prof_oak',
      name: 'Prof. Carvalho',
      role: 'professor',
      tx: oakSpot.tx,
      tz: oakSpot.tz,
      facingYaw: -Math.PI * 0.25,
      coatHex: 0xf8fafc,
      pantsHex: 0x78716c,
      hairHex: 0x94a3b8,
      dialogue: 'Olá, jovem treinador! A grama alta ao norte abriga Pidgey, Rattata e iniciais raros. Cuide bem do seu parceiro!'
    });
    const blueSpot = findNearestWalkable(11, 13);
    npcs.push({
      id: 'rival_blue',
      name: 'Rival Blue',
      role: 'rival',
      tx: blueSpot.tx,
      tz: blueSpot.tz,
      facingYaw: 0,
      coatHex: 0x7c3aed,
      pantsHex: 0x1e293b,
      hairHex: 0x92400e,
      dialogue: 'Cheiro de novato! Meu time já está muito na frente do seu — vamos ver do que você é capaz!',
      challengePokemonId: 16
    });
  } else if (leaderPalette[routeId] && gymDoorTile) {
    const lp = leaderPalette[routeId];
    const spot = findNearestWalkable(gymDoorTile.tx + 2, gymDoorTile.tz);
    npcs.push({
      id: `leader_${routeId}`,
      name: route.leaderName ? `Líder ${route.leaderName}` : 'Campeão da Liga',
      role: 'gym_leader',
      tx: spot.tx,
      tz: spot.tz,
      facingYaw: 0,
      coatHex: lp.coat,
      pantsHex: lp.pants,
      hairHex: lp.hair,
      dialogue: lp.quote,
      challengePokemonId: lp.aceId
    });
  } else if (routeId === 16 || routeId === 18) {
    const rSpot = findNearestWalkable(15, 9);
    npcs.push({
      id: `rocket_${routeId}`,
      name: 'Recruta Rocket',
      role: 'rocket',
      tx: rSpot.tx,
      tz: rSpot.tz,
      facingYaw: 0,
      coatHex: 0x18181b,
      pantsHex: 0x09090b,
      hairHex: 0x334155,
      hatHex: 0x18181b,
      dialogue: 'Ei! Área restrita da Equipe Rocket! Prepare-se para a encrenca!',
      challengePokemonId: route.encounterPool[0]?.pokemonId || 52
    });
  } else {
    // Populate 2-3 iconic Kanto Route Trainers along the path/grass (just like Red/FireRed!)
    const isForest = routeId === 3;
    const isWater = archetype === 'ocean_ice' || archetype === 'river_harbor';
    const isCave = archetype === 'mountain_cave';
    const isCity = archetype === 'urban_landmark' || archetype === 'power_plant';

    const trainerTemplates = isForest
      ? [
          { name: 'Caçador de Insetos Sammy', role: 'ranger' as const, coat: 0x65a30d, hat: 0xd97706, hair: 0x451a03, quote: 'Ei! Meus insetos da Floresta de Viridian são imbatíveis!', dx: -3, dz: -4 },
          { name: 'Caçador de Insetos Rick', role: 'ranger' as const, coat: 0x4d7c0f, hat: 0xb45309, hair: 0x1c1917, quote: 'Você também está procurando um Pikachu raro por aqui?', dx: 4, dz: -8 },
          { name: 'Escoteira Ana', role: 'trainer' as const, coat: 0x16a34a, hat: 0xfacc15, hair: 0x92400e, quote: 'Adoro acampar na floresta! Vamos batalhar!', dx: -4, dz: -11 }
        ]
      : isWater
      ? [
          { name: 'Pescador Ned', role: 'trainer' as const, coat: 0x0284c7, hat: 0x0369a1, hair: 0x334155, quote: 'Acabei de pescar um Pokémon enorme! Quer ver?', dx: -3, dz: -4 },
          { name: 'Nadadora Maria', role: 'trainer' as const, coat: 0x38bdf8, hat: undefined, hair: 0xfacc15, quote: 'A água de Kanto está ótima hoje! Prepare-se!', dx: 4, dz: -9 },
          { name: 'Marinheiro Huey', role: 'trainer' as const, coat: 0x1e3a8a, hat: 0xf8fafc, hair: 0x1e293b, quote: 'Naveguei pelos sete mares antes de chegar aqui!', dx: -2, dz: -13 }
        ]
      : isCave
      ? [
          { name: 'Montanhista Marcos', role: 'trainer' as const, coat: 0x92400e, hat: 0x78350f, hair: 0x1c1917, quote: 'Hahahaha! As pedras desta caverna são minha casa!', dx: -3, dz: -5 },
          { name: 'Super Nerd Miguel', role: 'trainer' as const, coat: 0x7c3aed, hat: undefined, hair: 0x0f172a, quote: 'Encontrei fósseis raros aqui! Ninguém vai tirá-los de mim!', dx: 4, dz: -10 },
          { name: 'Explorador Lucas', role: 'ranger' as const, coat: 0xb45309, hat: 0xf59e0b, hair: 0x451a03, quote: 'Cuidado com os Zubats no escuro! Vamos duelar!', dx: -3, dz: -13 }
        ]
      : isCity
      ? [
          { name: 'Médium / Canalizadora', role: 'trainer' as const, coat: 0x6b21a8, hat: undefined, hair: 0x1e1b4b, quote: 'Sinto uma aura poderosa vindo do seu Pokémon...', dx: -4, dz: -5 },
          { name: 'Motociclista Jax', role: 'rocket' as const, coat: 0x18181b, hat: 0xef4444, hair: 0x334155, quote: 'Ei! Tá olhando o quê?! Vamos resolver isso na batalha!', dx: 4, dz: -9 }
        ]
      : [
          { name: 'Jovem Joey', role: 'trainer' as const, coat: 0xea580c, hat: 0x2563eb, hair: 0x451a03, quote: 'Meu Rattata está no top 1% de todos os Rattatas!', dx: -3, dz: -4 },
          { name: 'Garota Bia', role: 'trainer' as const, coat: 0xec4899, hat: undefined, hair: 0x92400e, quote: 'Nossos olhos se cruzaram! Você sabe a regra: batalha!', dx: 4, dz: -8 },
          { name: 'Treinador Veterano Leo', role: 'trainer' as const, coat: 0x0f766e, hat: 0x14b8a6, hair: 0x1e293b, quote: `Estou treinando duro em ${route.cityHub || 'Kanto'} para a Liga!`, dx: -2, dz: -12 }
        ];

    trainerTemplates.forEach((tpl, idx) => {
      const spot = findNearestWalkable(
        Math.max(3, Math.min(OVERWORLD_COLS - 4, spawnTile.tx + tpl.dx)),
        Math.max(3, Math.min(OVERWORLD_ROWS - 4, spawnTile.tz + tpl.dz))
      );
      const poolIdx = idx % Math.max(1, route.encounterPool.length);
      npcs.push({
        id: `trainer_${routeId}_${idx}`,
        name: tpl.name,
        role: tpl.role,
        tx: spot.tx,
        tz: spot.tz,
        facingYaw: idx % 2 === 0 ? Math.PI * 0.35 : -Math.PI * 0.35,
        coatHex: tpl.coat,
        pantsHex: 0x334155,
        hairHex: tpl.hair,
        hatHex: tpl.hat,
        dialogue: tpl.quote,
        challengePokemonId: route.encounterPool[poolIdx]?.pokemonId
      });
    });
  }

  // Pick 3 walkable Item PokéBall spots along scenic grass edges / roads
  const itemBallSpots: TileCoord[] = [];
  const walkableCandidates: TileCoord[] = [];
  for (let z = 3; z < OVERWORLD_ROWS - 3; z++) {
    for (let x = 3; x < OVERWORLD_COLS - 3; x++) {
      const t = tiles[z][x];
      if ((t === 'grass_short' || t === 'sand' || t === 'cave_floor' || t === 'plaza') && Math.hypot(x - spawnTile.tx, z - spawnTile.tz) > 4) {
        walkableCandidates.push({ tx: x, tz: z });
      }
    }
  }
  for (let i = 0; i < 3 && walkableCandidates.length > 0; i++) {
    const idx = Math.floor(rand() * walkableCandidates.length);
    const chosen = walkableCandidates.splice(idx, 1)[0];
    itemBallSpots.push(chosen);
  }

  // Pick 3 ambient wild Pokémon grass spots spread across the zone
  const ambientWildSpots: TileCoord[] = [];
  if (tallGrassTiles.length > 0) {
    const step = Math.max(1, Math.floor(tallGrassTiles.length / 3));
    for (let i = 0; i < 3; i++) {
      const idx = Math.min(tallGrassTiles.length - 1, Math.floor(i * step + step * 0.4));
      ambientWildSpots.push(tallGrassTiles[idx]);
    }
  }

  return {
    routeId,
    archetype,
    cols: OVERWORLD_COLS,
    rows: OVERWORLD_ROWS,
    tileSize: OVERWORLD_TILE_SIZE,
    tiles,
    buildings,
    props,
    npcs,
    spawnTile,
    exitGateTile,
    pokeCenterDoorTile,
    pokeMartDoorTile,
    gymDoorTile,
    tallGrassTiles,
    itemBallSpots,
    ambientWildSpots,
    isWaterLava: isVolcano,
    isIceWater: routeId === 25,
    isAbyssWater: routeId === 32
  };
}
