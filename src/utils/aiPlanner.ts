import { Door, Hero, Monster, Quest } from '../types/heroquest';
import { canCrossBoundary, getRoomAtCoord, hasLineOfSight } from './pathfinding';

export interface Point {
  x: number;
  y: number;
}

export type AIIntent =
  | 'combat'
  | 'explore'
  | 'loot'
  | 'escape'
  | 'escort'
  | 'retreat'
  | 'regroup';

export type AIPlan =
  | { kind: 'attack'; monsterId: string; reason: string }
  | { kind: 'openDoor'; doorId: string; reason: string }
  | { kind: 'move'; x: number; y: number; path: Point[]; intent: AIIntent; reason: string }
  | { kind: 'searchTraps'; reason: string }
  | { kind: 'searchTreasure'; reason: string }
  | { kind: 'searchFurniture'; furnitureId: string; reason: string }
  | { kind: 'disarmTrap'; reason: string }
  | { kind: 'escape'; reason: string }
  | { kind: 'endTurn'; reason: string };

export interface AIPlanInput {
  hero: Hero;
  quest: Quest;
  heroes: Hero[];
  movementRemaining: number;
  hasActed: boolean;
  objectiveComplete: boolean;
  /** Tiles the party has seen (revealed rooms + corridor in sight). */
  seenTiles: Set<string>;
  /** Tiles any hero has actually stood on. */
  stoodTiles: Set<string>;
  /** Tiles this hero already stepped on this turn (anti-oscillation). */
  visitedThisTurn: Set<string>;
  /** Corridor tiles where traps were already searched (avoid repeats). */
  trapSearchTiles: Set<string>;
}

const key = (p: Point) => `${p.x},${p.y}`;
const manhattan = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const chebyshev = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

interface PathResult {
  path: Point[];
  cost: number;
}

/**
 * Dijkstra over the board with HeroQuest movement rules: walls and closed
 * doors block, furniture and revealed monsters block, allies can be passed
 * through but not stopped on, detected traps and tiles next to monsters
 * cost extra so routes bend around danger instead of through it.
 */
function findPath(
  hero: Hero,
  quest: Quest,
  heroes: Hero[],
  start: Point,
  isGoal: (pt: Point) => boolean,
  input: AIPlanInput,
  maxSteps = 90
): PathResult | null {
  if (isGoal(start)) return { path: [], cost: 0 };
  const allies = heroes.filter((h) => !h.isDead && h.id !== hero.id);
  const monsters = quest.monsters.filter((m) => !m.isDead && m.revealed);
  const rescue = quest.rescueTarget;
  const passWalls = Boolean(hero.passThroughRock);
  const passMonsters = Boolean(hero.veilOfMist);

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const pointOf = new Map<string, Point>();
  const startKey = key(start);
  dist.set(startKey, 0);
  pointOf.set(startKey, start);
  // Small grid: a simple array-based priority queue is plenty.
  const open: { k: string; cost: number; steps: number }[] = [{ k: startKey, cost: 0, steps: 0 }];
  const stepsOf = new Map<string, number>([[startKey, 0]]);

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[bestIdx].cost) bestIdx = i;
    const { k: curKey, cost: curCost, steps: curSteps } = open.splice(bestIdx, 1)[0];
    if (curCost > (dist.get(curKey) ?? Infinity)) continue;
    const cur = pointOf.get(curKey)!;
    if (curSteps >= maxSteps) continue;

    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= quest.mapWidth || ny < 0 || ny >= quest.mapHeight) continue;
      if (!passWalls && !canCrossBoundary(cur.x, cur.y, nx, ny, quest.rooms, quest.doors)) continue;
      if (quest.furniture.some((f) => nx >= f.x && nx < f.x + f.w && ny >= f.y && ny < f.y + f.h)) continue;
      const monsterHere = monsters.some((m) => m.x === nx && m.y === ny);
      if (monsterHere && !passMonsters) continue;
      const room = getRoomAtCoord(nx, ny, quest.rooms);
      if (room && !room.revealed && !passWalls) continue;

      let stepCost = 1;
      const trap = quest.traps.find((t) => t.x === nx && t.y === ny && !t.sprung);
      if (trap?.detected) stepCost += 10;
      if (monsters.some((m) => chebyshev(m, { x: nx, y: ny }) <= 1)) stepCost += 1.2;
      if (input.visitedThisTurn.has(`${nx},${ny}`)) stepCost += 0.6;
      if (!input.seenTiles.has(`${nx},${ny}`) && !room) stepCost += 0.15;

      const nKey = `${nx},${ny}`;
      const nCost = curCost + stepCost;
      if (nCost >= (dist.get(nKey) ?? Infinity)) continue;
      dist.set(nKey, nCost);
      prev.set(nKey, curKey);
      pointOf.set(nKey, { x: nx, y: ny });
      stepsOf.set(nKey, curSteps + 1);

      const stoppable =
        !monsterHere &&
        !allies.some((h) => h.x === nx && h.y === ny) &&
        !(rescue && !rescue.isDead && !rescue.escaped && rescue.x === nx && rescue.y === ny);
      if (stoppable && isGoal({ x: nx, y: ny })) {
        const path: Point[] = [];
        let walk: string | undefined = nKey;
        while (walk && walk !== startKey) {
          path.unshift(pointOf.get(walk)!);
          walk = prev.get(walk);
        }
        return { path, cost: nCost };
      }
      open.push({ k: nKey, cost: nCost, steps: curSteps + 1 });
    }
  }
  return null;
}

