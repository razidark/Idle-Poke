import { TimeOfDay, WeatherType } from '../types';

export type HorizonFeatureType =
  | 'pallet_meadow'
  | 'viridian_gates'
  | 'viridian_canopy'
  | 'pewter_museum'
  | 'mt_moon_foothills'
  | 'crystal_cavern'
  | 'nugget_bridge'
  | 'cerulean_pool'
  | 'daycare_garden'
  | 'vermilion_harbor'
  | 'diglett_burrows'
  | 'surge_bunker'
  | 'rock_tunnel_gorge'
  | 'lavender_spire'
  | 'celadon_skyline'
  | 'rocket_casino'
  | 'erika_greenhouse'
  | 'silph_dojo'
  | 'sabrina_astral'
  | 'cycling_coast'
  | 'safari_savanna'
  | 'fuchsia_dojo'
  | 'power_plant'
  | 'open_ocean'
  | 'seafoam_glacier'
  | 'cinnabar_ruins'
  | 'blaine_caldera'
  | 'giovanni_citadel'
  | 'victory_gauntlet'
  | 'indigo_colosseum'
  | 'triad_sanctuary'
  | 'cerulean_abyss';

export type FloorPatternType =
  | 'meadow_flowers'
  | 'cobble_path'
  | 'forest_moss'
  | 'boulder_slate'
  | 'crater_gravel'
  | 'moonstone_tile'
  | 'bridge_planks'
  | 'pool_lanes'
  | 'garden_rows'
  | 'harbor_deck'
  | 'sandy_tunnels'
  | 'hazard_grid'
  | 'chasm_stone'
  | 'spirit_tatami'
  | 'metro_asphalt'
  | 'neon_arcade'
  | 'floral_lawn'
  | 'cyber_hex'
  | 'warp_tiles'
  | 'highway_stripes'
  | 'savanna_turf'
  | 'ninja_tatami'
  | 'steel_grate'
  | 'pelagic_waves'
  | 'glacial_ice'
  | 'ash_basalt'
  | 'magma_fissures'
  | 'obsidian_gold'
  | 'torch_pavement'
  | 'champion_marble'
  | 'elemental_runes'
  | 'mew_glyphs';

export type PropStyle3D =
  | 'pine_trees'
  | 'oak_bushes'
  | 'ancient_trees'
  | 'boulders'
  | 'moon_craters'
  | 'moonstone_crystals'
  | 'bridge_lamps'
  | 'diving_pillars'
  | 'flower_hedges'
  | 'harbor_bollards'
  | 'earth_mounds'
  | 'tesla_coils'
  | 'stalagmites'
  | 'soul_obelisks'
  | 'city_monoliths'
  | 'neon_totems'
  | 'cherry_trees'
  | 'silph_pylons'
  | 'psychic_prisms'
  | 'coastal_pylons'
  | 'savanna_palms'
  | 'bamboo_torii'
  | 'turbine_towers'
  | 'coral_spires'
  | 'ice_spires'
  | 'ruin_columns'
  | 'lava_vents'
  | 'rocket_monoliths'
  | 'flame_braziers'
  | 'league_trophies'
  | 'elemental_obelisks'
  | 'genetic_crystals';

export interface RouteVisualTheme {
  routeId: number;
  bgSlug: string;
  sceneLabel: string;
  isIndoor: boolean;
  skyBands2D: [string, string, string, string, string];
  skyTop3D: number;
  skyHorizon3D: number;
  ground2D: [string, string, string]; // top, mid, bot
  path2D: [string, string]; // border, core
  groundInner3D: number;
  groundOuter3D: number;
  ringColor3D: number;
  pedestalBase3D: number;
  pedestalGlow3D: number;
  ambientLight3D: number;
  sunLight3D: number;
  accentHex: string;
  secondaryAccentHex: string;
  horizonFeature: HorizonFeatureType;
  floorPattern: FloorPatternType;
  propStyle3D: PropStyle3D;
  hotspotName: string;
  hotspotIcon: string;
}

