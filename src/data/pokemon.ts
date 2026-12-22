import { BasePokemon, RouteConfig } from '../types';

export const POKEMON_DB: Record<number, BasePokemon> = {
  1: { id: 1, name: 'Bulbasaur', types: ["Grass","Poison"], baseHp: 45, baseAttack: 49, baseDefense: 49, catchRate: 45, evolutionLevel: 16, evolvesTo: 2, learnset: [{"level":1,"moveId":"tackle"},{"level":5,"moveId":"growl"},{"level":13,"moveId":"vine_whip"},{"level":20,"moveId":"giga_drain"},{"level":27,"moveId":"razor_leaf"},{"level":36,"moveId":"sludge_bomb"},{"level":48,"moveId":"solar_beam"}] },
  2: { id: 2, name: 'Ivysaur', types: ["Grass","Poison"], baseHp: 60, baseAttack: 62, baseDefense: 63, catchRate: 45, evolutionLevel: 32, evolvesTo: 3, learnset: [{"level":1,"moveId":"tackle"},{"level":5,"moveId":"growl"},{"level":13,"moveId":"vine_whip"},{"level":22,"moveId":"giga_drain"},{"level":30,"moveId":"razor_leaf"},{"level":40,"moveId":"sludge_bomb"},{"level":54,"moveId":"solar_beam"}] },
  3: { id: 3, name: 'Venusaur', types: ["Grass","Poison"], baseHp: 80, baseAttack: 82, baseDefense: 83, catchRate: 45, learnset: [{"level":1,"moveId":"vine_whip"},{"level":1,"moveId":"growl"},{"level":1,"moveId":"giga_drain"},{"level":30,"moveId":"razor_leaf"},{"level":42,"moveId":"sludge_bomb"},{"level":65,"moveId":"solar_beam"}] },
  4: { id: 4, name: 'Charmander', types: ["Fire"], baseHp: 39, baseAttack: 52, baseDefense: 43, catchRate: 45, evolutionLevel: 16, evolvesTo: 5, learnset: [{"level":1,"moveId":"scratch"},{"level":5,"moveId":"growl"},{"level":9,"moveId":"ember"},{"level":24,"moveId":"slash"},{"level":38,"moveId":"flamethrower"},{"level":48,"moveId":"fire_blast"}] },
  5: { id: 5, name: 'Charmeleon', types: ["Fire"], baseHp: 58, baseAttack: 64, baseDefense: 58, catchRate: 45, evolutionLevel: 36, evolvesTo: 6, learnset: [{"level":1,"moveId":"scratch"},{"level":1,"moveId":"growl"},{"level":1,"moveId":"ember"},{"level":26,"moveId":"slash"},{"level":42,"moveId":"flamethrower"},{"level":52,"moveId":"fire_blast"}] },
  6: { id: 6, name: 'Charizard', types: ["Fire","Flying"], baseHp: 78, baseAttack: 84, baseDefense: 78, catchRate: 45, learnset: [{"level":1,"moveId":"scratch"},{"level":1,"moveId":"growl"},{"level":1,"moveId":"ember"},{"level":36,"moveId":"wing_attack"},{"level":42,"moveId":"dragon_claw"},{"level":46,"moveId":"flamethrower"},{"level":58,"moveId":"flare_blitz"}] },
  7: { id: 7, name: 'Squirtle', types: ["Water"], baseHp: 44, baseAttack: 48, baseDefense: 65, catchRate: 45, evolutionLevel: 16, evolvesTo: 8, learnset: [{"level":1,"moveId":"tackle"},{"level":5,"moveId":"tail_whip"},{"level":15,"moveId":"water_gun"},{"level":20,"moveId":"bubble_beam"},{"level":24,"moveId":"bite"},{"level":42,"moveId":"hydro_pump"}] },
  8: { id: 8, name: 'Wartortle', types: ["Water"], baseHp: 59, baseAttack: 63, baseDefense: 80, catchRate: 45, evolutionLevel: 36, evolvesTo: 9, learnset: [{"level":1,"moveId":"tackle"},{"level":15,"moveId":"water_gun"},{"level":22,"moveId":"bubble_beam"},{"level":28,"moveId":"bite"},{"level":47,"moveId":"hydro_pump"}] },
  9: { id: 9, name: 'Blastoise', types: ["Water"], baseHp: 79, baseAttack: 83, baseDefense: 100, catchRate: 45, learnset: [{"level":1,"moveId":"water_gun"},{"level":1,"moveId":"bubble_beam"},{"level":24,"moveId":"bite"},{"level":38,"moveId":"surf"},{"level":52,"moveId":"hydro_pump"}] },
  10: { id: 10, name: 'Caterpie', types: ["Bug"], baseHp: 45, baseAttack: 30, baseDefense: 35, catchRate: 255, evolutionLevel: 7, evolvesTo: 11, learnset: [{"level":1,"moveId":"tackle"},{"level":5,"moveId":"bug_bite"}] },
  11: { id: 11, name: 'Metapod', types: ["Bug"], baseHp: 50, baseAttack: 20, baseDefense: 55, catchRate: 120, evolutionLevel: 10, evolvesTo: 12, learnset: [{"level":1,"moveId":"tackle"},{"level":7,"moveId":"iron_defense"}] },
  12: { id: 12, name: 'Butterfree', types: ["Bug","Flying"], baseHp: 60, baseAttack: 45, baseDefense: 50, catchRate: 45, learnset: [{"level":1,"moveId":"gust"},{"level":14,"moveId":"confusion"},{"level":22,"moveId":"hypnosis"},{"level":28,"moveId":"psychic"}] },
  13: { id: 13, name: 'Weedle', types: ["Bug","Poison"], baseHp: 40, baseAttack: 35, baseDefense: 30, catchRate: 255, evolutionLevel: 7, evolvesTo: 14, learnset: [{"level":1,"moveId":"poison_sting"},{"level":5,"moveId":"bug_bite"}] },
  14: { id: 14, name: 'Kakuna', types: ["Bug","Poison"], baseHp: 45, baseAttack: 25, baseDefense: 50, catchRate: 120, evolutionLevel: 10, evolvesTo: 15, learnset: [{"level":1,"moveId":"poison_sting"},{"level":7,"moveId":"iron_defense"}] },
  15: { id: 15, name: 'Beedrill', types: ["Bug","Poison"], baseHp: 65, baseAttack: 90, baseDefense: 40, catchRate: 45, learnset: [{"level":1,"moveId":"poison_sting"},{"level":18,"moveId":"pin_missile"},{"level":26,"moveId":"x_scissor"},{"level":36,"moveId":"sludge_bomb"}] },
  16: { id: 16, name: 'Pidgey', types: ["Normal","Flying"], baseHp: 40, baseAttack: 45, baseDefense: 40, catchRate: 255, evolutionLevel: 18, evolvesTo: 17, learnset: [{"level":1,"moveId":"tackle"},{"level":9,"moveId":"gust"},{"level":15,"moveId":"quick_attack"},{"level":28,"moveId":"wing_attack"}] },
  17: { id: 17, name: 'Pidgeotto', types: ["Normal","Flying"], baseHp: 63, baseAttack: 60, baseDefense: 55, catchRate: 120, evolutionLevel: 36, evolvesTo: 18, learnset: [{"level":1,"moveId":"gust"},{"level":15,"moveId":"quick_attack"},{"level":31,"moveId":"wing_attack"}] },
  18: { id: 18, name: 'Pidgeot', types: ["Normal","Flying"], baseHp: 83, baseAttack: 80, baseDefense: 75, catchRate: 45, learnset: [{"level":1,"moveId":"gust"},{"level":15,"moveId":"quick_attack"},{"level":31,"moveId":"wing_attack"},{"level":50,"moveId":"hyper_beam"}] },
  19: { id: 19, name: 'Rattata', types: ["Normal"], baseHp: 30, baseAttack: 56, baseDefense: 35, catchRate: 255, evolutionLevel: 20, evolvesTo: 20, learnset: [{"level":1,"moveId":"tackle"},{"level":7,"moveId":"quick_attack"},{"level":14,"moveId":"bite"},{"level":26,"moveId":"double_edge"}] },
  20: { id: 20, name: 'Raticate', types: ["Normal"], baseHp: 55, baseAttack: 81, baseDefense: 60, catchRate: 127, learnset: [{"level":1,"moveId":"quick_attack"},{"level":14,"moveId":"bite"},{"level":24,"moveId":"crunch"},{"level":34,"moveId":"double_edge"}] },
  21: { id: 21, name: 'Spearow', types: ["Normal","Flying"], baseHp: 40, baseAttack: 60, baseDefense: 30, catchRate: 255, evolutionLevel: 20, evolvesTo: 22, learnset: [{"level":1,"moveId":"peck"},{"level":16,"moveId":"wing_attack"}] },
  22: { id: 22, name: 'Fearow', types: ["Normal","Flying"], baseHp: 65, baseAttack: 90, baseDefense: 65, catchRate: 90, learnset: [{"level":1,"moveId":"peck"},{"level":25,"moveId":"wing_attack"},{"level":40,"moveId":"double_edge"}] },
  23: { id: 23, name: 'Ekans', types: ["Poison"], baseHp: 35, baseAttack: 60, baseDefense: 44, catchRate: 255, evolutionLevel: 22, evolvesTo: 24, learnset: [{"level":1,"moveId":"poison_sting"},{"level":17,"moveId":"bite"},{"level":28,"moveId":"sludge_bomb"}] },
  24: { id: 24, name: 'Arbok', types: ["Poison"], baseHp: 60, baseAttack: 95, baseDefense: 69, catchRate: 90, learnset: [{"level":1,"moveId":"poison_sting"},{"level":17,"moveId":"bite"},{"level":28,"moveId":"crunch"},{"level":36,"moveId":"sludge_bomb"}] },
  25: { id: 25, name: 'Pikachu', types: ["Electric"], baseHp: 35, baseAttack: 55, baseDefense: 40, catchRate: 190, evolvesTo: 26, evolutionItem: 'thunderStone', learnset: [{"level":1,"moveId":"thunder_shock"},{"level":11,"moveId":"quick_attack"},{"level":26,"moveId":"thunderbolt"},{"level":34,"moveId":"iron_tail"},{"level":43,"moveId":"thunder"},{"level":52,"moveId":"volt_tackle"}] },
  26: { id: 26, name: 'Raichu', types: ["Electric"], baseHp: 60, baseAttack: 90, baseDefense: 55, catchRate: 75, learnset: [{"level":1,"moveId":"thunder_shock"},{"level":1,"moveId":"thunderbolt"},{"level":32,"moveId":"brick_break"},{"level":45,"moveId":"thunder"},{"level":55,"moveId":"volt_tackle"}] },
  27: { id: 27, name: 'Sandshrew', types: ["Ground"], baseHp: 50, baseAttack: 75, baseDefense: 85, catchRate: 255, evolutionLevel: 22, evolvesTo: 28, learnset: [{"level":1,"moveId":"scratch"},{"level":14,"moveId":"dig"},{"level":20,"moveId":"slash"},{"level":28,"moveId":"earthquake"}] },
  28: { id: 28, name: 'Sandslash', types: ["Ground"], baseHp: 75, baseAttack: 100, baseDefense: 110, catchRate: 90, learnset: [{"level":1,"moveId":"scratch"},{"level":18,"moveId":"dig"},{"level":24,"moveId":"slash"},{"level":32,"moveId":"earthquake"},{"level":42,"moveId":"swords_dance"}] },
  29: { id: 29, name: 'Nidoran♀', types: ["Poison"], baseHp: 55, baseAttack: 47, baseDefense: 52, catchRate: 235, evolutionLevel: 16, evolvesTo: 30, learnset: [{"level":1,"moveId":"tackle"},{"level":8,"moveId":"scratch"},{"level":14,"moveId":"poison_sting"},{"level":29,"moveId":"bite"}] },
  30: { id: 30, name: 'Nidorina', types: ["Poison"], baseHp: 70, baseAttack: 62, baseDefense: 67, catchRate: 120, evolvesTo: 31, evolutionItem: 'moonStone', learnset: [{"level":1,"moveId":"scratch"},{"level":1,"moveId":"tackle"},{"level":14,"moveId":"poison_sting"},{"level":26,"moveId":"crunch"},{"level":34,"moveId":"sludge_bomb"}] },
  31: { id: 31, name: 'Nidoqueen', types: ["Poison","Ground"], baseHp: 90, baseAttack: 92, baseDefense: 87, catchRate: 45, learnset: [{"level":1,"moveId":"scratch"},{"level":14,"moveId":"poison_sting"},{"level":28,"moveId":"sludge_bomb"},{"level":35,"moveId":"earthquake"}] },
  32: { id: 32, name: 'Nidoran♂', types: ["Poison"], baseHp: 46, baseAttack: 57, baseDefense: 40, catchRate: 235, evolutionLevel: 16, evolvesTo: 33, learnset: [{"level":1,"moveId":"tackle"},{"level":14,"moveId":"poison_sting"},{"level":24,"moveId":"toxic"}] },
  33: { id: 33, name: 'Nidorino', types: ["Poison"], baseHp: 61, baseAttack: 72, baseDefense: 57, catchRate: 120, evolvesTo: 34, evolutionItem: 'moonStone', learnset: [{"level":1,"moveId":"tackle"},{"level":14,"moveId":"poison_sting"},{"level":28,"moveId":"sludge_bomb"}] },
  34: { id: 34, name: 'Nidoking', types: ["Poison","Ground"], baseHp: 81, baseAttack: 102, baseDefense: 77, catchRate: 45, learnset: [{"level":1,"moveId":"tackle"},{"level":1,"moveId":"poison_sting"},{"level":30,"moveId":"sludge_bomb"},{"level":35,"moveId":"earthquake"}] },
  35: { id: 35, name: 'Clefairy', types: ["Fairy"], baseHp: 70, baseAttack: 45, baseDefense: 48, catchRate: 150, evolvesTo: 36, evolutionItem: 'moonStone', learnset: [{"level":1,"moveId":"tackle"},{"level":12,"moveId":"fairy_wind"},{"level":30,"moveId":"psychic"},{"level":36,"moveId":"moonblast"}] },
  36: { id: 36, name: 'Clefable', types: ["Fairy"], baseHp: 95, baseAttack: 70, baseDefense: 73, catchRate: 25, learnset: [{"level":1,"moveId":"fairy_wind"},{"level":30,"moveId":"psychic"},{"level":38,"moveId":"moonblast"},{"level":46,"moveId":"calm_mind"}] },
  37: { id: 37, name: 'Vulpix', types: ["Fire"], baseHp: 38, baseAttack: 41, baseDefense: 40, catchRate: 190, evolvesTo: 38, evolutionItem: 'fireStone', learnset: [{"level":1,"moveId":"ember"},{"level":16,"moveId":"quick_attack"},{"level":35,"moveId":"flamethrower"}] },
  38: { id: 38, name: 'Ninetales', types: ["Fire"], baseHp: 73, baseAttack: 76, baseDefense: 75, catchRate: 75, learnset: [{"level":1,"moveId":"ember"},{"level":35,"moveId":"flamethrower"},{"level":45,"moveId":"fire_blast"}] },
  39: { id: 39, name: 'Jigglypuff', types: ["Normal","Fairy"], baseHp: 115, baseAttack: 45, baseDefense: 20, catchRate: 170, evolvesTo: 40, evolutionItem: 'moonStone', learnset: [{"level":1,"moveId":"tackle"},{"level":12,"moveId":"fairy_wind"},{"level":32,"moveId":"double_edge"}] },
  40: { id: 40, name: 'Wigglytuff', types: ["Normal","Fairy"], baseHp: 140, baseAttack: 70, baseDefense: 45, catchRate: 50, learnset: [{"level":1,"moveId":"fairy_wind"},{"level":28,"moveId":"moonblast"},{"level":35,"moveId":"hyper_beam"}] },
  41: { id: 41, name: 'Zubat', types: ["Poison","Flying"], baseHp: 40, baseAttack: 45, baseDefense: 35, catchRate: 255, evolutionLevel: 22, evolvesTo: 42, learnset: [{"level":1,"moveId":"bite"},{"level":15,"moveId":"poison_sting"},{"level":28,"moveId":"wing_attack"}] },
  42: { id: 42, name: 'Golbat', types: ["Poison","Flying"], baseHp: 75, baseAttack: 80, baseDefense: 70, catchRate: 90, learnset: [{"level":1,"moveId":"bite"},{"level":26,"moveId":"sludge_bomb"},{"level":32,"moveId":"wing_attack"}] },
  43: { id: 43, name: 'Oddish', types: ["Grass","Poison"], baseHp: 45, baseAttack: 50, baseDefense: 55, catchRate: 255, evolutionLevel: 21, evolvesTo: 44, learnset: [{"level":1,"moveId":"vine_whip"},{"level":16,"moveId":"giga_drain"},{"level":24,"moveId":"razor_leaf"},{"level":46,"moveId":"solar_beam"}] },
  44: { id: 44, name: 'Gloom', types: ["Grass","Poison"], baseHp: 60, baseAttack: 65, baseDefense: 70, catchRate: 120, evolvesTo: 45, evolutionItem: 'leafStone', learnset: [{"level":1,"moveId":"giga_drain"},{"level":26,"moveId":"razor_leaf"},{"level":36,"moveId":"sludge_bomb"},{"level":52,"moveId":"solar_beam"}] },
  45: { id: 45, name: 'Vileplume', types: ["Grass","Poison"], baseHp: 75, baseAttack: 80, baseDefense: 85, catchRate: 45, learnset: [{"level":1,"moveId":"razor_leaf"},{"level":28,"moveId":"giga_drain"},{"level":38,"moveId":"sludge_bomb"},{"level":50,"moveId":"solar_beam"}] },
  46: { id: 46, name: 'Paras', types: ["Bug","Grass"], baseHp: 35, baseAttack: 70, baseDefense: 55, catchRate: 190, evolutionLevel: 24, evolvesTo: 47, learnset: [{"level":1,"moveId":"scratch"},{"level":14,"moveId":"bug_bite"},{"level":20,"moveId":"razor_leaf"}] },
  47: { id: 47, name: 'Parasect', types: ["Bug","Grass"], baseHp: 60, baseAttack: 95, baseDefense: 80, catchRate: 75, learnset: [{"level":1,"moveId":"scratch"},{"level":18,"moveId":"giga_drain"},{"level":24,"moveId":"razor_leaf"},{"level":32,"moveId":"x_scissor"}] },
  48: { id: 48, name: 'Venonat', types: ["Bug","Poison"], baseHp: 60, baseAttack: 55, baseDefense: 50, catchRate: 190, evolutionLevel: 31, evolvesTo: 49, learnset: [{"level":1,"moveId":"tackle"},{"level":14,"moveId":"confusion"},{"level":24,"moveId":"bug_bite"},{"level":35,"moveId":"psychic"}] },
  49: { id: 49, name: 'Venomoth', types: ["Bug","Poison"], baseHp: 70, baseAttack: 65, baseDefense: 60, catchRate: 75, learnset: [{"level":1,"moveId":"confusion"},{"level":26,"moveId":"sludge_bomb"},{"level":38,"moveId":"psychic"}] },
  50: { id: 50, name: 'Diglett', types: ["Ground"], baseHp: 10, baseAttack: 55, baseDefense: 25, catchRate: 255, evolutionLevel: 26, evolvesTo: 51, learnset: [{"level":1,"moveId":"scratch"},{"level":18,"moveId":"dig"},{"level":32,"moveId":"earthquake"}] },
  51: { id: 51, name: 'Dugtrio', types: ["Ground"], baseHp: 35, baseAttack: 100, baseDefense: 50, catchRate: 50, learnset: [{"level":1,"moveId":"scratch"},{"level":22,"moveId":"dig"},{"level":28,"moveId":"slash"},{"level":35,"moveId":"earthquake"}] },
  52: { id: 52, name: 'Meowth', types: ["Normal"], baseHp: 40, baseAttack: 45, baseDefense: 35, catchRate: 255, evolutionLevel: 28, evolvesTo: 53, learnset: [{"level":1,"moveId":"scratch"},{"level":12,"moveId":"bite"},{"level":22,"moveId":"slash"}] },
  53: { id: 53, name: 'Persian', types: ["Normal"], baseHp: 65, baseAttack: 70, baseDefense: 60, catchRate: 90, learnset: [{"level":1,"moveId":"scratch"},{"level":1,"moveId":"bite"},{"level":26,"moveId":"slash"},{"level":36,"moveId":"night_slash"}] },
  54: { id: 54, name: 'Psyduck', types: ["Water"], baseHp: 50, baseAttack: 52, baseDefense: 48, catchRate: 190, evolutionLevel: 33, evolvesTo: 55, learnset: [{"level":1,"moveId":"scratch"},{"level":14,"moveId":"confusion"},{"level":18,"moveId":"water_gun"},{"level":36,"moveId":"psychic"}] },
  55: { id: 55, name: 'Golduck', types: ["Water"], baseHp: 80, baseAttack: 82, baseDefense: 78, catchRate: 75, learnset: [{"level":1,"moveId":"water_gun"},{"level":28,"moveId":"bubble_beam"},{"level":36,"moveId":"psychic"},{"level":48,"moveId":"hydro_pump"}] },
  56: { id: 56, name: 'Mankey', types: ["Fighting"], baseHp: 40, baseAttack: 80, baseDefense: 35, catchRate: 190, evolutionLevel: 28, evolvesTo: 57, learnset: [{"level":1,"moveId":"scratch"},{"level":15,"moveId":"karate_chop"},{"level":26,"moveId":"cross_chop"}] },
  57: { id: 57, name: 'Primeape', types: ["Fighting"], baseHp: 65, baseAttack: 105, baseDefense: 60, catchRate: 75, learnset: [{"level":1,"moveId":"scratch"},{"level":15,"moveId":"karate_chop"},{"level":30,"moveId":"cross_chop"},{"level":38,"moveId":"brick_break"}] },
  58: { id: 58, name: 'Growlithe', types: ["Fire"], baseHp: 55, baseAttack: 70, baseDefense: 45, catchRate: 190, evolvesTo: 59, evolutionItem: 'fireStone', learnset: [{"level":1,"moveId":"bite"},{"level":18,"moveId":"ember"},{"level":32,"moveId":"crunch"},{"level":42,"moveId":"flamethrower"}] },
  59: { id: 59, name: 'Arcanine', types: ["Fire"], baseHp: 90, baseAttack: 110, baseDefense: 80, catchRate: 75, learnset: [{"level":1,"moveId":"ember"},{"level":28,"moveId":"crunch"},{"level":35,"moveId":"flamethrower"},{"level":46,"moveId":"flare_blitz"},{"level":54,"moveId":"hyper_beam"}] },
  60: { id: 60, name: 'Poliwag', types: ["Water"], baseHp: 40, baseAttack: 50, baseDefense: 40, catchRate: 255, evolutionLevel: 25, evolvesTo: 61, learnset: [{"level":1,"moveId":"water_gun"},{"level":16,"moveId":"hypnosis"},{"level":22,"moveId":"bubble_beam"}] },
  61: { id: 61, name: 'Poliwhirl', types: ["Water"], baseHp: 65, baseAttack: 65, baseDefense: 65, catchRate: 120, evolvesTo: 62, evolutionItem: 'waterStone', learnset: [{"level":1,"moveId":"water_gun"},{"level":20,"moveId":"hypnosis"},{"level":26,"moveId":"bubble_beam"},{"level":34,"moveId":"surf"}] },
  62: { id: 62, name: 'Poliwrath', types: ["Water","Fighting"], baseHp: 90, baseAttack: 95, baseDefense: 95, catchRate: 45, learnset: [{"level":1,"moveId":"water_gun"},{"level":28,"moveId":"brick_break"},{"level":35,"moveId":"hydro_pump"},{"level":44,"moveId":"cross_chop"}] },
  63: { id: 63, name: 'Abra', types: ["Psychic"], baseHp: 25, baseAttack: 20, baseDefense: 15, catchRate: 200, evolutionLevel: 16, evolvesTo: 64, learnset: [{"level":1,"moveId":"confusion"},{"level":16,"moveId":"psychic"}] },
  64: { id: 64, name: 'Kadabra', types: ["Psychic"], baseHp: 40, baseAttack: 35, baseDefense: 30, catchRate: 100, evolutionLevel: 40, evolvesTo: 65, learnset: [{"level":1,"moveId":"confusion"},{"level":18,"moveId":"psychic"},{"level":30,"moveId":"calm_mind"}] },
  65: { id: 65, name: 'Alakazam', types: ["Psychic"], baseHp: 55, baseAttack: 50, baseDefense: 45, catchRate: 50, learnset: [{"level":1,"moveId":"psychic"},{"level":32,"moveId":"calm_mind"},{"level":40,"moveId":"shadow_ball"},{"level":45,"moveId":"hyper_beam"}] },
  66: { id: 66, name: 'Machop', types: ["Fighting"], baseHp: 70, baseAttack: 80, baseDefense: 50, catchRate: 180, evolutionLevel: 28, evolvesTo: 67, learnset: [{"level":1,"moveId":"karate_chop"},{"level":20,"moveId":"brick_break"}] },
  67: { id: 67, name: 'Machoke', types: ["Fighting"], baseHp: 80, baseAttack: 100, baseDefense: 70, catchRate: 90, evolutionLevel: 40, evolvesTo: 68, learnset: [{"level":1,"moveId":"karate_chop"},{"level":24,"moveId":"brick_break"},{"level":34,"moveId":"cross_chop"}] },
  68: { id: 68, name: 'Machamp', types: ["Fighting"], baseHp: 90, baseAttack: 130, baseDefense: 80, catchRate: 45, learnset: [{"level":1,"moveId":"karate_chop"},{"level":28,"moveId":"brick_break"},{"level":38,"moveId":"cross_chop"},{"level":45,"moveId":"earthquake"}] },
  69: { id: 69, name: 'Bellsprout', types: ["Grass","Poison"], baseHp: 50, baseAttack: 75, baseDefense: 35, catchRate: 255, evolutionLevel: 21, evolvesTo: 70, learnset: [{"level":1,"moveId":"vine_whip"},{"level":18,"moveId":"poison_sting"},{"level":33,"moveId":"razor_leaf"}] },
  70: { id: 70, name: 'Weepinbell', types: ["Grass","Poison"], baseHp: 65, baseAttack: 90, baseDefense: 50, catchRate: 120, evolvesTo: 71, evolutionItem: 'leafStone', learnset: [{"level":1,"moveId":"vine_whip"},{"level":28,"moveId":"sludge_bomb"},{"level":38,"moveId":"razor_leaf"}] },
  71: { id: 71, name: 'Victreebel', types: ["Grass","Poison"], baseHp: 80, baseAttack: 105, baseDefense: 65, catchRate: 45, learnset: [{"level":1,"moveId":"razor_leaf"},{"level":34,"moveId":"sludge_bomb"},{"level":48,"moveId":"solar_beam"}] },
  72: { id: 72, name: 'Tentacool', types: ["Water","Poison"], baseHp: 40, baseAttack: 40, baseDefense: 35, catchRate: 190, evolutionLevel: 30, evolvesTo: 73, learnset: [{"level":1,"moveId":"poison_sting"},{"level":22,"moveId":"water_gun"},{"level":26,"moveId":"bubble_beam"}] },
  73: { id: 73, name: 'Tentacruel', types: ["Water","Poison"], baseHp: 80, baseAttack: 70, baseDefense: 65, catchRate: 60, learnset: [{"level":1,"moveId":"poison_sting"},{"level":22,"moveId":"water_gun"},{"level":34,"moveId":"sludge_bomb"},{"level":45,"moveId":"hydro_pump"}] },
  74: { id: 74, name: 'Geodude', types: ["Rock","Ground"], baseHp: 40, baseAttack: 80, baseDefense: 100, catchRate: 255, evolutionLevel: 25, evolvesTo: 75, learnset: [{"level":1,"moveId":"tackle"},{"level":16,"moveId":"rock_throw"},{"level":24,"moveId":"rock_slide"},{"level":31,"moveId":"earthquake"}] },
  75: { id: 75, name: 'Graveler', types: ["Rock","Ground"], baseHp: 55, baseAttack: 95, baseDefense: 115, catchRate: 120, evolutionLevel: 40, evolvesTo: 76, learnset: [{"level":1,"moveId":"rock_throw"},{"level":28,"moveId":"rock_slide"},{"level":36,"moveId":"earthquake"}] },
  76: { id: 76, name: 'Golem', types: ["Rock","Ground"], baseHp: 80, baseAttack: 120, baseDefense: 130, catchRate: 45, learnset: [{"level":1,"moveId":"rock_throw"},{"level":28,"moveId":"rock_slide"},{"level":36,"moveId":"earthquake"},{"level":46,"moveId":"double_edge"}] },
  77: { id: 77, name: 'Ponyta', types: ["Fire"], baseHp: 50, baseAttack: 85, baseDefense: 55, catchRate: 190, evolutionLevel: 40, evolvesTo: 78, learnset: [{"level":1,"moveId":"ember"},{"level":24,"moveId":"double_edge"},{"level":39,"moveId":"flamethrower"}] },
  78: { id: 78, name: 'Rapidash', types: ["Fire"], baseHp: 65, baseAttack: 100, baseDefense: 70, catchRate: 60, learnset: [{"level":1,"moveId":"ember"},{"level":40,"moveId":"flamethrower"},{"level":50,"moveId":"flare_blitz"}] },
  79: { id: 79, name: 'Slowpoke', types: ["Water","Psychic"], baseHp: 90, baseAttack: 65, baseDefense: 65, catchRate: 190, evolutionLevel: 37, evolvesTo: 80, learnset: [{"level":1,"moveId":"water_gun"},{"level":18,"moveId":"confusion"},{"level":38,"moveId":"psychic"}] },
  80: { id: 80, name: 'Slowbro', types: ["Water","Psychic"], baseHp: 95, baseAttack: 75, baseDefense: 110, catchRate: 75, learnset: [{"level":1,"moveId":"water_gun"},{"level":34,"moveId":"surf"},{"level":40,"moveId":"psychic"}] },
  81: { id: 81, name: 'Magnemite', types: ["Electric","Steel"], baseHp: 25, baseAttack: 35, baseDefense: 70, catchRate: 190, evolutionLevel: 30, evolvesTo: 82, learnset: [{"level":1,"moveId":"thunder_shock"},{"level":18,"moveId":"metal_claw"},{"level":28,"moveId":"thunderbolt"}] },
  82: { id: 82, name: 'Magneton', types: ["Electric","Steel"], baseHp: 50, baseAttack: 60, baseDefense: 95, catchRate: 60, learnset: [{"level":1,"moveId":"thunderbolt"},{"level":28,"moveId":"metal_claw"},{"level":36,"moveId":"iron_defense"},{"level":45,"moveId":"thunder"}] },
  83: { id: 83, name: "Farfetch'd", types: ["Normal","Flying"], baseHp: 52, baseAttack: 90, baseDefense: 55, catchRate: 45, learnset: [{"level":1,"moveId":"peck"},{"level":16,"moveId":"slash"},{"level":25,"moveId":"wing_attack"},{"level":34,"moveId":"swords_dance"}] },
  84: { id: 84, name: 'Doduo', types: ["Normal","Flying"], baseHp: 35, baseAttack: 85, baseDefense: 45, catchRate: 190, evolutionLevel: 31, evolvesTo: 85, learnset: [{"level":1,"moveId":"peck"},{"level":14,"moveId":"quick_attack"}] },
  85: { id: 85, name: 'Dodrio', types: ["Normal","Flying"], baseHp: 60, baseAttack: 110, baseDefense: 70, catchRate: 45, learnset: [{"level":1,"moveId":"peck"},{"level":32,"moveId":"wing_attack"},{"level":42,"moveId":"double_edge"}] },
  86: { id: 86, name: 'Seel', types: ["Water"], baseHp: 65, baseAttack: 45, baseDefense: 55, catchRate: 190, evolutionLevel: 34, evolvesTo: 87, learnset: [{"level":1,"moveId":"water_gun"},{"level":35,"moveId":"ice_beam"}] },
  87: { id: 87, name: 'Dewgong', types: ["Water","Ice"], baseHp: 90, baseAttack: 70, baseDefense: 80, catchRate: 75, learnset: [{"level":1,"moveId":"ice_beam"},{"level":36,"moveId":"surf"},{"level":50,"moveId":"blizzard"}] },
  88: { id: 88, name: 'Grimer', types: ["Poison"], baseHp: 80, baseAttack: 80, baseDefense: 50, catchRate: 190, evolutionLevel: 38, evolvesTo: 89, learnset: [{"level":1,"moveId":"poison_sting"},{"level":28,"moveId":"sludge_bomb"}] },
  89: { id: 89, name: 'Muk', types: ["Poison"], baseHp: 105, baseAttack: 105, baseDefense: 75, catchRate: 75, learnset: [{"level":1,"moveId":"poison_sting"},{"level":32,"moveId":"sludge_bomb"},{"level":42,"moveId":"toxic"}] },
  90: { id: 90, name: 'Shellder', types: ["Water"], baseHp: 30, baseAttack: 65, baseDefense: 100, catchRate: 190, evolvesTo: 91, evolutionItem: 'waterStone', learnset: [{"level":1,"moveId":"water_gun"},{"level":20,"moveId":"iron_defense"},{"level":36,"moveId":"ice_beam"}] },
  91: { id: 91, name: 'Cloyster', types: ["Water","Ice"], baseHp: 50, baseAttack: 95, baseDefense: 180, catchRate: 60, learnset: [{"level":1,"moveId":"ice_beam"},{"level":34,"moveId":"pin_missile"},{"level":50,"moveId":"blizzard"}] },
  92: { id: 92, name: 'Gastly', types: ["Ghost","Poison"], baseHp: 30, baseAttack: 35, baseDefense: 30, catchRate: 190, evolutionLevel: 25, evolvesTo: 93, learnset: [{"level":1,"moveId":"lick"},{"level":18,"moveId":"hypnosis"},{"level":24,"moveId":"shadow_ball"}] },
  93: { id: 93, name: 'Haunter', types: ["Ghost","Poison"], baseHp: 45, baseAttack: 50, baseDefense: 45, catchRate: 90, evolutionLevel: 40, evolvesTo: 94, learnset: [{"level":1,"moveId":"lick"},{"level":24,"moveId":"shadow_ball"},{"level":35,"moveId":"psychic"}] },
  94: { id: 94, name: 'Gengar', types: ["Ghost","Poison"], baseHp: 60, baseAttack: 65, baseDefense: 60, catchRate: 45, learnset: [{"level":1,"moveId":"shadow_ball"},{"level":35,"moveId":"psychic"},{"level":42,"moveId":"sludge_bomb"}] },
  95: { id: 95, name: 'Onix', types: ["Rock","Ground"], baseHp: 35, baseAttack: 45, baseDefense: 160, catchRate: 45, learnset: [{"level":1,"moveId":"rock_throw"},{"level":24,"moveId":"rock_slide"},{"level":32,"moveId":"earthquake"},{"level":40,"moveId":"iron_tail"}] },
  96: { id: 96, name: 'Drowzee', types: ["Psychic"], baseHp: 60, baseAttack: 48, baseDefense: 45, catchRate: 190, evolutionLevel: 26, evolvesTo: 97, learnset: [{"level":1,"moveId":"confusion"},{"level":16,"moveId":"hypnosis"},{"level":28,"moveId":"psychic"}] },
  97: { id: 97, name: 'Hypno', types: ["Psychic"], baseHp: 85, baseAttack: 73, baseDefense: 70, catchRate: 75, learnset: [{"level":1,"moveId":"hypnosis"},{"level":28,"moveId":"psychic"},{"level":38,"moveId":"calm_mind"}] },
  98: { id: 98, name: 'Krabby', types: ["Water"], baseHp: 30, baseAttack: 105, baseDefense: 90, catchRate: 225, evolutionLevel: 28, evolvesTo: 99, learnset: [{"level":1,"moveId":"water_gun"},{"level":20,"moveId":"metal_claw"},{"level":26,"moveId":"crabhammer"}] },
  99: { id: 99, name: 'Kingler', types: ["Water"], baseHp: 55, baseAttack: 130, baseDefense: 115, catchRate: 60, learnset: [{"level":1,"moveId":"water_gun"},{"level":28,"moveId":"crabhammer"},{"level":38,"moveId":"hydro_pump"}] },
  100: { id: 100, name: 'Voltorb', types: ["Electric"], baseHp: 40, baseAttack: 30, baseDefense: 50, catchRate: 190, evolutionLevel: 30, evolvesTo: 101, learnset: [{"level":1,"moveId":"thunder_shock"},{"level":26,"moveId":"thunderbolt"}] },
  101: { id: 101, name: 'Electrode', types: ["Electric"], baseHp: 60, baseAttack: 50, baseDefense: 70, catchRate: 60, learnset: [{"level":1,"moveId":"thunderbolt"},{"level":42,"moveId":"thunder"}] },
  102: { id: 102, name: 'Exeggcute', types: ["Grass","Psychic"], baseHp: 60, baseAttack: 40, baseDefense: 80, catchRate: 90, evolvesTo: 103, evolutionItem: 'leafStone', learnset: [{"level":1,"moveId":"vine_whip"},{"level":18,"moveId":"confusion"},{"level":32,"moveId":"psychic"},{"level":42,"moveId":"solar_beam"}] },
  103: { id: 103, name: 'Exeggutor', types: ["Grass","Psychic"], baseHp: 95, baseAttack: 95, baseDefense: 85, catchRate: 45, learnset: [{"level":1,"moveId":"giga_drain"},{"level":28,"moveId":"psychic"},{"level":42,"moveId":"solar_beam"}] },
  104: { id: 104, name: 'Cubone', types: ["Ground"], baseHp: 50, baseAttack: 50, baseDefense: 95, catchRate: 190, evolutionLevel: 28, evolvesTo: 105, learnset: [{"level":1,"moveId":"tackle"},{"level":18,"moveId":"dig"},{"level":28,"moveId":"earthquake"}] },
  105: { id: 105, name: 'Marowak', types: ["Ground"], baseHp: 60, baseAttack: 80, baseDefense: 110, catchRate: 75, learnset: [{"level":1,"moveId":"dig"},{"level":28,"moveId":"earthquake"},{"level":38,"moveId":"rock_slide"}] },
  106: { id: 106, name: 'Hitmonlee', types: ["Fighting"], baseHp: 50, baseAttack: 120, baseDefense: 53, catchRate: 45, learnset: [{"level":1,"moveId":"karate_chop"},{"level":28,"moveId":"brick_break"},{"level":38,"moveId":"double_edge"}] },
  107: { id: 107, name: 'Hitmonchan', types: ["Fighting"], baseHp: 50, baseAttack: 105, baseDefense: 79, catchRate: 45, learnset: [{"level":1,"moveId":"karate_chop"},{"level":28,"moveId":"brick_break"},{"level":38,"moveId":"cross_chop"}] },
  108: { id: 108, name: 'Lickitung', types: ["Normal"], baseHp: 90, baseAttack: 55, baseDefense: 75, catchRate: 45, learnset: [{"level":1,"moveId":"lick"},{"level":24,"moveId":"tackle"},{"level":35,"moveId":"hyper_beam"}] },
  109: { id: 109, name: 'Koffing', types: ["Poison"], baseHp: 40, baseAttack: 65, baseDefense: 95, catchRate: 190, evolutionLevel: 35, evolvesTo: 110, learnset: [{"level":1,"moveId":"poison_sting"},{"level":24,"moveId":"sludge_bomb"}] },
  110: { id: 110, name: 'Weezing', types: ["Poison"], baseHp: 65, baseAttack: 90, baseDefense: 120, catchRate: 60, learnset: [{"level":1,"moveId":"poison_sting"},{"level":28,"moveId":"sludge_bomb"},{"level":40,"moveId":"toxic"}] },
  111: { id: 111, name: 'Rhyhorn', types: ["Ground","Rock"], baseHp: 80, baseAttack: 85, baseDefense: 95, catchRate: 120, evolutionLevel: 42, evolvesTo: 112, learnset: [{"level":1,"moveId":"rock_throw"},{"level":24,"moveId":"rock_slide"},{"level":35,"moveId":"earthquake"}] },
  112: { id: 112, name: 'Rhydon', types: ["Ground","Rock"], baseHp: 105, baseAttack: 130, baseDefense: 120, catchRate: 60, learnset: [{"level":1,"moveId":"rock_throw"},{"level":28,"moveId":"rock_slide"},{"level":35,"moveId":"earthquake"},{"level":48,"moveId":"double_edge"}] },
  113: { id: 113, name: 'Chansey', types: ["Normal"], baseHp: 250, baseAttack: 5, baseDefense: 5, catchRate: 30, learnset: [{"level":1,"moveId":"tackle"},{"level":24,"moveId":"moonblast"},{"level":35,"moveId":"hyper_beam"}] },
  114: { id: 114, name: 'Tangela', types: ["Grass"], baseHp: 65, baseAttack: 55, baseDefense: 115, catchRate: 45, learnset: [{"level":1,"moveId":"vine_whip"},{"level":22,"moveId":"giga_drain"},{"level":32,"moveId":"razor_leaf"},{"level":45,"moveId":"solar_beam"}] },
  115: { id: 115, name: 'Kangaskhan', types: ["Normal"], baseHp: 105, baseAttack: 95, baseDefense: 80, catchRate: 45, learnset: [{"level":1,"moveId":"bite"},{"level":28,"moveId":"crunch"},{"level":40,"moveId":"hyper_beam"}] },
  116: { id: 116, name: 'Horsea', types: ["Water"], baseHp: 30, baseAttack: 40, baseDefense: 70, catchRate: 225, evolutionLevel: 32, evolvesTo: 117, learnset: [{"level":1,"moveId":"water_gun"},{"level":22,"moveId":"bubble_beam"},{"level":35,"moveId":"hydro_pump"}] },
  117: { id: 117, name: 'Seadra', types: ["Water"], baseHp: 55, baseAttack: 65, baseDefense: 95, catchRate: 75, learnset: [{"level":1,"moveId":"water_gun"},{"level":24,"moveId":"bubble_beam"},{"level":38,"moveId":"hydro_pump"}] },
  118: { id: 118, name: 'Goldeen', types: ["Water"], baseHp: 45, baseAttack: 67, baseDefense: 60, catchRate: 225, evolutionLevel: 33, evolvesTo: 119, learnset: [{"level":1,"moveId":"peck"},{"level":24,"moveId":"water_gun"}] },
  119: { id: 119, name: 'Seaking', types: ["Water"], baseHp: 80, baseAttack: 92, baseDefense: 65, catchRate: 60, learnset: [{"level":1,"moveId":"peck"},{"level":24,"moveId":"water_gun"},{"level":36,"moveId":"surf"}] },
  120: { id: 120, name: 'Staryu', types: ["Water"], baseHp: 30, baseAttack: 45, baseDefense: 55, catchRate: 225, evolvesTo: 121, evolutionItem: 'waterStone', learnset: [{"level":1,"moveId":"water_gun"},{"level":22,"moveId":"bubble_beam"},{"level":32,"moveId":"hydro_pump"}] },
  121: { id: 121, name: 'Starmie', types: ["Water","Psychic"], baseHp: 60, baseAttack: 75, baseDefense: 85, catchRate: 60, learnset: [{"level":1,"moveId":"water_gun"},{"level":30,"moveId":"psychic"},{"level":36,"moveId":"surf"},{"level":42,"moveId":"hydro_pump"}] },
  122: { id: 122, name: 'Mr. Mime', types: ["Psychic","Fairy"], baseHp: 40, baseAttack: 45, baseDefense: 65, catchRate: 45, learnset: [{"level":1,"moveId":"confusion"},{"level":20,"moveId":"fairy_wind"},{"level":30,"moveId":"psychic"},{"level":42,"moveId":"moonblast"}] },
  123: { id: 123, name: 'Scyther', types: ["Bug","Flying"], baseHp: 70, baseAttack: 110, baseDefense: 80, catchRate: 45, learnset: [{"level":1,"moveId":"wing_attack"},{"level":18,"moveId":"slash"},{"level":28,"moveId":"x_scissor"},{"level":38,"moveId":"swords_dance"}] },
  124: { id: 124, name: 'Jynx', types: ["Ice","Psychic"], baseHp: 65, baseAttack: 50, baseDefense: 35, catchRate: 45, learnset: [{"level":1,"moveId":"ice_beam"},{"level":35,"moveId":"psychic"},{"level":52,"moveId":"blizzard"}] },
  125: { id: 125, name: 'Electabuzz', types: ["Electric"], baseHp: 65, baseAttack: 83, baseDefense: 57, catchRate: 45, learnset: [{"level":1,"moveId":"thunderbolt"},{"level":34,"moveId":"brick_break"},{"level":48,"moveId":"thunder"}] },
  126: { id: 126, name: 'Magmar', types: ["Fire"], baseHp: 65, baseAttack: 95, baseDefense: 57, catchRate: 45, learnset: [{"level":1,"moveId":"ember"},{"level":42,"moveId":"flamethrower"},{"level":50,"moveId":"fire_blast"}] },
  127: { id: 127, name: 'Pinsir', types: ["Bug"], baseHp: 65, baseAttack: 125, baseDefense: 100, catchRate: 45, learnset: [{"level":1,"moveId":"karate_chop"},{"level":28,"moveId":"x_scissor"},{"level":38,"moveId":"swords_dance"}] },
  128: { id: 128, name: 'Tauros', types: ["Normal"], baseHp: 75, baseAttack: 100, baseDefense: 95, catchRate: 45, learnset: [{"level":1,"moveId":"tackle"},{"level":30,"moveId":"double_edge"},{"level":40,"moveId":"hyper_beam"}] },
  129: { id: 129, name: 'Magikarp', types: ["Water"], baseHp: 20, baseAttack: 10, baseDefense: 55, catchRate: 255, evolutionLevel: 20, evolvesTo: 130, learnset: [{"level":1,"moveId":"tackle"}] },
  130: { id: 130, name: 'Gyarados', types: ["Water","Flying"], baseHp: 95, baseAttack: 125, baseDefense: 79, catchRate: 45, learnset: [{"level":1,"moveId":"bite"},{"level":26,"moveId":"crunch"},{"level":32,"moveId":"hydro_pump"},{"level":52,"moveId":"hyper_beam"}] },
  131: { id: 131, name: 'Lapras', types: ["Water","Ice"], baseHp: 130, baseAttack: 85, baseDefense: 80, catchRate: 45, learnset: [{"level":1,"moveId":"water_gun"},{"level":32,"moveId":"ice_beam"},{"level":40,"moveId":"surf"},{"level":50,"moveId":"blizzard"}] },
  132: { id: 132, name: 'Ditto', types: ["Normal"], baseHp: 48, baseAttack: 48, baseDefense: 48, catchRate: 35, learnset: [{"level":1,"moveId":"tackle"}] },
  133: { id: 133, name: 'Eevee', types: ["Normal"], baseHp: 55, baseAttack: 55, baseDefense: 50, catchRate: 45, evolvesTo: 134, evolutionItem: 'waterStone', altEvolutions: [{ item: 'thunderStone', evolvesTo: 135 }, { item: 'fireStone', evolvesTo: 136 }], learnset: [{"level":1,"moveId":"tackle"},{"level":12,"moveId":"quick_attack"},{"level":25,"moveId":"bite"}] },
  134: { id: 134, name: 'Vaporeon', types: ["Water"], baseHp: 130, baseAttack: 65, baseDefense: 60, catchRate: 45, learnset: [{"level":1,"moveId":"water_gun"},{"level":26,"moveId":"surf"},{"level":36,"moveId":"hydro_pump"}] },
  135: { id: 135, name: 'Jolteon', types: ["Electric"], baseHp: 65, baseAttack: 65, baseDefense: 60, catchRate: 45, learnset: [{"level":1,"moveId":"thunderbolt"},{"level":28,"moveId":"pin_missile"},{"level":45,"moveId":"thunder"}] },
  136: { id: 136, name: 'Flareon', types: ["Fire"], baseHp: 65, baseAttack: 130, baseDefense: 60, catchRate: 45, learnset: [{"level":1,"moveId":"ember"},{"level":42,"moveId":"flamethrower"},{"level":50,"moveId":"flare_blitz"}] },
  137: { id: 137, name: 'Porygon', types: ["Normal"], baseHp: 65, baseAttack: 60, baseDefense: 70, catchRate: 45, learnset: [{"level":1,"moveId":"tackle"},{"level":32,"moveId":"psychic"},{"level":48,"moveId":"hyper_beam"}] },
  138: { id: 138, name: 'Omanyte', types: ["Rock","Water"], baseHp: 35, baseAttack: 40, baseDefense: 100, catchRate: 45, evolutionLevel: 40, evolvesTo: 139, learnset: [{"level":1,"moveId":"water_gun"},{"level":28,"moveId":"rock_throw"}] },
  139: { id: 139, name: 'Omastar', types: ["Rock","Water"], baseHp: 70, baseAttack: 60, baseDefense: 125, catchRate: 45, learnset: [{"level":1,"moveId":"water_gun"},{"level":32,"moveId":"rock_slide"},{"level":40,"moveId":"hydro_pump"}] },
  140: { id: 140, name: 'Kabuto', types: ["Rock","Water"], baseHp: 30, baseAttack: 80, baseDefense: 90, catchRate: 45, evolutionLevel: 40, evolvesTo: 141, learnset: [{"level":1,"moveId":"scratch"},{"level":28,"moveId":"rock_throw"}] },
  141: { id: 141, name: 'Kabutops', types: ["Rock","Water"], baseHp: 60, baseAttack: 115, baseDefense: 105, catchRate: 45, learnset: [{"level":1,"moveId":"rock_throw"},{"level":32,"moveId":"slash"},{"level":40,"moveId":"hydro_pump"}] },
  142: { id: 142, name: 'Aerodactyl', types: ["Rock","Flying"], baseHp: 80, baseAttack: 105, baseDefense: 65, catchRate: 45, learnset: [{"level":1,"moveId":"wing_attack"},{"level":28,"moveId":"rock_throw"},{"level":36,"moveId":"rock_slide"},{"level":44,"moveId":"crunch"},{"level":50,"moveId":"hyper_beam"}] },
  143: { id: 143, name: 'Snorlax', types: ["Normal"], baseHp: 160, baseAttack: 110, baseDefense: 65, catchRate: 25, learnset: [{"level":1,"moveId":"tackle"},{"level":26,"moveId":"crunch"},{"level":35,"moveId":"earthquake"},{"level":50,"moveId":"hyper_beam"}] },
  144: { id: 144, name: 'Articuno', types: ["Ice","Flying"], baseHp: 90, baseAttack: 85, baseDefense: 100, catchRate: 3, learnset: [{"level":1,"moveId":"ice_beam"},{"level":1,"moveId":"wing_attack"},{"level":51,"moveId":"blizzard"}] },
  145: { id: 145, name: 'Zapdos', types: ["Electric","Flying"], baseHp: 90, baseAttack: 90, baseDefense: 85, catchRate: 3, learnset: [{"level":1,"moveId":"thunderbolt"},{"level":1,"moveId":"wing_attack"},{"level":51,"moveId":"thunder"}] },
  146: { id: 146, name: 'Moltres', types: ["Fire","Flying"], baseHp: 90, baseAttack: 100, baseDefense: 90, catchRate: 3, learnset: [{"level":1,"moveId":"wing_attack"},{"level":35,"moveId":"flamethrower"},{"level":51,"moveId":"fire_blast"}] },
  147: { id: 147, name: 'Dratini', types: ["Dragon"], baseHp: 41, baseAttack: 64, baseDefense: 45, catchRate: 45, evolutionLevel: 30, evolvesTo: 148, learnset: [{"level":1,"moveId":"tackle"},{"level":35,"moveId":"dragon_claw"},{"level":45,"moveId":"outrage"},{"level":50,"moveId":"hyper_beam"}] },
  148: { id: 148, name: 'Dragonair', types: ["Dragon"], baseHp: 61, baseAttack: 84, baseDefense: 65, catchRate: 45, evolutionLevel: 55, evolvesTo: 149, learnset: [{"level":1,"moveId":"dragon_claw"},{"level":45,"moveId":"outrage"},{"level":55,"moveId":"hyper_beam"}] },
  149: { id: 149, name: 'Dragonite', types: ["Dragon","Flying"], baseHp: 91, baseAttack: 134, baseDefense: 95, catchRate: 45, learnset: [{"level":1,"moveId":"dragon_claw"},{"level":45,"moveId":"wing_attack"},{"level":55,"moveId":"outrage"},{"level":60,"moveId":"hyper_beam"}] },
  150: { id: 150, name: 'Mewtwo', types: ["Psychic"], baseHp: 106, baseAttack: 110, baseDefense: 90, catchRate: 3, learnset: [{"level":1,"moveId":"psychic"},{"level":35,"moveId":"calm_mind"},{"level":50,"moveId":"shadow_ball"},{"level":70,"moveId":"hyper_beam"}] },
  151: { id: 151, name: 'Mew', types: ["Psychic"], baseHp: 100, baseAttack: 100, baseDefense: 100, catchRate: 3, learnset: [{"level":1,"moveId":"psychic"},{"level":30,"moveId":"moonblast"},{"level":40,"moveId":"flamethrower"},{"level":50,"moveId":"thunder"},{"level":60,"moveId":"blizzard"}] },
};