/** Farthest stoppable tile along `path` within the movement budget. */
function truncatePath(
  path: Point[],
  movement: number,
  hero: Hero,
  quest: Quest,
  heroes: Hero[]
): Point[] {
  const allies = heroes.filter((h) => !h.isDead && h.id !== hero.id);
  const rescue = quest.rescueTarget;
  let lastGood = 0;
  const limit = Math.min(path.length, movement);
  for (let i = 0; i < limit; i++) {
    const pt = path[i];
    const trap = quest.traps.find((t) => t.x === pt.x && t.y === pt.y && t.detected && !t.sprung);
    if (trap && hero.heroClass !== 'dwarf') break; // stop before a known trap
    const occupied =
      allies.some((h) => h.x === pt.x && h.y === pt.y) ||
      quest.monsters.some((m) => !m.isDead && m.revealed && m.x === pt.x && m.y === pt.y) ||
      Boolean(rescue && !rescue.isDead && !rescue.escaped && rescue.x === pt.x && rescue.y === pt.y);
    if (!occupied) lastGood = i + 1;
  }
  return path.slice(0, lastGood);
}

function movePlan(
  result: PathResult | null,
  input: AIPlanInput,
  intent: AIIntent,
  reason: string
): AIPlan | null {
  if (!result || result.path.length === 0 || input.movementRemaining <= 0) return null;
  const walked = truncatePath(result.path, input.movementRemaining, input.hero, input.quest, input.heroes);
  if (walked.length === 0) return null;
  const dest = walked[walked.length - 1];
  if (dest.x === input.hero.x && dest.y === input.hero.y) return null;
  return { kind: 'move', x: dest.x, y: dest.y, path: walked, intent, reason };
}

/** Monsters the party can actually know about (revealed and in sight). */
function knownMonsters(input: AIPlanInput): Monster[] {
  const { quest, heroes } = input;
  return quest.monsters.filter((m) => {
    if (m.isDead || !m.revealed) return false;
    const room = getRoomAtCoord(m.x, m.y, quest.rooms);
    if (room) return room.revealed;
    return heroes.some((h) => !h.isDead && Math.hypot(h.x - m.x, h.y - m.y) <= 6.5);
  });
}

function doorSides(door: Door): Point[] {
  return [door.tileA, door.tileB].filter(Boolean) as Point[];
}