// All 32 Kanto Zones have strictly unique backgrounds (sky, horizon architecture, ground pattern, and 3D props)
export const ROUTE_VISUAL_THEMES: Record<number, RouteVisualTheme> = {
  1: {
    routeId: 1,
    bgSlug: 'bg-01-pallet-meadow.jpg',
    sceneLabel: 'Prado Dourado de Pallet',
    isIndoor: false,
    skyBands2D: ['#0369a1', '#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd'],
    skyTop3D: 0x072447,
    skyHorizon3D: 0x1d5f8f,
    ground2D: ['#22c55e', '#16a34a', '#15803d'],
    path2D: ['#d97706', '#f59e0b'],
    groundInner3D: 0x1e7f48,
    groundOuter3D: 0x14532d,
    ringColor3D: 0xfef08a,
    pedestalBase3D: 0x1e293b,
    pedestalGlow3D: 0x4ade80,
    ambientLight3D: 0xe0f2fe,
    sunLight3D: 0xfef08a,
    accentHex: '#4ade80',
    secondaryAccentHex: '#facc15',
    horizonFeature: 'pallet_meadow',
    floorPattern: 'meadow_flowers',
    propStyle3D: 'oak_bushes',
    hotspotName: 'Mochila de Campo',
    hotspotIcon: '🌿'
  },
  2: {
    routeId: 2,
    bgSlug: 'bg-02-viridian-gates.jpg',
    sceneLabel: 'Portões da Academia de Viridian',
    isIndoor: false,
    skyBands2D: ['#0e7490', '#06b6d4', '#22d3ee', '#67e8f9', '#cffafe'],
    skyTop3D: 0x0c2d48,
    skyHorizon3D: 0x145374,
    ground2D: ['#16a34a', '#15803d', '#166534'],
    path2D: ['#78716c', '#a8a29e'],
    groundInner3D: 0x15803d,
    groundOuter3D: 0x0f3f28,
    ringColor3D: 0x38bdf8,
    pedestalBase3D: 0x334155,
    pedestalGlow3D: 0x22d3ee,
    ambientLight3D: 0xdbeafe,
    sunLight3D: 0xfde047,
    accentHex: '#22d3ee',
    secondaryAccentHex: '#a3e635',
    horizonFeature: 'viridian_gates',
    floorPattern: 'cobble_path',
    propStyle3D: 'pine_trees',
    hotspotName: 'Caixa da Academia',
    hotspotIcon: '🏫'
  },
  3: {
    routeId: 3,
    bgSlug: 'bg-03-viridian-forest.jpg',
    sceneLabel: 'Copa Densa de Viridian Forest',
    isIndoor: false,
    skyBands2D: ['#052e16', '#064e3b', '#047857', '#059669', '#10b981'],
    skyTop3D: 0x041f14,
    skyHorizon3D: 0x0b3b24,
    ground2D: ['#14532d', '#064e3b', '#022c22'],
    path2D: ['#713f12', '#854d0e'],
    groundInner3D: 0x0f4c2a,
    groundOuter3D: 0x052e16,
    ringColor3D: 0xa3e635,
    pedestalBase3D: 0x1c1917,
    pedestalGlow3D: 0x84cc16,
    ambientLight3D: 0xdcfce7,
    sunLight3D: 0xbef264,
    accentHex: '#84cc16',
    secondaryAccentHex: '#facc15',
    horizonFeature: 'viridian_canopy',
    floorPattern: 'forest_moss',
    propStyle3D: 'ancient_trees',
    hotspotName: 'Tronco Oco',
    hotspotIcon: '🪲'
  },
  4: {
    routeId: 4,
    bgSlug: 'bg-04-pewter-gym.jpg',
    sceneLabel: 'Arena Rochosa de Pewter (Brock)',
    isIndoor: true,
    skyBands2D: ['#1c1917', '#292524', '#44403c', '#57534e', '#78716c'],
    skyTop3D: 0x141210,
    skyHorizon3D: 0x292524,
    ground2D: ['#57534e', '#44403c', '#292524'],
    path2D: ['#b45309', '#d97706'],
    groundInner3D: 0x44403c,
    groundOuter3D: 0x292524,
    ringColor3D: 0xf59e0b,
    pedestalBase3D: 0x292524,
    pedestalGlow3D: 0xf59e0b,
    ambientLight3D: 0xfef3c7,
    sunLight3D: 0xfbbf24,
    accentHex: '#f59e0b',
    secondaryAccentHex: '#d6d3d1',
    horizonFeature: 'pewter_museum',
    floorPattern: 'boulder_slate',
    propStyle3D: 'boulders',
    hotspotName: 'Fóssil de Pewter',
    hotspotIcon: '🪨'
  },
  5: {
    routeId: 5,
    bgSlug: 'bg-05-route3-foothills.jpg',
    sceneLabel: 'Encosta dos Meteoritos (Rota 3)',
    isIndoor: false,
    skyBands2D: ['#312e81', '#4f46e5', '#6366f1', '#818cf8', '#c7d2fe'],
    skyTop3D: 0x1e1b4b,
    skyHorizon3D: 0x4338ca,
    ground2D: ['#65a30d', '#4d7c0f', '#3f6212'],
    path2D: ['#a16207', '#ca8a04'],
    groundInner3D: 0x4d7c0f,
    groundOuter3D: 0x365314,
    ringColor3D: 0xa5b4fc,
    pedestalBase3D: 0x1e293b,
    pedestalGlow3D: 0x818cf8,
    ambientLight3D: 0xe0e7ff,
    sunLight3D: 0xfde68a,
    accentHex: '#a5b4fc',
    secondaryAccentHex: '#facc15',
    horizonFeature: 'mt_moon_foothills',
    floorPattern: 'crater_gravel',
    propStyle3D: 'moon_craters',
    hotspotName: 'Cratera de Meteorito',
    hotspotIcon: '☄️'
  },
  6: {
    routeId: 6,
    bgSlug: 'bg-06-mt-moon-cavern.jpg',
    sceneLabel: 'Subterrâneo Lunar de Mt. Moon',
    isIndoor: true,
    skyBands2D: ['#090d16', '#111827', '#1e293b', '#312e81', '#4c1d95'],
    skyTop3D: 0x090b18,
    skyHorizon3D: 0x1e1b4b,
    ground2D: ['#334155', '#1e293b', '#0f172a'],
    path2D: ['#7c3aed', '#a78bfa'],
    groundInner3D: 0x334155,
    groundOuter3D: 0x1e293b,
    ringColor3D: 0x67e8f9,
    pedestalBase3D: 0x1e1b4b,
    pedestalGlow3D: 0x38bdf8,
    ambientLight3D: 0xe0e7ff,
    sunLight3D: 0x93c5fd,
    accentHex: '#67e8f9',
    secondaryAccentHex: '#f472b6',
    horizonFeature: 'crystal_cavern',
    floorPattern: 'moonstone_tile',
    propStyle3D: 'moonstone_crystals',
    hotspotName: 'Geodo Lunar',
    hotspotIcon: '🌙'
  },
  7: {
    routeId: 7,
    bgSlug: 'bg-07-nugget-bridge.jpg',
    sceneLabel: 'Ponte Pepita & Cabo Cerulean',
    isIndoor: false,
    skyBands2D: ['#0284c7', '#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'],
    skyTop3D: 0x075985,
    skyHorizon3D: 0x38bdf8,
    ground2D: ['#0d9488', '#0f766e', '#115e59'],
    path2D: ['#b45309', '#f59e0b'],
    groundInner3D: 0x0f766e,
    groundOuter3D: 0x134e4a,
    ringColor3D: 0xfacc15,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0xfacc15,
    ambientLight3D: 0xf0f9ff,
    sunLight3D: 0xfef08a,
    accentHex: '#facc15',
    secondaryAccentHex: '#2dd4bf',
    horizonFeature: 'nugget_bridge',
    floorPattern: 'bridge_planks',
    propStyle3D: 'bridge_lamps',
    hotspotName: 'Pepita Dourada',
    hotspotIcon: '🌉'
  },
  8: {
    routeId: 8,
    bgSlug: 'bg-08-cerulean-pool.jpg',
    sceneLabel: 'Piscina Olímpica de Cerulean (Misty)',
    isIndoor: true,
    skyBands2D: ['#082f49', '#0c4a6e', '#0369a1', '#0284c7', '#0ea5e9'],
    skyTop3D: 0x082f49,
    skyHorizon3D: 0x0284c7,
    ground2D: ['#0ea5e9', '#0284c7', '#0369a1'],
    path2D: ['#f8fafc', '#7dd3fc'],
    groundInner3D: 0x0284c7,
    groundOuter3D: 0x0c4a6e,
    ringColor3D: 0xf8fafc,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0x38bdf8,
    ambientLight3D: 0xe0f2fe,
    sunLight3D: 0x7dd3fc,
    accentHex: '#38bdf8',
    secondaryAccentHex: '#f8fafc',
    horizonFeature: 'cerulean_pool',
    floorPattern: 'pool_lanes',
    propStyle3D: 'diving_pillars',
    hotspotName: 'Boia Cristalina',
    hotspotIcon: '🏊'
  },
  9: {
    routeId: 9,
    bgSlug: 'bg-09-daycare-garden.jpg',
    sceneLabel: 'Jardins da Creche (Rotas 5 & 6)',
    isIndoor: false,
    skyBands2D: ['#0369a1', '#0ea5e9', '#38bdf8', '#93c5fd', '#fce7f3'],
    skyTop3D: 0x0c4a6e,
    skyHorizon3D: 0x38bdf8,
    ground2D: ['#4ade80', '#22c55e', '#16a34a'],
    path2D: ['#ec4899', '#f472b6'],
    groundInner3D: 0x16a34a,
    groundOuter3D: 0x14532d,
    ringColor3D: 0xf472b6,
    pedestalBase3D: 0x3f2e21,
    pedestalGlow3D: 0xf472b6,
    ambientLight3D: 0xfdf2f8,
    sunLight3D: 0xfef08a,
    accentHex: '#f472b6',
    secondaryAccentHex: '#4ade80',
    horizonFeature: 'daycare_garden',
    floorPattern: 'garden_rows',
    propStyle3D: 'flower_hedges',
    hotspotName: 'Canteiro Florido',
    hotspotIcon: '🌷'
  },
  10: {
    routeId: 10,
    bgSlug: 'bg-10-vermilion-harbor.jpg',
    sceneLabel: 'Cais do S.S. Anne (Vermilion)',
    isIndoor: false,
    skyBands2D: ['#1e3a8a', '#2563eb', '#f97316', '#fb923c', '#fde047'],
    skyTop3D: 0x172554,
    skyHorizon3D: 0xc2410c,
    ground2D: ['#0369a1', '#075985', '#0c4a6e'],
    path2D: ['#78350f', '#b45309'],
    groundInner3D: 0x075985,
    groundOuter3D: 0x082f49,
    ringColor3D: 0xfb923c,
    pedestalBase3D: 0x451a03,
    pedestalGlow3D: 0xf97316,
    ambientLight3D: 0xffedd5,
    sunLight3D: 0xfdba74,
    accentHex: '#fb923c',
    secondaryAccentHex: '#38bdf8',
    horizonFeature: 'vermilion_harbor',
    floorPattern: 'harbor_deck',
    propStyle3D: 'harbor_bollards',
    hotspotName: 'Baú do Marinheiro',
    hotspotIcon: '⚓'
  },
  11: {
    routeId: 11,
    bgSlug: 'bg-11-diglett-tunnel.jpg',
    sceneLabel: 'Galeria Escavada dos Digletts',
    isIndoor: true,
    skyBands2D: ['#1c1917', '#27170b', '#451a03', '#713f12', '#854d0e'],
    skyTop3D: 0x1c1208,
    skyHorizon3D: 0x451a03,
    ground2D: ['#92400e', '#78350f', '#451a03'],
    path2D: ['#d97706', '#f59e0b'],
    groundInner3D: 0x78350f,
    groundOuter3D: 0x451a03,
    ringColor3D: 0xfbbf24,
    pedestalBase3D: 0x292524,
    pedestalGlow3D: 0xd97706,
    ambientLight3D: 0xfef3c7,
    sunLight3D: 0xf59e0b,
    accentHex: '#f59e0b',
    secondaryAccentHex: '#a16207',
    horizonFeature: 'diglett_burrows',
    floorPattern: 'sandy_tunnels',
    propStyle3D: 'earth_mounds',
    hotspotName: 'Toca Subterrânea',
    hotspotIcon: '🕳️'
  },
  12: {
    routeId: 12,
    bgSlug: 'bg-12-surge-gym.jpg',
    sceneLabel: 'Base Elétrica de Vermilion (Lt. Surge)',
    isIndoor: true,
    skyBands2D: ['#090d16', '#0f172a', '#1e293b', '#334155', '#475569'],
    skyTop3D: 0x090d16,
    skyHorizon3D: 0x1e293b,
    ground2D: ['#1e293b', '#0f172a', '#090d16'],
    path2D: ['#eab308', '#facc15'],
    groundInner3D: 0x1e293b,
    groundOuter3D: 0x0f172a,
    ringColor3D: 0xfacc15,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0xfacc15,
    ambientLight3D: 0xfef9c3,
    sunLight3D: 0xfef08a,
    accentHex: '#facc15',
    secondaryAccentHex: '#38bdf8',
    horizonFeature: 'surge_bunker',
    floorPattern: 'hazard_grid',
    propStyle3D: 'tesla_coils',
    hotspotName: 'Célula de Voltagem',
    hotspotIcon: '⚡'
  },
  13: {
    routeId: 13,
    bgSlug: 'bg-13-rock-tunnel.jpg',
    sceneLabel: 'Desfiladeiro Escuro (Rock Tunnel)',
    isIndoor: true,
    skyBands2D: ['#020617', '#09090b', '#18181b', '#27272a', '#3f3f46'],
    skyTop3D: 0x050507,
    skyHorizon3D: 0x18181b,
    ground2D: ['#3f3f46', '#27272a', '#18181b'],
    path2D: ['#f97316', '#fb923c'],
    groundInner3D: 0x27272a,
    groundOuter3D: 0x09090b,
    ringColor3D: 0xfb923c,
    pedestalBase3D: 0x18181b,
    pedestalGlow3D: 0xf97316,
    ambientLight3D: 0xd4d4d8,
    sunLight3D: 0xfdba74,
    accentHex: '#fb923c',
    secondaryAccentHex: '#71717a',
    horizonFeature: 'rock_tunnel_gorge',
    floorPattern: 'chasm_stone',
    propStyle3D: 'stalagmites',
    hotspotName: 'Lanterna de Rocha',
    hotspotIcon: '🔦'
  },
  14: {
    routeId: 14,
    bgSlug: 'bg-14-lavender-tower.jpg',
    sceneLabel: 'Torre Espiritual de Lavender',
    isIndoor: true,
    skyBands2D: ['#05020d', '#14082b', '#2e1065', '#4c1d95', '#581c87'],
    skyTop3D: 0x070312,
    skyHorizon3D: 0x2e1065,
    ground2D: ['#2e1065', '#1e1b4b', '#0f0728'],
    path2D: ['#9333ea', '#c084fc'],
    groundInner3D: 0x1e1b4b,
    groundOuter3D: 0x0f0728,
    ringColor3D: 0xc084fc,
    pedestalBase3D: 0x1e1b4b,
    pedestalGlow3D: 0xa855f7,
    ambientLight3D: 0xe9d5ff,
    sunLight3D: 0xc084fc,
    accentHex: '#c084fc',
    secondaryAccentHex: '#f43f5e',
    horizonFeature: 'lavender_spire',
    floorPattern: 'spirit_tatami',
    propStyle3D: 'soul_obelisks',
    hotspotName: 'Relíquia Espiritual',
    hotspotIcon: '🕯️'
  },
  15: {
    routeId: 15,
    bgSlug: 'bg-15-celadon-metropolis.jpg',
    sceneLabel: 'Metrópole Comercial de Celadon',
    isIndoor: false,
    skyBands2D: ['#0f172a', '#1d4ed8', '#3b82f6', '#60a5fa', '#93c5fd'],
    skyTop3D: 0x0f172a,
    skyHorizon3D: 0x1e40af,
    ground2D: ['#475569', '#334155', '#1e293b'],
    path2D: ['#0284c7', '#38bdf8'],
    groundInner3D: 0x334155,
    groundOuter3D: 0x1e293b,
    ringColor3D: 0x38bdf8,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0x38bdf8,
    ambientLight3D: 0xe0f2fe,
    sunLight3D: 0x93c5fd,
    accentHex: '#38bdf8',
    secondaryAccentHex: '#fde047',
    horizonFeature: 'celadon_skyline',
    floorPattern: 'metro_asphalt',
    propStyle3D: 'city_monoliths',
    hotspotName: 'Sacola Departamental',
    hotspotIcon: '🛍️'
  },
  16: {
    routeId: 16,
    bgSlug: 'bg-16-rocket-game-corner.jpg',
    sceneLabel: 'Subsolo Neon do Cassino Rocket',
    isIndoor: true,
    skyBands2D: ['#090212', '#1f0629', '#3b0764', '#701a75', '#831843'],
    skyTop3D: 0x0d0218,
    skyHorizon3D: 0x4a044e,
    ground2D: ['#18181b', '#09090b', '#000000'],
    path2D: ['#db2777', '#f43f5e'],
    groundInner3D: 0x1f122b,
    groundOuter3D: 0x09050f,
    ringColor3D: 0xf43f5e,
    pedestalBase3D: 0x18181b,
    pedestalGlow3D: 0xe879f9,
    ambientLight3D: 0xfce7f3,
    sunLight3D: 0xf472b6,
    accentHex: '#f43f5e',
    secondaryAccentHex: '#e879f9',
    horizonFeature: 'rocket_casino',
    floorPattern: 'neon_arcade',
    propStyle3D: 'neon_totems',
    hotspotName: 'Ficha do Cassino',
    hotspotIcon: '🎰'
  },
  17: {
    routeId: 17,
    bgSlug: 'bg-17-erika-greenhouse.jpg',
    sceneLabel: 'Estufa Real de Celadon (Erika)',
    isIndoor: true,
    skyBands2D: ['#064e3b', '#047857', '#10b981', '#6ee7b7', '#fce7f3'],
    skyTop3D: 0x064e3b,
    skyHorizon3D: 0x10b981,
    ground2D: ['#15803d', '#166534', '#14532d'],
    path2D: ['#ec4899', '#fbcfe8'],
    groundInner3D: 0x15803d,
    groundOuter3D: 0x064e3b,
    ringColor3D: 0xf9a8d4,
    pedestalBase3D: 0x14532d,
    pedestalGlow3D: 0xf472b6,
    ambientLight3D: 0xfdf2f8,
    sunLight3D: 0xfde68a,
    accentHex: '#f472b6',
    secondaryAccentHex: '#34d399',
    horizonFeature: 'erika_greenhouse',
    floorPattern: 'floral_lawn',
    propStyle3D: 'cherry_trees',
    hotspotName: 'Pétala Perfumada',
    hotspotIcon: '🌸'
  },
  18: {
    routeId: 18,
    bgSlug: 'bg-18-silph-co-saffron.jpg',
    sceneLabel: 'Torre Matriz Silph Co. & Dojo',
    isIndoor: true,
    skyBands2D: ['#020617', '#0f172a', '#1e293b', '#0e7490', '#06b6d4'],
    skyTop3D: 0x06101e,
    skyHorizon3D: 0x0e7490,
    ground2D: ['#1e293b', '#0f172a', '#020617'],
    path2D: ['#06b6d4', '#22d3ee'],
    groundInner3D: 0x0f172a,
    groundOuter3D: 0x020617,
    ringColor3D: 0x22d3ee,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0x06b6d4,
    ambientLight3D: 0xcffafe,
    sunLight3D: 0x67e8f9,
    accentHex: '#22d3ee',
    secondaryAccentHex: '#f8fafc',
    horizonFeature: 'silph_dojo',
    floorPattern: 'cyber_hex',
    propStyle3D: 'silph_pylons',
    hotspotName: 'Maleta Silph Co.',
    hotspotIcon: '💼'
  },
  19: {
    routeId: 19,
    bgSlug: 'bg-19-sabrina-astral.jpg',
    sceneLabel: 'Dimensão Psíquica (Sabrina)',
    isIndoor: true,
    skyBands2D: ['#1e1b4b', '#312e81', '#6d28d9', '#a21caf', '#db2777'],
    skyTop3D: 0x170d36,
    skyHorizon3D: 0x86198f,
    ground2D: ['#312e81', '#1e1b4b', '#090d16'],
    path2D: ['#e879f9', '#f0abfc'],
    groundInner3D: 0x3b0764,
    groundOuter3D: 0x1e1b4b,
    ringColor3D: 0xf472b6,
    pedestalBase3D: 0x312e81,
    pedestalGlow3D: 0xe879f9,
    ambientLight3D: 0xfaf5ff,
    sunLight3D: 0xf472b6,
    accentHex: '#e879f9',
    secondaryAccentHex: '#38bdf8',
    horizonFeature: 'sabrina_astral',
    floorPattern: 'warp_tiles',
    propStyle3D: 'psychic_prisms',
    hotspotName: 'Orbe Telepático',
    hotspotIcon: '🔮'
  },
  20: {
    routeId: 20,
    bgSlug: 'bg-20-cycling-road.jpg',
    sceneLabel: 'Ciclovia Elevada ao Entardecer',
    isIndoor: false,
    skyBands2D: ['#311042', '#7c2d12', '#c2410c', '#ea580c', '#fb923c'],
    skyTop3D: 0x2e1035,
    skyHorizon3D: 0xea580c,
    ground2D: ['#334155', '#1e293b', '#0f172a'],
    path2D: ['#facc15', '#fde047'],
    groundInner3D: 0x334155,
    groundOuter3D: 0x0c4a6e,
    ringColor3D: 0xfb923c,
    pedestalBase3D: 0x1e293b,
    pedestalGlow3D: 0xfb923c,
    ambientLight3D: 0xffedd5,
    sunLight3D: 0xf97316,
    accentHex: '#fb923c',
    secondaryAccentHex: '#fef08a',
    horizonFeature: 'cycling_coast',
    floorPattern: 'highway_stripes',
    propStyle3D: 'coastal_pylons',
    hotspotName: 'Ração de Snorlax',
    hotspotIcon: '🚴'
  },
  21: {
    routeId: 21,
    bgSlug: 'bg-21-safari-zone.jpg',
    sceneLabel: 'Reserva Savana (Safari Zone)',
    isIndoor: false,
    skyBands2D: ['#0e7490', '#0284c7', '#38bdf8', '#fde68a', '#fef08a'],
    skyTop3D: 0x0c4a6e,
    skyHorizon3D: 0xd97706,
    ground2D: ['#84cc16', '#65a30d', '#4d7c0f'],
    path2D: ['#b45309', '#f59e0b'],
    groundInner3D: 0x65a30d,
    groundOuter3D: 0x3f6212,
    ringColor3D: 0xfde047,
    pedestalBase3D: 0x451a03,
    pedestalGlow3D: 0xa3e635,
    ambientLight3D: 0xfefce8,
    sunLight3D: 0xfef08a,
    accentHex: '#a3e635',
    secondaryAccentHex: '#f59e0b',
    horizonFeature: 'safari_savanna',
    floorPattern: 'savanna_turf',
    propStyle3D: 'savanna_palms',
    hotspotName: 'Isca do Safári',
    hotspotIcon: '🦓'
  },
  22: {
    routeId: 22,
    bgSlug: 'bg-22-fuchsia-ninja-gym.jpg',
    sceneLabel: 'Dojo Ninja de Fuchsia (Koga)',
    isIndoor: true,
    skyBands2D: ['#0f0720', '#1e1b4b', '#4c1d95', '#6b21a8', '#7e22ce'],
    skyTop3D: 0x130826,
    skyHorizon3D: 0x581c87,
    ground2D: ['#166534', '#14532d', '#052e16'],
    path2D: ['#9333ea', '#c084fc'],
    groundInner3D: 0x1e293b,
    groundOuter3D: 0x052e16,
    ringColor3D: 0xa855f7,
    pedestalBase3D: 0x1e1b4b,
    pedestalGlow3D: 0x4ade80,
    ambientLight3D: 0xdcfce7,
    sunLight3D: 0xc084fc,
    accentHex: '#4ade80',
    secondaryAccentHex: '#a855f7',
    horizonFeature: 'fuchsia_dojo',
    floorPattern: 'ninja_tatami',
    propStyle3D: 'bamboo_torii',
    hotspotName: 'Pergaminho Ninja',
    hotspotIcon: '🥷'
  },
  23: {
    routeId: 23,
    bgSlug: 'bg-23-power-plant.jpg',
    sceneLabel: 'Usina Elétrica Abandonada (Zapdos)',
    isIndoor: false,
    skyBands2D: ['#09090b', '#18181b', '#27272a', '#422006', '#713f12'],
    skyTop3D: 0x0c0e14,
    skyHorizon3D: 0x422006,
    ground2D: ['#334155', '#1e293b', '#0f172a'],
    path2D: ['#facc15', '#fef08a'],
    groundInner3D: 0x334155,
    groundOuter3D: 0x18181b,
    ringColor3D: 0xfef08a,
    pedestalBase3D: 0x18181b,
    pedestalGlow3D: 0xfacc15,
    ambientLight3D: 0xfef08a,
    sunLight3D: 0xfde047,
    accentHex: '#fef08a',
    secondaryAccentHex: '#f97316',
    horizonFeature: 'power_plant',
    floorPattern: 'steel_grate',
    propStyle3D: 'turbine_towers',
    hotspotName: 'Bateria Estática',
    hotspotIcon: '🔋'
  },
  24: {
    routeId: 24,
    bgSlug: 'bg-24-south-ocean.jpg',
    sceneLabel: 'Águas Profundas (Rotas 19-21)',
    isIndoor: false,
    skyBands2D: ['#075985', '#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc'],
    skyTop3D: 0x06395a,
    skyHorizon3D: 0x0ea5e9,
    ground2D: ['#0369a1', '#075985', '#0c4a6e'],
    path2D: ['#38bdf8', '#bae6fd'],
    groundInner3D: 0x0369a1,
    groundOuter3D: 0x082f49,
    ringColor3D: 0x7dd3fc,
    pedestalBase3D: 0x0c4a6e,
    pedestalGlow3D: 0x22d3ee,
    ambientLight3D: 0xe0f2fe,
    sunLight3D: 0xfef08a,
    accentHex: '#7dd3fc',
    secondaryAccentHex: '#f43f5e',
    horizonFeature: 'open_ocean',
    floorPattern: 'pelagic_waves',
    propStyle3D: 'coral_spires',
    hotspotName: 'Pérola Abissal',
    hotspotIcon: '🐚'
  },
  25: {
    routeId: 25,
    bgSlug: 'bg-25-seafoam-glacier.jpg',
    sceneLabel: 'Caverna Glacial Seafoam (Articuno)',
    isIndoor: true,
    skyBands2D: ['#042f2e', '#083344', '#164e63', '#0e7490', '#22d3ee'],
    skyTop3D: 0x042438,
    skyHorizon3D: 0x155e75,
    ground2D: ['#67e8f9', '#22d3ee', '#0891b2'],
    path2D: ['#f8fafc', '#cffafe'],
    groundInner3D: 0x22d3ee,
    groundOuter3D: 0x0e7490,
    ringColor3D: 0xecfeff,
    pedestalBase3D: 0x164e63,
    pedestalGlow3D: 0xa5f3fc,
    ambientLight3D: 0xecfeff,
    sunLight3D: 0x67e8f9,
    accentHex: '#a5f3fc',
    secondaryAccentHex: '#ffffff',
    horizonFeature: 'seafoam_glacier',
    floorPattern: 'glacial_ice',
    propStyle3D: 'ice_spires',
    hotspotName: 'Cristal Glacial',
    hotspotIcon: '❄️'
  },
  26: {
    routeId: 26,
    bgSlug: 'bg-26-cinnabar-manor.jpg',
    sceneLabel: 'Mansão Queimada de Cinnabar',
    isIndoor: false,
    skyBands2D: ['#1c0a06', '#450a0a', '#7f1d1d', '#991b1b', '#b91c1c'],
    skyTop3D: 0x1f0806,
    skyHorizon3D: 0x7f1d1d,
    ground2D: ['#44403c', '#292524', '#1c1917'],
    path2D: ['#dc2626', '#f87171'],
    groundInner3D: 0x3b231e,
    groundOuter3D: 0x1c1917,
    ringColor3D: 0xf87171,
    pedestalBase3D: 0x292524,
    pedestalGlow3D: 0xef4444,
    ambientLight3D: 0xfee2e2,
    sunLight3D: 0xfca5a5,
    accentHex: '#ef4444',
    secondaryAccentHex: '#d6d3d1',
    horizonFeature: 'cinnabar_ruins',
    floorPattern: 'ash_basalt',
    propStyle3D: 'ruin_columns',
    hotspotName: 'Diário de Cinnabar',
    hotspotIcon: '📜'
  },
  27: {
    routeId: 27,
    bgSlug: 'bg-27-blaine-volcano.jpg',
    sceneLabel: 'Caldeira Vulcânica (Líder Blaine)',
    isIndoor: true,
    skyBands2D: ['#180402', '#450a0a', '#9a3412', '#ea580c', '#f97316'],
    skyTop3D: 0x240602,
    skyHorizon3D: 0xc2410c,
    ground2D: ['#451a03', '#292524', '#1c1917'],
    path2D: ['#f97316', '#fde047'],
    groundInner3D: 0x5c1908,
    groundOuter3D: 0x240702,
    ringColor3D: 0xfde047,
    pedestalBase3D: 0x1c1917,
    pedestalGlow3D: 0xf97316,
    ambientLight3D: 0xffedd5,
    sunLight3D: 0xfb923c,
    accentHex: '#f97316',
    secondaryAccentHex: '#fef08a',
    horizonFeature: 'blaine_caldera',
    floorPattern: 'magma_fissures',
    propStyle3D: 'lava_vents',
    hotspotName: 'Fragmento Magma',
    hotspotIcon: '🌋'
  },
  28: {
    routeId: 28,
    bgSlug: 'bg-28-giovanni-citadel.jpg',
    sceneLabel: 'Cidadela Secreta de Viridian (Giovanni)',
    isIndoor: true,
    skyBands2D: ['#09090b', '#18181b', '#27272a', '#451a03', '#78350f'],
    skyTop3D: 0x09090b,
    skyHorizon3D: 0x451a03,
    ground2D: ['#292524', '#1c1917', '#09090b'],
    path2D: ['#d97706', '#facc15'],
    groundInner3D: 0x1c1917,
    groundOuter3D: 0x09090b,
    ringColor3D: 0xfacc15,
    pedestalBase3D: 0x09090b,
    pedestalGlow3D: 0xf59e0b,
    ambientLight3D: 0xfef3c7,
    sunLight3D: 0xfbbf24,
    accentHex: '#f59e0b',
    secondaryAccentHex: '#ef4444',
    horizonFeature: 'giovanni_citadel',
    floorPattern: 'obsidian_gold',
    propStyle3D: 'rocket_monoliths',
    hotspotName: 'Cofre da Equipe Rocket',
    hotspotIcon: '🌍'
  },
  29: {
    routeId: 29,
    bgSlug: 'bg-29-victory-road.jpg',
    sceneLabel: 'Estrada da Vitória (Moltres)',
    isIndoor: true,
    skyBands2D: ['#0f0705', '#2c1209', '#571c0c', '#9a3412', '#b45309'],
    skyTop3D: 0x170906,
    skyHorizon3D: 0x7c2d12,
    ground2D: ['#44403c', '#292524', '#1c1917'],
    path2D: ['#f97316', '#fbbf24'],
    groundInner3D: 0x3b2f2f,
    groundOuter3D: 0x1c1917,
    ringColor3D: 0xf97316,
    pedestalBase3D: 0x292524,
    pedestalGlow3D: 0xfb923c,
    ambientLight3D: 0xffedd5,
    sunLight3D: 0xfbbf24,
    accentHex: '#fb923c',
    secondaryAccentHex: '#facc15',
    horizonFeature: 'victory_gauntlet',
    floorPattern: 'torch_pavement',
    propStyle3D: 'flame_braziers',
    hotspotName: 'Pena Flamejante',
    hotspotIcon: '🔥'
  },
  30: {
    routeId: 30,
    bgSlug: 'bg-30-indigo-plateau.jpg',
    sceneLabel: 'Salão do Campeão (Planalto Índigo)',
    isIndoor: true,
    skyBands2D: ['#040817', '#0f172a', '#1e3a8a', '#312e81', '#4338ca'],
    skyTop3D: 0x060b1c,
    skyHorizon3D: 0x1e3a8a,
    ground2D: ['#1e293b', '#0f172a', '#020617'],
    path2D: ['#facc15', '#fef08a'],
    groundInner3D: 0x1e293b,
    groundOuter3D: 0x090d16,
    ringColor3D: 0xfef08a,
    pedestalBase3D: 0x0f172a,
    pedestalGlow3D: 0xfacc15,
    ambientLight3D: 0xfef9c3,
    sunLight3D: 0xfde047,
    accentHex: '#facc15',
    secondaryAccentHex: '#38bdf8',
    horizonFeature: 'indigo_colosseum',
    floorPattern: 'champion_marble',
    propStyle3D: 'league_trophies',
    hotspotName: 'Troféu da Liga Índigo',
    hotspotIcon: '🏆'
  },
  31: {
    routeId: 31,
    bgSlug: 'bg-31-legendary-birds-altar.jpg',
    sceneLabel: 'Altar Elemental das Aves Lendárias',
    isIndoor: false,
    skyBands2D: ['#0c0a2a', '#1e1b4b', '#0e7490', '#b45309', '#e11d48'],
    skyTop3D: 0x0c0a2a,
    skyHorizon3D: 0x4338ca,
    ground2D: ['#1e1b4b', '#312e81', '#0f172a'],
    path2D: ['#38bdf8', '#facc15'],
    groundInner3D: 0x2e1065,
    groundOuter3D: 0x0f172a,
    ringColor3D: 0x38bdf8,
    pedestalBase3D: 0x1e1b4b,
    pedestalGlow3D: 0xfacc15,
    ambientLight3D: 0xf0f9ff,
    sunLight3D: 0xfef08a,
    accentHex: '#38bdf8',
    secondaryAccentHex: '#f97316',
    horizonFeature: 'triad_sanctuary',
    floorPattern: 'elemental_runes',
    propStyle3D: 'elemental_obelisks',
    hotspotName: 'Pluma Elemental',
    hotspotIcon: '🪶'
  },
  32: {
    routeId: 32,
    bgSlug: 'bg-32-cerulean-cave-mew.jpg',
    sceneLabel: 'Abismo Genético de Cerulean (Mewtwo)',
    isIndoor: true,
    skyBands2D: ['#05010a', '#140326', '#2e064f', '#581c87', '#86198f'],
    skyTop3D: 0x070112,
    skyHorizon3D: 0x4a044e,
    ground2D: ['#2e1065', '#1e1b4b', '#090314'],
    path2D: ['#e879f9', '#f0abfc'],
    groundInner3D: 0x3b0764,
    groundOuter3D: 0x17042e,
    ringColor3D: 0xe879f9,
    pedestalBase3D: 0x1e1b4b,
    pedestalGlow3D: 0xe879f9,
    ambientLight3D: 0xfdf4ff,
    sunLight3D: 0xe879f9,
    accentHex: '#e879f9',
    secondaryAccentHex: '#67e8f9',
    horizonFeature: 'cerulean_abyss',
    floorPattern: 'mew_glyphs',
    propStyle3D: 'genetic_crystals',
    hotspotName: 'Cristal Genético',
    hotspotIcon: '🧬'
  }
};