// Complete 32-Zone Kanto World Map with all Cities, Routes, Gym Leaders, Iconic Landmarks & all 151 Pokémon!
export const ROUTES: Record<number, RouteConfig> = {
  1: {
    number: 1,
    name: 'Cidade de Pallet & Rota 1 (Início da Jornada)',
    cityHub: 'Cidade de Pallet',
    regionName: 'Vale Pastoral de Pallet & Viridian',
    landmarkName: '🔬 Laboratório do Prof. Carvalho & Casa do Red',
    landmarkDesc: 'Berço dos treinadores de Kanto, onde Bulbasaur, Charmander e Squirtle iniciam sua jornada.',
    recommendedLevel: 2,
    bgUrl: 'bg-01-pallet-meadow.jpg',
    type: 'route',
    encounterPool: [
      { pokemonId: 16, weight: 28 }, // Pidgey
      { pokemonId: 19, weight: 28 }, // Rattata
      { pokemonId: 1, weight: 15 },  // Bulbasaur
      { pokemonId: 4, weight: 15 },  // Charmander
      { pokemonId: 7, weight: 14 }   // Squirtle
    ]
  },
  2: {
    number: 2,
    name: 'Cidade de Viridian, Rota 22 & Rota 2',
    cityHub: 'Cidade de Viridian',
    regionName: 'Vale Pastoral de Pallet & Viridian',
    landmarkName: '🏫 Academia Pokémon de Viridian & Portão da Liga (Rota 22)',
    landmarkDesc: 'Cidade eterna cercada por árvores; na Rota 22 a oeste acontecem os primeiros duelos contra o Rival Blue.',
    recommendedLevel: 4,
    bgUrl: 'bg-02-viridian-gates.jpg',
    type: 'route',
    encounterPool: [
      { pokemonId: 21, weight: 22 }, // Spearow
      { pokemonId: 29, weight: 22 }, // Nidoran-f
      { pokemonId: 32, weight: 22 }, // Nidoran-m
      { pokemonId: 56, weight: 14 }, // Mankey
      { pokemonId: 10, weight: 10 }, // Caterpie
      { pokemonId: 13, weight: 10 }  // Weedle
    ]
  },
  3: {
    number: 3,
    name: 'Floresta de Viridian (Viridian Forest)',
    cityHub: 'Viridian / Pewter',
    regionName: 'Cordilheira de Pewter & Floresta Viridian',
    landmarkName: '🌲 Labirinto Natural de Árvores & Santuário de Pikachu',
    landmarkDesc: 'Densa floresta sombreada repleta de caçadores de insetos e Pikachus selvagens escondidos na relva.',
    type: 'route',
    recommendedLevel: 7,
    bgUrl: 'bg-03-viridian-forest.jpg',
    encounterPool: [
      { pokemonId: 10, weight: 22 }, // Caterpie
      { pokemonId: 11, weight: 14 }, // Metapod
      { pokemonId: 13, weight: 22 }, // Weedle
      { pokemonId: 14, weight: 14 }, // Kakuna
      { pokemonId: 25, weight: 14 }, // Pikachu
      { pokemonId: 12, weight: 7 },  // Butterfree
      { pokemonId: 15, weight: 7 }   // Beedrill
    ]
  },
  4: {
    number: 4,
    name: 'Cidade de Pewter & Ginásio de Pewter (Líder Brock 🪨)',
    cityHub: 'Cidade de Pewter',
    regionName: 'Cordilheira de Pewter & Floresta Viridian',
    leaderName: 'Brock',
    leaderTitle: 'O Treinador Pokémon Sólido como Rocha',
    badgeReward: 'Insígnia da Rocha',
    landmarkName: '🏛️ Museu de Ciências de Pewter & Ginásio de Rocha',
    landmarkDesc: 'Cidade histórica entre montanhas de pedra cinzenta; abriga o Museu Espacial e Fóssil de Pewter.',
    type: 'gym',
    recommendedLevel: 12,
    bgUrl: 'bg-04-pewter-gym.jpg',
    encounterPool: [
      { pokemonId: 74, weight: 40 },  // Geodude
      { pokemonId: 95, weight: 30 },  // Onix
      { pokemonId: 27, weight: 18 },  // Sandshrew
      { pokemonId: 111, weight: 12 }  // Rhyhorn
    ]
  },
  5: {
    number: 5,
    name: 'Rota 3 & Centro Pokémon do Mt. Moon',
    cityHub: 'Pewter / Mt. Moon',
    regionName: 'Cordilheira de Pewter & Floresta Viridian',
    landmarkName: '🐟 Vendedor de Magikarp do Centro Pokémon da Rota 4',
    landmarkDesc: 'Caminho montanhoso repleto de crateras de meteorito e o famoso vendedor do Magikarp de ₽ 500.',
    type: 'route',
    recommendedLevel: 14,
    bgUrl: 'bg-05-route3-foothills.jpg',
    encounterPool: [
      { pokemonId: 21, weight: 20 }, // Spearow
      { pokemonId: 23, weight: 20 }, // Ekans
      { pokemonId: 27, weight: 20 }, // Sandshrew
      { pokemonId: 39, weight: 16 }, // Jigglypuff
      { pokemonId: 56, weight: 14 }, // Mankey
      { pokemonId: 17, weight: 10 }  // Pidgeotto
    ]
  },
  6: {
    number: 6,
    name: 'Caverna Mt. Moon (Fósseis Helix/Dome & Pedra da Lua)',
    cityHub: 'Mt. Moon',
    regionName: 'Cordilheira de Pewter & Floresta Viridian',
    landmarkName: '🌙 Jazida de Pedras da Lua & Escavação de Fósseis',
    landmarkDesc: 'Montanha mística onde meteoritos lunares caem do céu, evoluindo Clefairy e preservando Omanyte e Kabuto.',
    type: 'route',
    recommendedLevel: 17,
    bgUrl: 'bg-06-mt-moon-cavern.jpg',
    encounterPool: [
      { pokemonId: 41, weight: 24 },  // Zubat
      { pokemonId: 46, weight: 20 },  // Paras
      { pokemonId: 74, weight: 16 },  // Geodude
      { pokemonId: 35, weight: 16 },  // Clefairy
      { pokemonId: 36, weight: 4 },   // Clefable
      { pokemonId: 138, weight: 10 }, // Omanyte
      { pokemonId: 140, weight: 10 }  // Kabuto
    ]
  },
  7: {
    number: 7,
    name: 'Cidade de Cerulean, Rotas 4, 24, 25 & Ponte Pepita',
    cityHub: 'Cidade de Cerulean',
    regionName: 'Cabo Costeiro de Cerulean',
    landmarkName: '🌉 Ponte Pepita (Nugget Bridge), Bicicletaria & Cabana do Bill',
    landmarkDesc: 'Desafio dos 5 treinadores da Ponte Pepita rumo ao Cabo de Cerulean, onde vive o pesquisador de PC Bill.',
    type: 'route',
    recommendedLevel: 20,
    bgUrl: 'bg-07-nugget-bridge.jpg',
    encounterPool: [
      { pokemonId: 63, weight: 18 }, // Abra
      { pokemonId: 43, weight: 18 }, // Oddish
      { pokemonId: 69, weight: 18 }, // Bellsprout
      { pokemonId: 54, weight: 16 }, // Psyduck
      { pokemonId: 60, weight: 16 }, // Poliwag
      { pokemonId: 48, weight: 14 }  // Venonat
    ]
  },
  8: {
    number: 8,
    name: 'Ginásio de Cerulean (Líder Misty 💧)',
    cityHub: 'Cidade de Cerulean',
    regionName: 'Cabo Costeiro de Cerulean',
    leaderName: 'Misty',
    leaderTitle: 'A Sereia Implacável dos Mares',
    badgeReward: 'Insígnia da Cascata',
    landmarkName: '🏊 Piscina Olímpica do Ginásio de Cerulean',
    landmarkDesc: 'Arena aquática cristalina comandada por Misty e sua veloz Starmie.',
    type: 'gym',
    recommendedLevel: 22,
    bgUrl: 'bg-08-cerulean-pool.jpg',
    encounterPool: [
      { pokemonId: 120, weight: 24 }, // Staryu
      { pokemonId: 121, weight: 18 }, // Starmie
      { pokemonId: 118, weight: 20 }, // Goldeen
      { pokemonId: 119, weight: 10 }, // Seaking
      { pokemonId: 116, weight: 16 }, // Horsea
      { pokemonId: 90, weight: 12 }   // Shellder
    ]
  },
  9: {
    number: 9,
    name: 'Rota 5, Rota 6 & Creche Pokémon (Caminho Subterrâneo)',
    cityHub: 'Cerulean / Vermilion',
    regionName: 'Baía Portuária de Vermilion',
    landmarkName: '🏡 Creche Pokémon da Rota 5 & Túnel Subterrâneo Norte-Sul',
    landmarkDesc: 'Colinas floridas que abrigam a tradicional Creche de Kanto e o Túnel Subterrâneo até Vermilion.',
    type: 'route',
    recommendedLevel: 24,
    bgUrl: 'bg-09-daycare-garden.jpg',
    encounterPool: [
      { pokemonId: 52, weight: 22 }, // Meowth
      { pokemonId: 37, weight: 18 }, // Vulpix
      { pokemonId: 58, weight: 18 }, // Growlithe
      { pokemonId: 17, weight: 14 }, // Pidgeotto
      { pokemonId: 20, weight: 12 }, // Raticate
      { pokemonId: 39, weight: 10 }, // Jigglypuff
      { pokemonId: 40, weight: 6 }   // Wigglytuff
    ]
  },
  10: {
    number: 10,
    name: 'Cidade de Vermilion, Porto & Navio S.S. Anne',
    cityHub: 'Cidade de Vermilion',
    regionName: 'Baía Portuária de Vermilion',
    landmarkName: '🚢 Transatlântico S.S. Anne, Fã-Clube Pokémon & Guru da Pesca',
    landmarkDesc: 'Grande cidade portuária onde atraca o S.S. Anne; sede do Fã-Clube Pokémon de Kanto.',
    type: 'route',
    recommendedLevel: 26,
    bgUrl: 'bg-10-vermilion-harbor.jpg',
    encounterPool: [
      { pokemonId: 83, weight: 14 },  // Farfetch'd
      { pokemonId: 98, weight: 20 },  // Krabby
      { pokemonId: 90, weight: 16 },  // Shellder
      { pokemonId: 72, weight: 16 },  // Tentacool
      { pokemonId: 129, weight: 14 }, // Magikarp
      { pokemonId: 61, weight: 10 },  // Poliwhirl
      { pokemonId: 66, weight: 10 }   // Machop
    ]
  },
  11: {
    number: 11,
    name: 'Caverna de Diglett & Rota 11',
    cityHub: 'Vermilion City',
    regionName: 'Baía Portuária de Vermilion',
    landmarkName: '🕳️ Túnel Natural dos Digletts & Guarita do Assistente do Prof. Carvalho',
    landmarkDesc: 'Extensa galeria subterrânea escavada por Digletts e Dugtrios ligando Vermilion à Rota 2.',
    type: 'route',
    recommendedLevel: 28,
    bgUrl: 'bg-11-diglett-tunnel.jpg',
    encounterPool: [
      { pokemonId: 50, weight: 28 }, // Diglett
      { pokemonId: 51, weight: 12 }, // Dugtrio
      { pokemonId: 96, weight: 22 }, // Drowzee
      { pokemonId: 97, weight: 10 }, // Hypno
      { pokemonId: 23, weight: 18 }, // Ekans
      { pokemonId: 24, weight: 10 }  // Arbok
    ]
  },
  12: {
    number: 12,
    name: 'Ginásio de Vermilion (Líder Lt. Surge ⚡)',
    cityHub: 'Vermilion City',
    regionName: 'Baía Portuária de Vermilion',
    leaderName: 'Lt. Surge',
    leaderTitle: 'O Relâmpago Americano',
    badgeReward: 'Insígnia do Trovão',
    landmarkName: '⚡ Ginásio Militar de Vermilion (Travas Elétricas)',
    landmarkDesc: 'Quartel elétrico protegido por travas magnéticas e liderado pelo poderoso Raichu de Lt. Surge.',
    type: 'gym',
    recommendedLevel: 30,
    bgUrl: 'bg-12-surge-gym.jpg',
    encounterPool: [
      { pokemonId: 100, weight: 22 }, // Voltorb
      { pokemonId: 101, weight: 12 }, // Electrode
      { pokemonId: 81, weight: 22 },  // Magnemite
      { pokemonId: 82, weight: 12 },  // Magneton
      { pokemonId: 25, weight: 18 },  // Pikachu
      { pokemonId: 26, weight: 14 }   // Raichu
    ]
  },
  13: {
    number: 13,
    name: 'Rota 9, Rota 10 & Túnel de Rocha (Rock Tunnel)',
    cityHub: 'Rota 10 / Lavender',
    regionName: 'Desfiladeiro & Vale Místico de Lavender',
    landmarkName: '🔦 Travessia Escura do Rock Tunnel & Centro Pokémon da Rota 10',
    landmarkDesc: 'Desfiladeiro escarpado e caverna sem iluminação artificial que leva os viajantes até Lavender Town.',
    type: 'route',
    recommendedLevel: 32,
    bgUrl: 'bg-13-rock-tunnel.jpg',
    encounterPool: [
      { pokemonId: 66, weight: 20 },  // Machop
      { pokemonId: 67, weight: 14 },  // Machoke
      { pokemonId: 74, weight: 18 },  // Geodude
      { pokemonId: 75, weight: 14 },  // Graveler
      { pokemonId: 95, weight: 14 },  // Onix
      { pokemonId: 42, weight: 12 },  // Golbat
      { pokemonId: 115, weight: 8 }   // Kangaskhan
    ]
  },
  14: {
    number: 14,
    name: 'Vila de Lavender & Torre Pokémon de Lavender',
    cityHub: 'Vila de Lavender',
    regionName: 'Desfiladeiro & Vale Místico de Lavender',
    landmarkName: '👻 Torre Espiritual de 7 Andares, Casa do Sr. Fuji & Avaliador de Nomes',
    landmarkDesc: 'Cidade silenciosa de tom púrpura onde espíritos de Pokémon descansam e o Sr. Fuji entrega a Poké Flauta.',
    type: 'route',
    recommendedLevel: 35,
    bgUrl: 'bg-14-lavender-tower.jpg',
    encounterPool: [
      { pokemonId: 92, weight: 30 },  // Gastly
      { pokemonId: 93, weight: 20 },  // Haunter
      { pokemonId: 94, weight: 10 },  // Gengar
      { pokemonId: 104, weight: 26 }, // Cubone
      { pokemonId: 105, weight: 14 }  // Marowak
    ]
  },
  15: {
    number: 15,
    name: 'Cidade de Celadon, Rotas 7-8 & Mansão Celadon',
    cityHub: 'Cidade de Celadon',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    landmarkName: '🏢 Mega Loja de Departamentos de Celadon (6 Andares) & Terraço da Mansão',
    landmarkDesc: 'Maior metrópole comercial de Kanto! Abriga a Mega Loja de Pedras Evolutivas e o terraço secreto do Eevee.',
    type: 'route',
    recommendedLevel: 37,
    bgUrl: 'bg-15-celadon-metropolis.jpg',
    encounterPool: [
      { pokemonId: 133, weight: 22 }, // Eevee
      { pokemonId: 134, weight: 8 },  // Vaporeon
      { pokemonId: 135, weight: 8 },  // Jolteon
      { pokemonId: 136, weight: 8 },  // Flareon
      { pokemonId: 37, weight: 14 },  // Vulpix
      { pokemonId: 38, weight: 8 },   // Ninetales
      { pokemonId: 58, weight: 14 },  // Growlithe
      { pokemonId: 59, weight: 8 },   // Arcanine
      { pokemonId: 64, weight: 10 }   // Kadabra
    ]
  },
  16: {
    number: 16,
    name: 'Cassino Rocket Game Corner & Esconderijo Subterrâneo (Celadon)',
    cityHub: 'Celadon City',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    landmarkName: '🎰 Rocket Game Corner, Balcão de Prêmios & Base Secreta do Giovanni',
    landmarkDesc: 'Fliperama neon com um botão secreto atrás do pôster que revela a base subterrânea da Equipe Rocket e o Silph Scope.',
    type: 'route',
    recommendedLevel: 39,
    bgUrl: 'bg-16-rocket-game-corner.jpg',
    encounterPool: [
      { pokemonId: 137, weight: 16 }, // Porygon
      { pokemonId: 147, weight: 16 }, // Dratini
      { pokemonId: 108, weight: 14 }, // Lickitung
      { pokemonId: 123, weight: 14 }, // Scyther
      { pokemonId: 127, weight: 14 }, // Pinsir
      { pokemonId: 53, weight: 14 },  // Persian
      { pokemonId: 35, weight: 12 }   // Clefairy
    ]
  },
  17: {
    number: 17,
    name: 'Ginásio de Celadon (Líder Erika 🌸)',
    cityHub: 'Celadon City',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    leaderName: 'Erika',
    leaderTitle: 'A Princesa Amante da Natureza',
    badgeReward: 'Insígnia do Arco-Íris',
    landmarkName: '🌺 Estufa Botânica Real do Ginásio de Celadon',
    landmarkDesc: 'Jardim perfumado repleto de flores raras onde Erika treina seus Pokémon do tipo Planta.',
    type: 'gym',
    recommendedLevel: 41,
    bgUrl: 'bg-17-erika-greenhouse.jpg',
    encounterPool: [
      { pokemonId: 114, weight: 16 }, // Tangela
      { pokemonId: 44, weight: 16 },  // Gloom
      { pokemonId: 45, weight: 10 },  // Vileplume
      { pokemonId: 70, weight: 16 },  // Weepinbell
      { pokemonId: 71, weight: 10 },  // Victreebel
      { pokemonId: 102, weight: 14 }, // Exeggcute
      { pokemonId: 103, weight: 8 },  // Exeggutor
      { pokemonId: 47, weight: 10 }   // Parasect
    ]
  },
  18: {
    number: 18,
    name: 'Saffron City: Dojo de Luta & Edifício Silph Co. (+1 Master Ball!)',
    cityHub: 'Saffron City',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    landmarkName: '🥋 Dojo de Karatê de Saffron & Torre Matriz da Silph Co. (11 Andares)',
    landmarkDesc: 'Coração tecnológico de Kanto; liberte a Silph Co. para receber Lapras e a lendária Master Ball do Presidente!',
    type: 'event',
    recommendedLevel: 44,
    bgUrl: 'bg-18-silph-co-saffron.jpg',
    encounterPool: [
      { pokemonId: 106, weight: 18 }, // Hitmonlee
      { pokemonId: 107, weight: 18 }, // Hitmonchan
      { pokemonId: 131, weight: 16 }, // Lapras
      { pokemonId: 137, weight: 14 }, // Porygon
      { pokemonId: 57, weight: 12 },  // Primeape
      { pokemonId: 62, weight: 12 },  // Poliwrath
      { pokemonId: 68, weight: 10 }   // Machamp
    ]
  },
  19: {
    number: 19,
    name: 'Ginásio de Saffron (Líder Sabrina 🔮)',
    cityHub: 'Saffron City',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    leaderName: 'Sabrina',
    leaderTitle: 'A Mestra dos Poderes Psíquicos',
    badgeReward: 'Insígnia da Alma',
    landmarkName: '🔮 Labirinto de Teletransportadores de Saffron & Casa da Copycat',
    landmarkDesc: 'Salas de teletransporte dimensional onde Sabrina prevê o futuro com seu Alakazam.',
    type: 'gym',
    recommendedLevel: 46,
    bgUrl: 'bg-19-sabrina-astral.jpg',
    encounterPool: [
      { pokemonId: 64, weight: 20 },  // Kadabra
      { pokemonId: 65, weight: 14 },  // Alakazam
      { pokemonId: 122, weight: 18 }, // Mr. Mime
      { pokemonId: 124, weight: 14 }, // Jynx
      { pokemonId: 97, weight: 14 },  // Hypno
      { pokemonId: 49, weight: 10 },  // Venomoth
      { pokemonId: 80, weight: 10 }   // Slowbro
    ]
  },
  20: {
    number: 20,
    name: 'Rota 12 (Ponte do Silêncio) & Ciclovia (Rotas 16-18 • Snorlax)',
    cityHub: 'Celadon / Fuchsia',
    regionName: 'Bacia Metropolitana Celadon & Saffron',
    landmarkName: '🚴 Ciclovia Elevada (Cycling Road) & Píer do Pescador da Rota 12',
    landmarkDesc: 'Duas rotas clássicas bloqueadas por Snorlax adormecidos que despertam ao som da Poké Flauta.',
    type: 'route',
    recommendedLevel: 48,
    bgUrl: 'bg-20-cycling-road.jpg',
    encounterPool: [
      { pokemonId: 143, weight: 16 }, // Snorlax
      { pokemonId: 84, weight: 20 },  // Doduo
      { pokemonId: 85, weight: 14 },  // Dodrio
      { pokemonId: 22, weight: 16 },  // Fearow
      { pokemonId: 18, weight: 12 },  // Pidgeot
      { pokemonId: 79, weight: 12 },  // Slowpoke
      { pokemonId: 20, weight: 10 }   // Raticate
    ]
  },
  21: {
    number: 21,
    name: 'Cidade de Fuchsia (Rotas 13-15) & Zona do Safári',
    cityHub: 'Cidade de Fuchsia',
    regionName: 'Reserva Tropical de Fuchsia & Safári',
    landmarkName: '🦓 Reserva Ecológica Safari Zone, Casa Secreta (Surf) & Casa do Guarda',
    landmarkDesc: 'Santuário selvagem dividido em 4 setores onde vivem Chansey, Kangaskhan, Tauros, Scyther, Pinsir e Dratini.',
    type: 'route',
    recommendedLevel: 50,
    bgUrl: 'bg-21-safari-zone.jpg',
    encounterPool: [
      { pokemonId: 113, weight: 8 },  // Chansey
      { pokemonId: 115, weight: 10 }, // Kangaskhan
      { pokemonId: 128, weight: 10 }, // Tauros
      { pokemonId: 123, weight: 10 }, // Scyther
      { pokemonId: 127, weight: 10 }, // Pinsir
      { pokemonId: 147, weight: 10 }, // Dratini
      { pokemonId: 148, weight: 6 },  // Dragonair
      { pokemonId: 30, weight: 10 },  // Nidorina
      { pokemonId: 33, weight: 10 },  // Nidorino
      { pokemonId: 102, weight: 8 },  // Exeggcute
      { pokemonId: 111, weight: 8 }   // Rhyhorn
    ]
  },
  22: {
    number: 22,
    name: 'Ginásio de Fuchsia (Líder Koga ☠️)',
    cityHub: 'Fuchsia City',
    regionName: 'Reserva Tropical de Fuchsia & Safári',
    leaderName: 'Koga',
    leaderTitle: 'O Mestre Ninja Venenoso',
    badgeReward: 'Insígnia do Pântano',
    landmarkName: '🥷 Dojo das Paredes Invisíveis do Clã Ninja de Fuchsia',
    landmarkDesc: 'Arena protegida por barreiras translúcidas onde Koga domina técnicas de toxinas e fumaça.',
    type: 'gym',
    recommendedLevel: 52,
    bgUrl: 'bg-22-fuchsia-ninja-gym.jpg',
    encounterPool: [
      { pokemonId: 109, weight: 18 }, // Koffing
      { pokemonId: 110, weight: 14 }, // Weezing
      { pokemonId: 88, weight: 18 },  // Grimer
      { pokemonId: 89, weight: 14 },  // Muk
      { pokemonId: 49, weight: 14 },  // Venomoth
      { pokemonId: 24, weight: 12 },  // Arbok
      { pokemonId: 42, weight: 10 }   // Golbat
    ]
  },
  23: {
    number: 23,
    name: 'Usina Elétrica de Kanto (Power Plant • Zapdos)',
    cityHub: 'Rota 10 Norte',
    regionName: 'Desfiladeiro & Vale Místico de Lavender',
    landmarkName: '🔋 Gerador Central da Usina Abandonada (Ninho de Zapdos)',
    landmarkDesc: 'Complexo industrial eletromagnético acessado a nado pela Rota 10, lar da ave lendária Zapdos.',
    type: 'route',
    recommendedLevel: 55,
    bgUrl: 'bg-23-power-plant.jpg',
    encounterPool: [
      { pokemonId: 125, weight: 22 }, // Electabuzz
      { pokemonId: 82, weight: 20 },  // Magneton
      { pokemonId: 101, weight: 20 }, // Electrode
      { pokemonId: 26, weight: 18 },  // Raichu
      { pokemonId: 135, weight: 12 }, // Jolteon
      { pokemonId: 145, weight: 8 }   // Zapdos
    ]
  },
  24: {
    number: 24,
    name: 'Rotas Marítimas 19, 20 & 21 (Oceano Sul de Kanto)',
    cityHub: 'Oceano Sul',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    landmarkName: '🌊 Correntes Oceânicas de Surf entre Fuchsia, Cinnabar e Pallet',
    landmarkDesc: 'Águas profundas repletas de nadadores, cardumes de Tentacruel, Starmie e imponentes Gyarados.',
    type: 'route',
    recommendedLevel: 57,
    bgUrl: 'bg-24-south-ocean.jpg',
    encounterPool: [
      { pokemonId: 130, weight: 16 }, // Gyarados
      { pokemonId: 73, weight: 18 },  // Tentacruel
      { pokemonId: 117, weight: 16 }, // Seadra
      { pokemonId: 99, weight: 16 },  // Kingler
      { pokemonId: 121, weight: 12 }, // Starmie
      { pokemonId: 55, weight: 12 },  // Golduck
      { pokemonId: 134, weight: 10 }  // Vaporeon
    ]
  },
  25: {
    number: 25,
    name: 'Ilhas Espuma do Mar (Caverna Glacial • Articuno)',
    cityHub: 'Ilhas Espuma do Mar',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    landmarkName: '❄️ Cavernas Subterrâneas de Gelo & Cachoeiras das Ilhas Seafoam',
    landmarkDesc: 'Labirinto glacial onde pedras bloqueiam a correnteza até o poleiro congelado de Articuno.',
    type: 'route',
    recommendedLevel: 60,
    bgUrl: 'bg-25-seafoam-glacier.jpg',
    encounterPool: [
      { pokemonId: 86, weight: 18 },  // Seel
      { pokemonId: 87, weight: 16 },  // Dewgong
      { pokemonId: 91, weight: 16 },  // Cloyster
      { pokemonId: 80, weight: 14 },  // Slowbro
      { pokemonId: 55, weight: 12 },  // Golduck
      { pokemonId: 124, weight: 10 }, // Jynx
      { pokemonId: 131, weight: 6 },  // Lapras
      { pokemonId: 144, weight: 8 }   // Articuno
    ]
  },
  26: {
    number: 26,
    name: 'Ilha de Cinnabar: Mansão Pokémon & Lab. de Fósseis',
    cityHub: 'Ilha de Cinnabar',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    landmarkName: '🦖 Laboratório de Restauração de Fósseis & Mansão Queimada (Diários de Mew)',
    landmarkDesc: 'Centro científico onde fósseis pré-históricos ganham vida e a Mansão guarda a Chave Secreta de Blaine.',
    type: 'route',
    recommendedLevel: 62,
    bgUrl: 'bg-26-cinnabar-manor.jpg',
    encounterPool: [
      { pokemonId: 126, weight: 16 }, // Magmar
      { pokemonId: 132, weight: 16 }, // Ditto
      { pokemonId: 77, weight: 14 },  // Ponyta
      { pokemonId: 78, weight: 10 },  // Rapidash
      { pokemonId: 139, weight: 10 }, // Omastar
      { pokemonId: 141, weight: 10 }, // Kabutops
      { pokemonId: 142, weight: 10 }, // Aerodactyl
      { pokemonId: 89, weight: 7 },   // Muk
      { pokemonId: 110, weight: 7 }   // Weezing
    ]
  },
  27: {
    number: 27,
    name: 'Ginásio de Cinnabar (Líder Blaine 🌋)',
    cityHub: 'Cinnabar Island',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    leaderName: 'Blaine',
    leaderTitle: 'O Mestre dos Enigmas Escaldantes',
    badgeReward: 'Insígnia do Vulcão',
    landmarkName: '🔥 Coliseu Vulcânico de Quiz do Cientista Blaine',
    landmarkDesc: 'Cratera geotérmica onde Blaine testa o conhecimento e a coragem dos treinadores com Arcanine e Magmar.',
    type: 'gym',
    recommendedLevel: 64,
    bgUrl: 'bg-27-blaine-volcano.jpg',
    encounterPool: [
      { pokemonId: 59, weight: 20 },  // Arcanine
      { pokemonId: 78, weight: 20 },  // Rapidash
      { pokemonId: 126, weight: 18 }, // Magmar
      { pokemonId: 38, weight: 16 },  // Ninetales
      { pokemonId: 136, weight: 12 }, // Flareon
      { pokemonId: 5, weight: 8 },    // Charmeleon
      { pokemonId: 6, weight: 6 }     // Charizard
    ]
  },
  28: {
    number: 28,
    name: 'Ginásio de Viridian (Líder Giovanni 🌍 • +1 Master Ball!)',
    cityHub: 'Viridian City',
    regionName: 'Vale Pastoral de Pallet & Viridian',
    leaderName: 'Giovanni',
    leaderTitle: 'O Chefe Supremo da Equipe Rocket & Líder da Terra',
    badgeReward: 'Insígnia da Terra',
    landmarkName: '🌍 Ginásio Secreto de Viridian (Pisos Deslizantes)',
    landmarkDesc: 'O oitavo e último ginásio de Kanto! Derrote Giovanni para conquistar a 8ª Insígnia e +1 Master Ball.',
    type: 'gym',
    recommendedLevel: 68,
    bgUrl: 'bg-28-giovanni-citadel.jpg',
    encounterPool: [
      { pokemonId: 112, weight: 20 }, // Rhydon
      { pokemonId: 34, weight: 18 },  // Nidoking
      { pokemonId: 31, weight: 18 },  // Nidoqueen
      { pokemonId: 51, weight: 14 },  // Dugtrio
      { pokemonId: 28, weight: 12 },  // Sandslash
      { pokemonId: 76, weight: 10 },  // Golem
      { pokemonId: 53, weight: 8 }    // Persian
    ]
  },
  29: {
    number: 29,
    name: 'Rota 23 & Estrada da Vitória (Victory Road • Moltres)',
    cityHub: 'Victory Road',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    landmarkName: '🔥 Portões de Verificação das 8 Insígnias & Caverna da Vitória (Moltres)',
    landmarkDesc: 'Provação final de rocha e lava antes da Liga Índigo, guardada pela ave lendária do fogo Moltres.',
    type: 'route',
    recommendedLevel: 72,
    bgUrl: 'bg-29-victory-road.jpg',
    encounterPool: [
      { pokemonId: 68, weight: 14 },  // Machamp
      { pokemonId: 76, weight: 14 },  // Golem
      { pokemonId: 105, weight: 12 }, // Marowak
      { pokemonId: 28, weight: 12 },  // Sandslash
      { pokemonId: 57, weight: 10 },  // Primeape
      { pokemonId: 95, weight: 10 },  // Onix
      { pokemonId: 142, weight: 8 },  // Aerodactyl
      { pokemonId: 2, weight: 6 },    // Ivysaur
      { pokemonId: 8, weight: 6 },    // Wartortle
      { pokemonId: 146, weight: 8 }   // Moltres
    ]
  },
  30: {
    number: 30,
    name: 'Planalto Índigo (Elite dos Quatro & Campeão 🏆 • +1 Master Ball!)',
    cityHub: 'Planalto Índigo',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    leaderName: 'Lorelei, Bruno, Agatha, Lance & Campeão Blue',
    leaderTitle: 'A Elite dos Quatro & O Campeão da Liga Kanto',
    landmarkName: '🏆 Quartel-General da Liga Pokémon & Hall da Fama de Kanto',
    landmarkDesc: 'O ápice de Kanto! Enfrente Lorelei (Gelo), Bruno (Lutador), Agatha (Fantasma), Lance (Dragão) e o Campeão!',
    type: 'gym',
    recommendedLevel: 78,
    bgUrl: 'bg-30-indigo-plateau.jpg',
    encounterPool: [
      { pokemonId: 149, weight: 16 }, // Dragonite
      { pokemonId: 131, weight: 12 }, // Lapras
      { pokemonId: 65, weight: 12 },  // Alakazam
      { pokemonId: 94, weight: 12 },  // Gengar
      { pokemonId: 68, weight: 10 },  // Machamp
      { pokemonId: 130, weight: 10 }, // Gyarados
      { pokemonId: 103, weight: 10 }, // Exeggutor
      { pokemonId: 3, weight: 6 },    // Venusaur
      { pokemonId: 6, weight: 6 },    // Charizard
      { pokemonId: 9, weight: 6 }     // Blastoise
    ]
  },
  31: {
    number: 31,
    name: 'Raid Lendária: Santuário das Aves de Kanto (Articuno, Zapdos, Moltres)',
    cityHub: 'Ilhas Lendárias',
    regionName: 'Arquipélago Vulcânico & Planalto Índigo',
    landmarkName: '⚡ Altar Elemental da Tríade Alada de Kanto',
    landmarkDesc: 'Convergência climática suprema onde Articuno, Zapdos e Moltres surgem em batalhas de Raid.',
    type: 'raid',
    recommendedLevel: 84,
    bgUrl: 'bg-31-legendary-birds-altar.jpg',
    encounterPool: [
      { pokemonId: 144, weight: 33 }, // Articuno
      { pokemonId: 145, weight: 33 }, // Zapdos
      { pokemonId: 146, weight: 34 }  // Moltres
    ]
  },
  32: {
    number: 32,
    name: 'Raid Cerulean Cave & Santuário Mítico (Mewtwo & Mew)',
    cityHub: 'Cerulean Cave',
    regionName: 'Cabo Costeiro de Cerulean',
    landmarkName: '🧬 Masmorra Desconhecida (Unknown Dungeon) & Templo de Mew',
    landmarkDesc: 'Caverna restrita aos Campeões da Liga Índigo, lar do Pokémon genético Mewtwo e do mítico Mew.',
    type: 'raid',
    recommendedLevel: 92,
    bgUrl: 'bg-32-cerulean-cave-mew.jpg',
    encounterPool: [
      { pokemonId: 150, weight: 40 }, // Mewtwo
      { pokemonId: 151, weight: 40 }, // Mew
      { pokemonId: 149, weight: 10 }, // Dragonite
      { pokemonId: 132, weight: 5 },  // Ditto
      { pokemonId: 113, weight: 5 }   // Chansey
    ]
  }
};