function sideKnown(side: Point, input: AIPlanInput): boolean {
  const room = getRoomAtCoord(side.x, side.y, input.quest.rooms);
  if (room) return room.revealed;
  return (
    input.seenTiles.has(key(side)) ||
    input.heroes.some((h) => !h.isDead && Math.hypot(h.x - side.x, h.y - side.y) <= 5.5)
  );
}

/** Closed doors the party knows about and has not opened yet. */
export function frontierDoors(input: AIPlanInput): Door[] {
  return input.quest.doors.filter((d) => {
    if (d.isOpen) return false;
    if (d.isSecret && !d.revealed) return false;
    return doorSides(d).some((s) => sideKnown(s, input));
  });
}

function doorValue(door: Door, input: AIPlanInput): number {
  // Lower is more attractive: unexplored room first, known shortcut last.
  const rooms = doorSides(door)
    .map((s) => getRoomAtCoord(s.x, s.y, input.quest.rooms))
    .filter(Boolean);
  if (rooms.some((r) => r && !r.revealed)) return -6;
  const unentered = rooms.some(
    (r) =>
      r &&
      r.revealed &&
      ![...input.stoodTiles].some((t) => {
        const [x, y] = t.split(',').map(Number);
        return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
      })
  );
  if (unentered) return -3;
  return 4;
}

function pathToDoor(hero: Hero, door: Door, input: AIPlanInput): PathResult | null {
  const goals = doorSides(door).filter((s) => sideKnown(s, input));
  const goalSet = new Set((goals.length ? goals : doorSides(door)).map(key));
  // Standing next to the door leaf also counts: opening works from there.
  return findPath(
    hero,
    input.quest,
    input.heroes,
    { x: hero.x, y: hero.y },
    (pt) => goalSet.has(key(pt)) || manhattan(pt, door) <= 1,
    input
  );
}

interface FrontierChoice {
  door: Door;
  result: PathResult;
  score: number;
}

/**
 * Pick this hero's exploration door. Other AI companions claim their own
 * nearest frontier first (in party order) so the group spreads out instead
 * of queueing at the same door; a human already heading for a door makes
 * it less attractive too.
 */
function chooseFrontier(input: AIPlanInput): FrontierChoice | null {
  const { hero, heroes } = input;
  const doors = frontierDoors(input);
  if (doors.length === 0) return null;

  const claimed = new Set<string>();
  for (const other of heroes) {
    if (!other.isAI || other.isDead || other.id === hero.id) continue;
    let best: { door: Door; steps: number } | null = null;
    for (const door of doors) {
      if (claimed.has(door.id)) continue;
      const res = pathToDoor(other, door, input);
      if (res && (!best || res.path.length < best.steps)) best = { door, steps: res.path.length };
    }
    if (best) claimed.add(best.door.id);
  }

  const humans = heroes.filter((h) => !h.isAI && !h.isDead);
  const roleBias =
    hero.heroClass === 'wizard' &&
    heroes.some((h) => !h.isDead && (h.heroClass === 'barbarian' || h.heroClass === 'dwarf'))
      ? 5 // the wizard does not lead through unknown doors
      : hero.heroClass === 'barbarian' || hero.heroClass === 'dwarf'
        ? -2
        : 0;

  let best: FrontierChoice | null = null;
  for (const door of doors) {
    const result = pathToDoor(hero, door, input);
    if (!result) continue;
    let score = result.path.length + doorValue(door, input) + roleBias;
    // Spread out, but not at any price: a claimed door nearby still beats
    // wandering off alone to a far one.
    if (claimed.has(door.id)) score += 22;
    if (humans.some((h) => manhattan(h, door) <= 3)) score += 5;
    const danger = knownMonsters(input).filter((m) => manhattan(m, door) <= 3).length;
    score += danger * 3;
    const nearestAlly = Math.min(
      ...heroes.filter((h) => !h.isDead && h.id !== hero.id).map((h) => manhattan(h, door)),
      99
    );
    // Cohesion: doors far from the rest of the party are much less
    // attractive, especially for a wounded hero.
    score += Math.max(0, nearestAlly - 6) * 1.6;
    if (nearestAlly > 10 && hero.bodyPoints <= hero.maxBodyPoints / 2) score += 8;
    if (!best || score < best.score) best = { door, result, score };
  }
  return best;
}