export function getRouteVisualTheme(routeNumber: number): RouteVisualTheme {
  return ROUTE_VISUAL_THEMES[routeNumber] || ROUTE_VISUAL_THEMES[1];
}

export function getTimeAdjustedSky(
  theme: RouteVisualTheme,
  weather: WeatherType,
  timeOfDay: TimeOfDay | string = 'day'
): {
  skyBands2D: [string, string, string, string, string];
  skyTop3D: number;
  skyHorizon3D: number;
  ambientLight3D: number;
  sunLight3D: number;
} {
  let skyBands2D = [...theme.skyBands2D] as [string, string, string, string, string];
  let skyTop3D = theme.skyTop3D;
  let skyHorizon3D = theme.skyHorizon3D;
  let ambientLight3D = theme.ambientLight3D;
  let sunLight3D = theme.sunLight3D;

  if (!theme.isIndoor) {
    if (timeOfDay === 'dawn') {
      skyBands2D = ['#17153b', '#581c87', '#be185d', '#f43f5e', '#fda4af'];
      skyTop3D = 0x1e1b4b;
      skyHorizon3D = 0xbe185d;
      ambientLight3D = 0xfce7f3;
      sunLight3D = 0xfdba74;
    } else if (timeOfDay === 'dusk') {
      skyBands2D = ['#1e1b4b', '#4c1d95', '#9a3412', '#ea580c', '#fb923c'];
      skyTop3D = 0x170d36;
      skyHorizon3D = 0xc2410c;
      ambientLight3D = 0xffedd5;
      sunLight3D = 0xf97316;
    } else if (timeOfDay === 'night') {
      skyBands2D = ['#020617', '#090d24', '#11183b', '#1e1b4b', '#2e2a6e'];
      skyTop3D = 0x020617;
      skyHorizon3D = 0x0f172a;
      ambientLight3D = 0x93c5fd;
      sunLight3D = 0x60a5fa;
    }
  }

  if (weather === 'Rain' || weather === 'Thunderstorm') {
    skyBands2D = ['#060b16', '#0f172a', '#1e293b', '#334155', '#475569'];
    skyTop3D = 0x060c17;
    skyHorizon3D = 0x16243b;
  } else if (weather === 'Sunny' && timeOfDay !== 'night') {
    sunLight3D = 0xfef08a;
  }

  return { skyBands2D, skyTop3D, skyHorizon3D, ambientLight3D, sunLight3D };
}
