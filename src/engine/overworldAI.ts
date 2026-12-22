import {
  OverworldZoneMap,
  TileCoord,
  OVERWORLD_TILE_SIZE,
  isWalkableTile,
  tileToWorld,
  worldToTile
} from '../data/overworldMaps';

export type TrainerGoalKind =
  | 'patrol_grass'
  | 'chase_shiny'
  | 'approach_gym'
  | 'visit_pokecenter'
  | 'collect_item'
  | 'advance_gate'
  | 'manual_target'
  | 'manual_keys';

export interface OverworldControllerEvent {
  type: 'step' | 'grass_rustle' | 'encounter_trigger' | 'item_pickup' | 'advance_route' | 'center_arrived';
  tile?: TileCoord;
  itemIndex?: number;
  forcedPokemonId?: number;
  forceShiny?: boolean;
}

export interface TrainerBreadcrumb {
  x: number;
  z: number;
  yaw: number;
}

/**
 * 4-directional grid A* pathfinder across walkable Kanto terrain (automatically routes over bridges!).
 */
export function findTilePath(
  map: OverworldZoneMap,
  start: TileCoord,
  goal: TileCoord
): TileCoord[] {
  if (start.tx === goal.tx && start.tz === goal.tz) return [goal];
  if (!isWalkableTile(map.tiles[goal.tz]?.[goal.tx])) {
    // Try nearest walkable neighbor to goal
    const dirs = [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0]
    ];
    let fallback: TileCoord | null = null;
    for (const [dx, dz] of dirs) {
      const nx = goal.tx + dx;
      const nz = goal.tz + dz;
      if (isWalkableTile(map.tiles[nz]?.[nx])) {
        fallback = { tx: nx, tz: nz };
        break;
      }
    }
    if (!fallback) return [];
    goal = fallback;
  }

  const key = (tx: number, tz: number) => tz * map.cols + tx;
  const open: { tx: number; tz: number; g: number; f: number }[] = [
    {
      tx: start.tx,
      tz: start.tz,
      g: 0,
      f: Math.abs(goal.tx - start.tx) + Math.abs(goal.tz - start.tz)
    }
  ];
  const gScore = new Map<number, number>([[key(start.tx, start.tz), 0]]);
  const cameFrom = new Map<number, TileCoord>();
  const closed = new Set<number>();

  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0]
  ];

  while (open.length > 0) {
    // Pop lowest f-score node
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const curr = open.splice(bestIdx, 1)[0];
    const currKey = key(curr.tx, curr.tz);

    if (curr.tx === goal.tx && curr.tz === goal.tz) {
      const path: TileCoord[] = [];
      let trace: TileCoord | undefined = { tx: curr.tx, tz: curr.tz };
      while (trace) {
        path.push(trace);
        const tk = key(trace.tx, trace.tz);
        if (trace.tx === start.tx && trace.tz === start.tz) break;
        trace = cameFrom.get(tk);
      }
      path.reverse();
      return path;
    }

    closed.add(currKey);

    for (const [dx, dz] of dirs) {
      const nx = curr.tx + dx;
      const nz = curr.tz + dz;
      if (nx < 0 || nx >= map.cols || nz < 0 || nz >= map.rows) continue;
      const tile = map.tiles[nz][nx];
      if (!isWalkableTile(tile)) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;

      // Slight preference for roads/bridges/plazas so Trainer naturally follows real Kanto paths!
      const stepCost = tile === 'road' || tile === 'bridge' || tile === 'plaza' ? 1.0 : tile === 'tall_grass' ? 1.25 : 1.1;
      const tentativeG = curr.g + stepCost;
      const prevG = gScore.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(nk, { tx: curr.tx, tz: curr.tz });
        gScore.set(nk, tentativeG);
        const h = Math.abs(goal.tx - nx) + Math.abs(goal.tz - nz);
        const existing = open.find((n) => n.tx === nx && n.tz === nz);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ tx: nx, tz: nz, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}

export class OverworldController {
  public map: OverworldZoneMap;
  public x: number;
  public z: number;
  public yaw: number = Math.PI; // Facing North (-Z) initially
  public isMoving: boolean = false;
  public stridePhase: number = 0;
  public goalKind: TrainerGoalKind = 'patrol_grass';
  public statusLabel: string = 'Explorando a rota...';

  // Partner Pokémon position smoothly trailing behind the Trainer
  public partnerX: number;
  public partnerZ: number;
  public partnerYaw: number = Math.PI;
  public partnerMoving: boolean = false;

  // Encounter state
  public encounterCharge: number = 0; // 0..1; triggers encounter at 1.0
  public alertTimer: number = 0; // > 0 means "!" exclamation bubble is playing before battle transition
  public isHealingWalk: boolean = false;

  private path: TileCoord[] = [];
  private pathIndex: number = 0;
  private trail: TrainerBreadcrumb[] = [];
  private lastTileKey: string = '';
  private stepDistanceAccum: number = 0;
  private manualOverrideTimer: number = 0;
  private activeItemTargetIdx: number = -1;
  private pendingEncounterPokemonId?: number;
  private pendingEncounterShiny: boolean = false;
  private encounterTriggeredThisCycle: boolean = false;

  constructor(map: OverworldZoneMap, initialPos?: { x: number; z: number; yaw?: number }) {
    this.map = map;
    const spawnW = initialPos || tileToWorld(map.spawnTile.tx, map.spawnTile.tz);
    this.x = spawnW.x;
    this.z = spawnW.z;
    this.yaw = initialPos?.yaw ?? Math.PI;
    this.partnerX = this.x;
    this.partnerZ = this.z + 1.45;
    this.partnerYaw = this.yaw;

    // Seed initial breadcrumb trail behind trainer so partner starts neatly behind
    for (let i = 0; i < 16; i++) {
      const frac = i / 15;
      this.trail.push({
        x: this.x,
        z: this.z + 1.45 * (1 - frac),
        yaw: this.yaw
      });
    }
  }

  public setManualTargetTile(tile: TileCoord) {
    if (!isWalkableTile(this.map.tiles[tile.tz]?.[tile.tx])) return;
    const cur = worldToTile(this.x, this.z);
    const nextPath = findTilePath(this.map, cur, tile);
    if (nextPath.length > 0) {
      this.path = nextPath;
      this.pathIndex = 0;
      this.goalKind = 'manual_target';
      this.manualOverrideTimer = 4.2;
      this.statusLabel = '🧭 Indo ao local clicado...';
    }
  }

  public resetEncounterLock() {
    this.encounterCharge = 0;
    this.alertTimer = 0;
    this.pendingEncounterPokemonId = undefined;
    this.pendingEncounterShiny = false;
    this.encounterTriggeredThisCycle = false;
  }

  private pickNextAutoGoal(opts: {
    shouldHeal: boolean;
    shouldAdvanceRoute: boolean;
    isGymOrRaid: boolean;
    availableItemIndices: number[];
    shinyWildTarget?: { tile: TileCoord; pokemonId: number } | null;
  }) {
    const cur = worldToTile(this.x, this.z);

    // Priority 1: Walk to Pokémon Center when healing!
    if (opts.shouldHeal && this.map.pokeCenterDoorTile) {
      this.isHealingWalk = true;
      this.goalKind = 'visit_pokecenter';
      this.statusLabel = '🏥 Correndo ao Centro Pokémon...';
      this.path = findTilePath(this.map, cur, this.map.pokeCenterDoorTile);
      this.pathIndex = 0;
      return;
    }
    this.isHealingWalk = false;

    // Priority 1.5: If a visible Sparkling SHINY is peeking out of tall grass, sprint right to it!
    if (opts.shinyWildTarget) {
      const p = findTilePath(this.map, cur, opts.shinyWildTarget.tile);
      if (p.length > 0) {
        this.goalKind = 'chase_shiny';
        this.statusLabel = '✨ SHINY avistado na grama alta! Correndo!';
        this.path = p;
        this.pathIndex = 0;
        return;
      }
    }

    // Priority 2: Walk to Route Exit Gate if route auto-advance is ready!
    if (opts.shouldAdvanceRoute) {
      this.goalKind = 'advance_gate';
      this.statusLabel = '🚩 Seguindo para a próxima zona de Kanto!';
      this.path = findTilePath(this.map, cur, this.map.exitGateTile);
      this.pathIndex = 0;
      return;
    }

    // Priority 3: Detour to pick up a gleaming Overworld Item PokéBall if one is available
    if (opts.availableItemIndices.length > 0 && Math.random() < 0.35) {
      const chosenIdx = opts.availableItemIndices[Math.floor(Math.random() * opts.availableItemIndices.length)];
      const spot = this.map.itemBallSpots[chosenIdx];
      if (spot) {
        const p = findTilePath(this.map, cur, spot);
        if (p.length > 0) {
          this.activeItemTargetIdx = chosenIdx;
          this.goalKind = 'collect_item';
          this.statusLabel = '🔴 Recolhendo Item na rota...';
          this.path = p;
          this.pathIndex = 0;
          return;
        }
      }
    }

    // Priority 4: On Gym / Raid zones, walk straight up to the Gym / Altar entrance!
    if (opts.isGymOrRaid && this.map.gymDoorTile) {
      this.goalKind = 'approach_gym';
      this.statusLabel = '🏟️ Caminhando até a entrada da Arena...';
      const distToGym = Math.hypot(cur.tx - this.map.gymDoorTile.tx, cur.tz - this.map.gymDoorTile.tz);
      if (distToGym <= 1.2) {
        // Patrol right in front of Gym steps briefly before challenging
        const altTile: TileCoord = {
          tx: Math.max(2, Math.min(this.map.cols - 3, this.map.gymDoorTile.tx + (Math.random() > 0.5 ? 2 : -2))),
          tz: Math.min(this.map.rows - 3, this.map.gymDoorTile.tz + 1)
        };
        this.path = findTilePath(this.map, cur, isWalkableTile(this.map.tiles[altTile.tz]?.[altTile.tx]) ? altTile : this.map.gymDoorTile);
      } else {
        this.path = findTilePath(this.map, cur, this.map.gymDoorTile);
      }
      this.pathIndex = 0;
      return;
    }

    // Priority 5: Patrol swaying tall grass patches to hunt wild Pokémon!
    if (this.map.tallGrassTiles.length > 0) {
      this.goalKind = 'patrol_grass';
      this.statusLabel = '🌿 Procurando Pokémon na grama alta...';
      const inGrass = this.map.tiles[cur.tz]?.[cur.tx] === 'tall_grass';
      // If already in tall grass, patrol nearby tiles inside the same patch; otherwise head to a close grass clearing!
      const nearby = this.map.tallGrassTiles.filter((cand) => {
        const d = Math.hypot(cand.tx - cur.tx, cand.tz - cur.tz);
        return inGrass ? d >= 2 && d <= 5.5 : d >= 2.5 && d <= 11;
      });
      const pool = nearby.length > 0 ? nearby : this.map.tallGrassTiles;
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.path = findTilePath(this.map, cur, chosen);
      this.pathIndex = 0;
      return;
    }

    // Fallback: patrol towards exit gate
    this.goalKind = 'patrol_grass';
    this.statusLabel = '🧭 Explorando a região...';
    this.path = findTilePath(this.map, cur, this.map.exitGateTile);
    this.pathIndex = 0;
  }

  public update(
    dtRaw: number,
    opts: {
      gameSpeed: number;
      autoWalk: boolean;
      bikeActive?: boolean;
      shouldHeal: boolean;
      shouldAdvanceRoute: boolean;
      isGymOrRaid: boolean;
      availableItemIndices: number[];
      shinyWildTarget?: { tile: TileCoord; pokemonId: number } | null;
      manualInput: { dx: number; dz: number };
      canTriggerEncounter: boolean;
    }
  ): OverworldControllerEvent[] {
    const dt = Math.min(dtRaw, 0.05);
    const events: OverworldControllerEvent[] = [];

    // If "!" alert pause is playing right before battle transition, hold movement cleanly
    if (this.alertTimer > 0) {
      this.isMoving = false;
      this.partnerMoving = false;
      this.alertTimer -= dt;
      if (this.alertTimer <= 0 && !this.encounterTriggeredThisCycle) {
        this.encounterTriggeredThisCycle = true;
        events.push({
          type: 'encounter_trigger',
          forcedPokemonId: this.pendingEncounterPokemonId,
          forceShiny: this.pendingEncounterShiny
        });
      }
      return events;
    }

    const speedMult = opts.gameSpeed === 3 ? 1.85 : opts.gameSpeed === 2 ? 1.38 : 1.0;
    const bikeMult = opts.bikeActive ? 1.48 : 1.0;
    const moveSpeed = (opts.shouldHeal ? 5.6 : 4.2) * speedMult * bikeMult;

    // 1. Check WASD / Arrow manual keyboard steering
    const hasKeyInput = Math.abs(opts.manualInput.dx) > 0.05 || Math.abs(opts.manualInput.dz) > 0.05;
    if (hasKeyInput) {
      this.manualOverrideTimer = 4.0;
      this.goalKind = 'manual_keys';
      this.statusLabel = '🎮 Controle Manual (WASD / Setas)';
      this.path = [];
      const len = Math.hypot(opts.manualInput.dx, opts.manualInput.dz);
      const vx = (opts.manualInput.dx / len) * moveSpeed * dt;
      const vz = (opts.manualInput.dz / len) * moveSpeed * dt;

      const tryMove = (nx: number, nz: number) => {
        const t = worldToTile(nx, nz);
        if (isWalkableTile(this.map.tiles[t.tz]?.[t.tx])) {
          this.x = nx;
          this.z = nz;
          return true;
        }
        return false;
      };

      const movedX = tryMove(this.x + vx, this.z);
      const movedZ = tryMove(this.x, this.z + vz);
      this.isMoving = movedX || movedZ;
      if (this.isMoving) {
        const targetYaw = Math.atan2(vx, vz);
        this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 12));
      }
    } else {
      if (this.manualOverrideTimer > 0) {
        this.manualOverrideTimer = Math.max(0, this.manualOverrideTimer - dt);
      }

      // Immediately switch to Pokémon Center if heal state begins!
      if (opts.shouldHeal && !this.isHealingWalk && this.map.pokeCenterDoorTile) {
        this.pickNextAutoGoal(opts);
      } else if (!opts.shouldHeal && this.isHealingWalk) {
        this.isHealingWalk = false;
        this.path = [];
      }

      // Replan automatically when Auto-Walk is ON and current path finished
      if (opts.autoWalk && this.manualOverrideTimer <= 0 && this.pathIndex >= this.path.length) {
        this.pickNextAutoGoal(opts);
      }

      // Follow active waypoint path
      if (this.pathIndex < this.path.length) {
        const wpTile = this.path[this.pathIndex];
        const wpWorld = tileToWorld(wpTile.tx, wpTile.tz);
        const dx = wpWorld.x - this.x;
        const dz = wpWorld.z - this.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.14) {
          this.x = wpWorld.x;
          this.z = wpWorld.z;
          this.pathIndex++;
          if (this.pathIndex >= this.path.length) {
            // Arrived at goal!
            if (this.goalKind === 'visit_pokecenter') {
              events.push({ type: 'center_arrived', tile: wpTile });
              this.statusLabel = '❤️ Curando equipe no Centro Pokémon...';
            } else if (this.goalKind === 'advance_gate') {
              events.push({ type: 'advance_route', tile: wpTile });
            } else if (this.goalKind === 'collect_item' && this.activeItemTargetIdx >= 0) {
              events.push({ type: 'item_pickup', itemIndex: this.activeItemTargetIdx, tile: wpTile });
              this.activeItemTargetIdx = -1;
            } else if (this.goalKind === 'chase_shiny' && opts.shinyWildTarget && opts.canTriggerEncounter && !opts.shouldHeal) {
              this.encounterCharge = 1.0;
              this.pendingEncounterPokemonId = opts.shinyWildTarget.pokemonId;
              this.pendingEncounterShiny = true;
              this.alertTimer = opts.gameSpeed === 3 ? 0.28 : 0.52;
              this.statusLabel = '✨❗ SHINY SELVAGEM ENCONTRADO!';
            } else if (this.goalKind === 'approach_gym' && opts.canTriggerEncounter && !opts.shouldHeal) {
              this.encounterCharge = 1.0;
              this.alertTimer = opts.gameSpeed === 3 ? 0.24 : opts.gameSpeed === 2 ? 0.34 : 0.48;
              this.statusLabel = '❗ Desafiando o Ginásio!';
            }
          }
        } else {
          const step = Math.min(dist, moveSpeed * dt);
          this.x += (dx / dist) * step;
          this.z += (dz / dist) * step;
          const targetYaw = Math.atan2(dx, dz);
          this.yaw = lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 11));
          this.isMoving = true;
        }
      } else {
        this.isMoving = false;
      }
    }

    // 2. Check proximity pickup of any gleaming Overworld Item PokéBall
    for (const idx of opts.availableItemIndices) {
      const spot = this.map.itemBallSpots[idx];
      if (!spot) continue;
      const w = tileToWorld(spot.tx, spot.tz);
      if (Math.hypot(this.x - w.x, this.z - w.z) < 0.9) {
        events.push({ type: 'item_pickup', itemIndex: idx, tile: spot });
        if (this.activeItemTargetIdx === idx) this.activeItemTargetIdx = -1;
      }
    }

    // 3. Stride cycle, tile transition events & encounter charging in tall grass
    const curTile = worldToTile(this.x, this.z);
    const curTileType = this.map.tiles[curTile.tz]?.[curTile.tx] || 'grass_short';
    const tileKey = `${curTile.tx},${curTile.tz}`;

    if (this.isMoving) {
      this.stridePhase += dt * (8.5 * speedMult);
      this.stepDistanceAccum += moveSpeed * dt;

      if (this.stepDistanceAccum >= OVERWORLD_TILE_SIZE * 0.85) {
        this.stepDistanceAccum = 0;
        events.push({ type: 'step', tile: curTile });
      }

      if (tileKey !== this.lastTileKey) {
        this.lastTileKey = tileKey;
        if (curTileType === 'tall_grass') {
          events.push({ type: 'grass_rustle', tile: curTile });
        }
      }

      // Record breadcrumb for Partner Pokémon follower
      const lastB = this.trail[this.trail.length - 1];
      if (!lastB || Math.hypot(this.x - lastB.x, this.z - lastB.z) > 0.16) {
        this.trail.push({ x: this.x, z: this.z, yaw: this.yaw });
        if (this.trail.length > 48) this.trail.shift();
      }

      // Charge wild encounter while walking in tall grass (or near Gym steps!)
      if (opts.canTriggerEncounter && !opts.shouldHeal && !this.encounterTriggeredThisCycle) {
        if (curTileType === 'tall_grass') {
          const chargeRate = (opts.gameSpeed === 3 ? 0.92 : opts.gameSpeed === 2 ? 0.56 : 0.34);
          this.encounterCharge += dt * chargeRate;
          if (this.encounterCharge >= 1.0) {
            this.alertTimer = opts.gameSpeed === 3 ? 0.24 : opts.gameSpeed === 2 ? 0.34 : 0.48;
            this.statusLabel = '❗ Pokémon selvagem encontrado!';
          }
        } else if (opts.isGymOrRaid && this.map.gymDoorTile) {
          const gW = tileToWorld(this.map.gymDoorTile.tx, this.map.gymDoorTile.tz);
          if (Math.hypot(this.x - gW.x, this.z - gW.z) < 2.2) {
            this.encounterCharge += dt * (opts.gameSpeed === 3 ? 1.1 : 0.55);
            if (this.encounterCharge >= 1.0) {
              this.alertTimer = opts.gameSpeed === 3 ? 0.24 : 0.42;
              this.statusLabel = '❗ Desafio na Arena!';
            }
          }
        }
      }
    }

    // 4. Smoothly advance Partner Pokémon along the Trainer's breadcrumb trail (~1.55 units behind)
    const followDist = 1.55;
    let targetX = this.partnerX;
    let targetZ = this.partnerZ;
    let targetYaw = this.partnerYaw;

    // Walk backward from end of trail to find point at followDist behind Trainer
    let accum = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i];
      const b = this.trail[i - 1];
      const seg = Math.hypot(a.x - b.x, a.z - b.z);
      if (accum + seg >= followDist) {
        const remain = followDist - accum;
        const frac = seg > 1e-4 ? remain / seg : 0;
        targetX = a.x + (b.x - a.x) * frac;
        targetZ = a.z + (b.z - a.z) * frac;
        targetYaw = a.yaw;
        break;
      }
      accum += seg;
      targetX = b.x;
      targetZ = b.z;
      targetYaw = b.yaw;
    }

    const pdx = targetX - this.partnerX;
    const pdz = targetZ - this.partnerZ;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist > 0.06) {
      const pLerp = Math.min(1, dt * (6.8 * speedMult));
      this.partnerX += pdx * pLerp;
      this.partnerZ += pdz * pLerp;
      const moveYaw = Math.atan2(pdx, pdz);
      this.partnerYaw = lerpAngle(this.partnerYaw, pDist > 0.25 ? moveYaw : targetYaw, Math.min(1, dt * 10));
      this.partnerMoving = true;
    } else {
      this.partnerMoving = false;
    }

    return events;
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