function targetScore(m: Monster, input: AIPlanInput): number {
  let score = 0;
  if (m.isBoss) score += 30;
  if (m.bodyPoints <= 2) score += 18; // finish it
  score += m.attackDice * 3;
  score -= m.bodyPoints;
  const weakAllyThreatened = input.heroes.some(
    (h) => !h.isDead && h.bodyPoints <= 3 && chebyshev(h, m) <= 1
  );
  if (weakAllyThreatened) score += 16;
  const rescue = input.quest.rescueTarget;
  if (rescue?.freed && !rescue.isDead && chebyshev(rescue, m) <= 2) score += 20;
  return score;
}

export function planAIHeroTurn(input: AIPlanInput): AIPlan {
  const { hero, quest, heroes, movementRemaining, hasActed } = input;
  const exit = quest.exitPosition;
  const rescue = quest.rescueTarget;
  const monsters = knownMonsters(input);
  const heroRoom = getRoomAtCoord(hero.x, hero.y, quest.rooms);
  const adjacentMonsters = monsters.filter(
    (m) =>
      chebyshev(hero, m) === 1 &&
      canCrossBoundary(hero.x, hero.y, m.x, m.y, quest.rooms, quest.doors)
  );

  // ── Objective done: get out, fighting through if the way is blocked ────
  if (input.objectiveComplete) {
    if (hero.x === exit.x && hero.y === exit.y) return { kind: 'escape', reason: 'objetivo cumplido' };
    if (!hasActed && adjacentMonsters.length > 0) {
      const target = [...adjacentMonsters].sort((a, b) => targetScore(b, input) - targetScore(a, input))[0];
      return { kind: 'attack', monsterId: target.id, reason: `abrirse paso: ${target.name}` };
    }
    if (movementRemaining > 0) {
      const plan =
        movePlan(
          findPath(hero, quest, heroes, hero, (pt) => pt.x === exit.x && pt.y === exit.y, input),
          input,
          'escape',
          'hacia la escalera'
        ) ||
        movePlan(
          findPath(hero, quest, heroes, hero, (pt) => manhattan(pt, exit) <= 2, input),
          input,
          'escape',
          'hacia la escalera'
        ) ||
        movePlan(
          findPath(
            hero,
            quest,
            heroes,
            hero,
            (pt) => manhattan(pt, exit) < manhattan(hero, exit),
            input,
            movementRemaining
          ),
          input,
          'escape',
          'acercarse a la escalera'
        );
      if (plan) return plan;
      // A monster is plugging the corridor: go and shift it.
      const blocker = monsters
        .map((m) => ({
          m,
          result: findPath(
            hero,
            quest,
            heroes,
            hero,
            (pt) =>
              chebyshev(pt, m) === 1 &&
              canCrossBoundary(pt.x, pt.y, m.x, m.y, quest.rooms, quest.doors),
            input
          ),
        }))
        .filter(({ result }) => result)
        .sort((a, b) => (a.result?.path.length ?? 99) - (b.result?.path.length ?? 99))[0];
      if (blocker?.result) {
        const plan = movePlan(blocker.result, input, 'combat', `despejar la salida: ${blocker.m.name}`);
        if (plan) return plan;
      }
    }
    return { kind: 'endTurn', reason: 'esperar a que se despeje la salida' };
  }

  // ── Critical retreat: do not die standing next to a monster ────────────
  if (
    hero.bodyPoints <= 2 &&
    adjacentMonsters.length > 0 &&
    movementRemaining > 0 &&
    !adjacentMonsters.some((m) => m.bodyPoints <= 1)
  ) {
    const reachable = findPath(
      hero,
      quest,
      heroes,
      hero,
      (pt) =>
        monsters.every((m) => chebyshev(pt, m) >= 2) &&
        heroes.some((h) => !h.isDead && h.id !== hero.id && manhattan(pt, h) <= 4),
      input,
      movementRemaining
    );
    const plan = movePlan(reachable, input, 'retreat', 'retirada táctica');
    if (plan) return plan;
  }

  // ── Attack what is in reach, best target first ──────────────────────────
  if (!hasActed) {
    const hasCrossbow = hero.inventory.some((i) => i.rangedAttack);
    const shootable = hasCrossbow
      ? monsters.filter(
          (m) =>
            manhattan(hero, m) > 1 &&
            manhattan(hero, m) <= 8 &&
            hasLineOfSight(hero, m, quest, 8) &&
            (m.isBoss || m.bodyPoints <= 2 || heroes.some((h) => !h.isDead && chebyshev(h, m) <= 1))
        )
      : [];
    const targets = [...adjacentMonsters, ...shootable].sort(
      (a, b) => targetScore(b, input) - targetScore(a, input)
    );
    if (targets.length > 0 && !(hero.heroClass === 'wizard' && hero.bodyPoints <= 2)) {
      return { kind: 'attack', monsterId: targets[0].id, reason: `atacar a ${targets[0].name}` };
    }
  }

  // ── Disarm / loot what is at hand (furniture search is a free action) ───
  const canDisarm =
    hero.heroClass === 'dwarf' || hero.inventory.some((i) => i.effect === 'trap_tool');
  if (!hasActed && canDisarm) {
    const trap = quest.traps.find(
      (t) =>
        t.detected &&
        !t.sprung &&
        manhattan(hero, t) === 1 &&
        canCrossBoundary(hero.x, hero.y, t.x, t.y, quest.rooms, quest.doors)
    );
    if (trap) return { kind: 'disarmTrap', reason: 'desarmar trampa' };
  }
  if (adjacentMonsters.length === 0) {
    const furn = quest.furniture.find(
      (f) =>
        !f.searched &&
        getRoomAtCoord(f.x, f.y, quest.rooms)?.revealed &&
        manhattan(hero, { x: f.x, y: f.y }) <= 1
    );
    if (furn) return { kind: 'searchFurniture', furnitureId: furn.id, reason: `registrar ${furn.name}` };
  }

  // ── Engage visible threats that matter, ignore distant patrols ─────────
  if (movementRemaining > 0 && monsters.length > 0) {
    const engageable = monsters
      .map((m) => {
        const result = findPath(
          hero,
          quest,
          heroes,
          hero,
          (pt) =>
            chebyshev(pt, m) === 1 &&
            canCrossBoundary(pt.x, pt.y, m.x, m.y, quest.rooms, quest.doors),
          input
        );
        return { m, result };
      })
      .filter(({ m, result }) => {
        if (!result) return false;
        const steps = result.path.length;
        const sameRoom = heroRoom && getRoomAtCoord(m.x, m.y, quest.rooms)?.id === heroRoom.id;
        const monsterRoom = getRoomAtCoord(m.x, m.y, quest.rooms);
        const threatening =
          heroes.some((h) => !h.isDead && chebyshev(h, m) <= 1) ||
          Boolean(
            monsterRoom &&
              heroes.some(
                (h) =>
                  !h.isDead &&
                  h.id !== hero.id &&
                  getRoomAtCoord(h.x, h.y, quest.rooms)?.id === monsterRoom.id
              )
          ) ||
          Boolean(rescue?.freed && !rescue.isDead && chebyshev(rescue, m) <= 3);
        if (hero.bodyPoints <= 2 && m.attackDice >= 3 && !threatening) return false;
        return (
          threatening ||
          sameRoom ||
          steps <= movementRemaining + 2 ||
          (m.isBoss && steps <= movementRemaining + 5)
        );
      })
      .sort((a, b) => targetScore(b.m, input) - (b.result?.path.length ?? 0) * 0.5 - (targetScore(a.m, input) - (a.result?.path.length ?? 0) * 0.5));
    if (engageable.length > 0) {
      const { m, result } = engageable[0];
      if (result && result.path.length > 0) {
        const plan = movePlan(result, input, 'combat', `hacia ${m.name}`);
        if (plan) return plan;
      }
    }
  }

  // ── Sir Ragnar: free him, then escort him ───────────────────────────────
  if (rescue && !rescue.isDead && !rescue.escaped) {
    const rescueRoom = getRoomAtCoord(rescue.x, rescue.y, quest.rooms);
    if (!rescue.freed && rescueRoom?.revealed && movementRemaining > 0) {
      const plan = movePlan(
        findPath(hero, quest, heroes, hero, (pt) => manhattan(pt, rescue) <= 1, input),
        input,
        'escort',
        'liberar a Sir Ragnar'
      );
      if (plan) return plan;
    }
    if (rescue.freed && movementRemaining > 0) {
      if (manhattan(hero, rescue) > 3) {
        const plan = movePlan(
          findPath(hero, quest, heroes, hero, (pt) => manhattan(pt, rescue) <= 2, input),
          input,
          'escort',
          'escoltar a Sir Ragnar'
        );
        if (plan) return plan;
      } else if (!(hero.x === exit.x && hero.y === exit.y)) {
        // Clear the way ahead of him without leaving him behind.
        const result = findPath(
          hero,
          quest,
          heroes,
          hero,
          (pt) => pt.x === exit.x && pt.y === exit.y,
          input
        );
        if (result) {
          const walked = truncatePath(result.path, movementRemaining, hero, quest, heroes).filter(
            (pt) => manhattan(pt, rescue) <= 6
          );
          if (walked.length > 0) {
            const dest = walked[walked.length - 1];
            return { kind: 'move', x: dest.x, y: dest.y, path: walked, intent: 'escort', reason: 'abrir camino a Sir Ragnar' };
          }
        }
      }
    }
  }

  // ── Clear-room routine: loot, treasure, traps, then move on ────────────
  const roomMonsters = heroRoom
    ? monsters.filter((m) => getRoomAtCoord(m.x, m.y, quest.rooms)?.id === heroRoom.id)
    : [];
  if (heroRoom && roomMonsters.length === 0) {
    if (movementRemaining > 0) {
      const loot = quest.furniture
        .filter(
          (f) => !f.searched && getRoomAtCoord(f.x, f.y, quest.rooms)?.id === heroRoom.id
        )
        .map((f) => ({
          f,
          result: findPath(
            hero,
            quest,
            heroes,
            hero,
            (pt) => manhattan(pt, { x: f.x, y: f.y }) <= 1,
            input
          ),
        }))
        .filter(({ result }) => result && result.path.length > 0 && result.path.length <= movementRemaining + 4)
        .sort((a, b) => (a.result?.path.length ?? 99) - (b.result?.path.length ?? 99))[0];
      if (loot?.result) {
        const plan = movePlan(loot.result, input, 'loot', `hacia ${loot.f.name}`);
        if (plan) return plan;
      }
    }
    if (!hasActed && !heroRoom.treasureSearched) {
      return { kind: 'searchTreasure', reason: 'buscar tesoro en la sala' };
    }
    if (
      !hasActed &&
      !heroRoom.trapsSearched &&
      (hero.heroClass === 'dwarf' ||
        quest.furniture.some(
          (f) => !f.searched && getRoomAtCoord(f.x, f.y, quest.rooms)?.id === heroRoom.id
        ))
    ) {
      return { kind: 'searchTraps', reason: 'buscar trampas en la sala' };
    }
  }

  // ── Explore: head for the assigned frontier door and open it ───────────
  const frontier = chooseFrontier(input);
  if (frontier) {
    const { door, result } = frontier;
    const atDoor = manhattan(hero, door) <= 1 || doorSides(door).some((s) => s.x === hero.x && s.y === hero.y);
    if (atDoor && adjacentMonsters.length === 0) {
      const leadsToUnexplored = doorSides(door).some((side) => {
        const room = getRoomAtCoord(side.x, side.y, quest.rooms);
        return room && !room.revealed;
      });
      const allyNear = heroes.some(
        (h) => !h.isDead && h.id !== hero.id && manhattan(h, hero) <= 7
      );
      // Clear known threats nearby before opening a new front.
      const nearbyThreat = monsters
        .filter((m) => manhattan(m, hero) <= 8)
        .sort((a, b) => manhattan(a, hero) - manhattan(b, hero))[0];
      if (leadsToUnexplored && nearbyThreat && movementRemaining > 0) {
        const plan = movePlan(
          findPath(
            hero,
            quest,
            heroes,
            hero,
            (pt) =>
              chebyshev(pt, nearbyThreat) === 1 &&
              canCrossBoundary(pt.x, pt.y, nearbyThreat.x, nearbyThreat.y, quest.rooms, quest.doors),
            input
          ),
          input,
          'combat',
          `limpiar antes de abrir: ${nearbyThreat.name}`
        );
        if (plan) return plan;
      }
      const livingAllies = heroes.some((h) => !h.isDead && h.id !== hero.id);
      if (leadsToUnexplored && livingAllies && !allyNear && hero.bodyPoints < hero.maxBodyPoints) {
        // Wait for the party instead of walking into the unknown alone.
        if (movementRemaining > 0) {
          const allies = heroes.filter((h) => !h.isDead && h.id !== hero.id);
          const nearest = allies.sort((a, b) => manhattan(hero, a) - manhattan(hero, b))[0];
          if (nearest) {
            const plan = movePlan(
              findPath(hero, quest, heroes, hero, (pt) => manhattan(pt, nearest) <= 3, input),
              input,
              'regroup',
              'esperar al grupo antes de abrir'
            );
            if (plan) return plan;
          }
        }
        return { kind: 'endTurn', reason: 'esperar al grupo antes de abrir' };
      }
      // Do not open a new room as the very last act of the round with no
      // movement left: Morcar would get the first word.
      const living = heroes.filter((h) => !h.isDead);
      const isLastToAct = living[living.length - 1]?.id === hero.id;
      if (!(hasActed && movementRemaining <= 0 && isLastToAct)) {
        return { kind: 'openDoor', doorId: door.id, reason: 'abrir puerta sin explorar' };
      }
      return { kind: 'endTurn', reason: 'esperar a la ronda siguiente para abrir' };
    }
    if (movementRemaining > 0) {
      const plan = movePlan(result, input, 'explore', 'hacia puerta sin abrir');
      if (plan) return plan;
    }
  }

  // ── No known doors: sweep unseen corridor / enter revealed rooms ───────
  if (movementRemaining > 0) {
    const sweep = findPath(
      hero,
      quest,
      heroes,
      hero,
      (pt) => {
        if (input.stoodTiles.has(key(pt))) return false;
        const room = getRoomAtCoord(pt.x, pt.y, quest.rooms);
        if (room) return room.revealed;
        return input.seenTiles.has(key(pt));
      },
      input
    );
    const plan = movePlan(sweep, input, 'explore', 'explorar zona nueva');
    if (plan) return plan;
  }

  // ── Secret doors may hide the way on: search once per area ─────────────
  if (
    !hasActed &&
    quest.doors.some((d) => d.isSecret && !d.revealed) &&
    !input.trapSearchTiles.has(key(hero))
  ) {
    return { kind: 'searchTraps', reason: 'buscar puertas secretas' };
  }

  // ── Regroup with the party, then stop. Never wander in circles. ────────
  if (movementRemaining > 0) {
    const allies = heroes.filter((h) => !h.isDead && h.id !== hero.id);
    const nearest = allies.sort((a, b) => manhattan(hero, a) - manhattan(hero, b))[0];
    if (nearest && manhattan(hero, nearest) > 3) {
      const plan = movePlan(
        findPath(hero, quest, heroes, hero, (pt) => manhattan(pt, nearest) <= 2, input),
        input,
        'regroup',
        'reagruparse'
      );
      if (plan) return plan;
    }
  }
  return { kind: 'endTurn', reason: 'nada útil que hacer' };
}
