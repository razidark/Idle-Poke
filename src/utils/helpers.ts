import { LOCAL_SHINY_GLB_IDS } from '../data/models3dManifest';

const assetBase = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const POKEAPI_SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
const POKEMON_3D_MODELS = 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/refs/heads/main/models/opt';

// Local-first Item Sprites (public/sprites/items/)
export const getItemSprite = (itemSlug: string) => {
  return `${assetBase}sprites/items/${itemSlug}.png`;
};

export const getItemSpriteCdn = (itemSlug: string) => {
  return `${POKEAPI_SPRITES}/items/${itemSlug}.png`;
};

// Local-first 2D Classic Animated Pixel Sprites (Gen 5 Black/White)
export const get2DBattleSprite = (id: number, isShiny: boolean, isBack: boolean) => {
  const back = isBack ? 'back/' : '';
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/animated/${back}${shiny}${id}.gif`;
};

// Local-first 3D Animated Battle Models (Project Pokémon / Showdown 3D GIFs)
export const get3DBattleModel = (id: number, isShiny: boolean, isBack: boolean) => {
  const back = isBack ? 'back/' : '';
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/showdown/${back}${shiny}${id}.gif`;
};

// Local-first High-Resolution 3D CGI Renders (Pokémon HOME 3D Models)
export const get3DHomeModel = (id: number, isShiny = false) => {
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/home/${shiny}${id}.png`;
};

// Local-first True 3D Interactive GLB Model (public/models/regular & shiny)
export const get3DGlbModel = (id: number, isShiny = false): { url: string; hasNativeShiny: boolean } => {
  const clampedId = Math.max(1, Math.min(151, Math.floor(id || 1)));
  if (isShiny && LOCAL_SHINY_GLB_IDS.has(clampedId)) {
    return {
      url: `${assetBase}models/shiny/${clampedId}.glb`,
      hasNativeShiny: true
    };
  }
  return {
    url: `${assetBase}models/regular/${clampedId}.glb`,
    hasNativeShiny: false
  };
};

export const get3DGlbCdnUrl = (id: number, isShiny = false): string => {
  const clampedId = Math.max(1, Math.min(151, Math.floor(id || 1)));
  return `${POKEMON_3D_MODELS}/${isShiny ? 'shiny' : 'regular'}/${clampedId}.glb`;
};

export const getSpriteUrl = (id: number, isShiny: boolean, isBack: boolean, is3D = false) => {
  if (is3D) {
    return get3DBattleModel(id, isShiny, isBack);
  }
  return get2DBattleSprite(id, isShiny, isBack);
};

export const getSprite = (id: number, isShiny = false) => {
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/${shiny}${id}.png`;
};

export const getAnimatedSprite = (id: number, isShiny = false) => {
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/showdown/${shiny}${id}.gif`;
};

export const getOfficialArtwork = (id: number, isShiny = false) => {
  return get3DHomeModel(id, isShiny);
};

export const getIconSprite = (id: number) => {
  return getSprite(id, false);
};

export const getPixelSprite = (id: number, isShiny = false, isBack = false) => {
  const back = isBack ? 'back/' : '';
  const shiny = isShiny ? 'shiny/' : '';
  return `${assetBase}sprites/pokemon/${back}${shiny}${id}.png`;
};

/**
 * Multi-stage resilient local-first -> CDN sprite fallback cascade so no Pokémon sprite ever breaks:
 */
export const handleSpriteError = (
  img: HTMLImageElement,
  pokemonId: number,
  isShiny: boolean,
  isBack: boolean,
  is3D = false
) => {
  const step = Number(img.dataset.fallbackStep || '0');
  const back = isBack ? 'back/' : '';
  const shiny = isShiny ? 'shiny/' : '';
  const cdnShowdown = `${POKEAPI_SPRITES}/pokemon/other/showdown/${back}${shiny}${pokemonId}.gif`;
  const cdnAnimated = `${POKEAPI_SPRITES}/pokemon/versions/generation-v/black-white/animated/${back}${shiny}${pokemonId}.gif`;
  const cdnHome = `${POKEAPI_SPRITES}/pokemon/other/home/${shiny}${pokemonId}.png`;
  const cdnStatic = `${POKEAPI_SPRITES}/pokemon/${shiny}${pokemonId}.png`;

  const candidates = is3D
    ? [
        get3DBattleModel(pokemonId, isShiny, false),
        cdnShowdown,
        get3DHomeModel(pokemonId, isShiny),
        cdnHome,
        get2DBattleSprite(pokemonId, isShiny, isBack),
        cdnAnimated,
        getPixelSprite(pokemonId, isShiny, isBack),
        getSprite(pokemonId, isShiny),
        cdnStatic,
        getSprite(pokemonId, false)
      ]
    : [
        getPixelSprite(pokemonId, isShiny, isBack),
        cdnAnimated,
        get3DBattleModel(pokemonId, isShiny, isBack),
        cdnShowdown,
        getSprite(pokemonId, isShiny),
        cdnStatic,
        get3DHomeModel(pokemonId, isShiny),
        getSprite(pokemonId, false)
      ];

  for (let i = step; i < candidates.length; i++) {
    if (!img.src.endsWith(candidates[i])) {
      img.dataset.fallbackStep = String(i + 1);
      img.src = candidates[i];
      return;
    }
  }
  img.onerror = null;
};
