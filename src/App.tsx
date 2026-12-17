import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Hero, HeroClass, Quest, Monster, Door, Furniture, GameLog, CombatState, Spell } from './types/heroquest';
import { QUESTS } from './data/questsData';
import { createInitialHeroes } from './data/heroesData';
import { rollCombatDice, rollMovementDice } from './utils/dice';
import { audio } from './utils/audio';
import { canCrossBoundary, getMonsterMovePath, getReachableDestinations, hasLineOfSight, findBFSPath } from './utils/pathfinding';
import { planAIHeroTurn } from './utils/aiPlanner';
import { recomputeHeroStats, effectiveAttackDice, effectiveDefendDice, movementModifier, hasSkill } from './utils/heroStats';
import { generateProceduralQuest } from './utils/dungeonGenerator';

import { TitleScreen } from './components/TitleScreen';
import { DungeonBoard } from './components/DungeonBoard';
import { HUD } from './components/HUD';
import { CombatModal } from './components/CombatModal';
import { SpellCastDialog } from './components/SpellCastDialog';
import { InstructionsModal } from './components/InstructionsModal';
import { HeroLoreModal } from './components/HeroLoreModal';
import { SkillsUpgradeModal } from './components/SkillsUpgradeModal';
import { QuestOutcomeModal } from './components/QuestOutcomeModal';
import { PartyOverviewModal } from './components/PartyOverviewModal';
import { QuestBriefingModal } from './components/QuestBriefingModal';
import { GameLogModal } from './components/GameLogModal';

const SAVE_KEY = 'myquest-save-v1';

interface SavedGame {
  version: number;
  heroes: Hero[];
  completedQuests: string[];
  currentFloor: number;
  inDungeon: boolean;
  activeQuest?: Quest;
  activeHeroIndex?: number;
  roundNumber?: number;
  logs?: GameLog[];
  savedAt?: number;
}

function loadSave(): SavedGame | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGame;
    if (!parsed || !Array.isArray(parsed.heroes) || parsed.heroes.length !== 4) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [initialSave] = useState<SavedGame | null>(() => loadSave());
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(Boolean(initialSave));
  const [savedInDungeon, setSavedInDungeon] = useState<boolean>(Boolean(initialSave?.inDungeon));
  const [savedAt, setSavedAt] = useState<number | undefined>(initialSave?.savedAt);
  const [completedQuests, setCompletedQuests] = useState<string[]>(initialSave?.completedQuests || []);

  // Game Navigation & Phase (always land on title; continue from there)
  const [gamePhase, setGamePhase] = useState<'title' | 'dungeon'>('title');

  // Party & Quests
  const [heroes, setHeroes] = useState<Hero[]>(() =>
    (initialSave?.heroes || createInitialHeroes()).map((h) => recomputeHeroStats(h))
  );
  const heroesRef = useRef<Hero[]>(heroes);
  heroesRef.current = heroes;
  const [selectedQuest, setSelectedQuest] = useState<Quest>(QUESTS[0]);
  const [activeQuest, setActiveQuest] = useState<Quest>(initialSave?.activeQuest || QUESTS[0]);
  const [currentFloor, setCurrentFloor] = useState<number>(initialSave?.currentFloor || 1);

  // Turn management
  const [activeHeroIndex, setActiveHeroIndex] = useState<number>(initialSave?.activeHeroIndex || 0);
  const [isMorcarTurn, setIsMorcarTurn] = useState<boolean>(false);
  const [roundNumber, setRoundNumber] = useState<number>(initialSave?.roundNumber || 1);
  const [isAnimatingMove, setIsAnimatingMove] = useState<boolean>(false);
  const lastRollTotalRef = useRef<number>(0);
  const outcomeRewardAppliedRef = useRef<boolean>(false);
  const [movementRemaining, setMovementRemaining] = useState<number>(0);
  const [hasRolledMovement, setHasRolledMovement] = useState<boolean>(false);
  const [hasActed, setHasActed] = useState<boolean>(false);

  // AI companion exploration memory, kept for the whole quest: tiles seen,
  // tiles stood on, tiles stepped on this turn, corridor trap searches.
  const aiVisitedThisTurn = useRef<Set<string>>(new Set());
  const aiSeenTiles = useRef<Set<string>>(new Set());
  const aiStoodTiles = useRef<Set<string>>(new Set());
  const aiTrapSearchTiles = useRef<Set<string>>(new Set());
  const aiPlanGuard = useRef<{ key: string; count: number }>({ key: '', count: 0 });

  // Modals
  const [showInstructions, setShowInstructions] = useState<boolean>(false);
  const [showLore, setShowLore] = useState<boolean>(false);
  const [initialLoreHero, setInitialLoreHero] = useState<HeroClass>('barbarian');
  const [showSkills, setShowSkills] = useState<boolean>(false);
  const [combatState, setCombatState] = useState<CombatState | null>(null);
  const [pendingMonsterQueue, setPendingMonsterQueue] = useState<Monster[]>([]);
  const isMorcarProcessing = useRef<boolean>(false);
  const [activeActorOverride, setActiveActorOverride] = useState<{ x: number; y: number } | null>(null);
  const pendingMorcarCallbackRef = useRef<(() => void) | null>(null);
  const [showSpellDialog, setShowSpellDialog] = useState<boolean>(false);
  const [showPartyModal, setShowPartyModal] = useState<boolean>(false);
  const [showQuestBriefing, setShowQuestBriefing] = useState<boolean>(false);
  const [showLogsModal, setShowLogsModal] = useState<boolean>(false);
  const [outcomeState, setOutcomeState] = useState<{ isOpen: boolean; isVictory: boolean; isEscape?: boolean }>({
    isOpen: false,
    isVictory: false,
  });

  // Game log
  const [logs, setLogs] = useState<GameLog[]>(
    initialSave?.logs?.length
      ? initialSave.logs
      : [
          {
            id: 'l1',
            text: '¡Bienvenidos a My Quest! Mentor os aguarda en las catacumbas.',
            type: 'info',
            timestamp: '00:00',
          },
        ]
  );

  // Persist heroes, progress and the run in progress (F5-safe)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const save: SavedGame = {
          version: 1,
          heroes: heroesRef.current,
          completedQuests,
          currentFloor,
          inDungeon: gamePhase === 'dungeon' && !outcomeState.isOpen,
          activeQuest,
          activeHeroIndex,
          roundNumber,
          logs: logs.slice(-60),
          savedAt: Date.now(),
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
        setSavedAt(save.savedAt);
        setHasSavedGame(true);
      } catch {
        // storage full/unavailable: game continues in memory
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [heroes, completedQuests, currentFloor, gamePhase, activeQuest, activeHeroIndex, roundNumber, logs, outcomeState.isOpen]);

  const handleDeleteSave = useCallback(() => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    setHasSavedGame(false);
    setSavedInDungeon(false);
    setCompletedQuests([]);
    setCurrentFloor(1);
    setHeroes(createInitialHeroes().map((h) => recomputeHeroStats(h)));
    setSelectedQuest(QUESTS[0]);
    setActiveQuest(QUESTS[0]);
    setGamePhase('title');
  }, []);

  const addLog = useCallback((text: string, type: GameLog['type'] = 'info') => {
    const time = new Date().toLocaleTimeString('es-ES', { minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [...prev, { id: `${Date.now()}_${Math.random()}`, text, type, timestamp: time }]);
  }, []);

  const activeHero = heroes[activeHeroIndex] || heroes[0];
  const activeActorTile = activeActorOverride || (activeHero ? { x: activeHero.x, y: activeHero.y } : null);

  // Keep the AI exploration memory current: revealed rooms, corridor in
  // sight of any hero, and every tile a hero has stood on.
  useEffect(() => {
    if (gamePhase !== 'dungeon') return;
    for (const room of activeQuest.rooms) {
      if (!room.revealed) continue;
      for (let x = room.x; x < room.x + room.w; x++) {
        for (let y = room.y; y < room.y + room.h; y++) aiSeenTiles.current.add(`${x},${y}`);
      }
    }
    for (const h of heroes) {
      if (h.isDead) continue;
      aiStoodTiles.current.add(`${h.x},${h.y}`);
      aiSeenTiles.current.add(`${h.x},${h.y}`);
      for (let x = Math.max(0, h.x - 6); x <= Math.min(activeQuest.mapWidth - 1, h.x + 6); x++) {
        for (let y = Math.max(0, h.y - 6); y <= Math.min(activeQuest.mapHeight - 1, h.y + 6); y++) {
          if (Math.hypot(h.x - x, h.y - y) <= 5.5) aiSeenTiles.current.add(`${x},${y}`);
        }
      }
    }
  }, [gamePhase, heroes, activeQuest]);

  // Initialize a quest
  const startQuest = useCallback((questToStart: Quest, opts: { heal?: 'full' | 'partial' } = {}) => {
    const questCopy: Quest = JSON.parse(JSON.stringify(questToStart));
    // Corridor patrols are awake from the start (fog of war still hides them)
    questCopy.monsters = questCopy.monsters.map((m) =>
      m.roomId === 'corridor' ? { ...m, revealed: true } : m
    );
    outcomeRewardAppliedRef.current = false;

    // Place heroes at start positions
    setHeroes((prevHeroes) =>
      prevHeroes.map((h, idx) => {
        const pos = questCopy.startPositions[idx] || questCopy.startPositions[0];
        const healed =
          opts.heal === 'partial'
            ? Math.min(h.maxBodyPoints, Math.max(h.bodyPoints, 0) + Math.ceil(h.maxBodyPoints / 2))
            : h.maxBodyPoints;
        return recomputeHeroStats({
          ...h,
          x: pos.x,
          y: pos.y,
          isDead: false,
          escaped: false,
          bodyPoints: healed,
          mindPoints: h.maxMindPoints,
          spells: h.spells.map((s) => ({ ...s, isUsed: false })),
          attackBonusNextAttack: 0,
          defenseBonusUntilWounded: 0,
          moveMultiplierNextRoll: 1,
          passThroughRock: false,
          veilOfMist: false,
          activeSkillUsedThisQuest: false,
          mirageUsedThisQuest: false,
        });
      })
    );

    setActiveQuest(questCopy);
    setActiveHeroIndex(0);
    setIsMorcarTurn(false);
    setRoundNumber(1);
    setMovementRemaining(0);
    setHasRolledMovement(false);
    setHasActed(false);
    aiVisitedThisTurn.current.clear();
    aiSeenTiles.current.clear();
    aiStoodTiles.current.clear();
    aiTrapSearchTiles.current.clear();
    aiPlanGuard.current = { key: '', count: 0 };
    setGamePhase('dungeon');
    setSavedInDungeon(true);
    setOutcomeState({ isOpen: false, isVictory: false });

    addLog(`Comienza la misión: "${questCopy.title}". ${questCopy.intro}`, 'info');
  }, [addLog]);

  // Generate a brand new, completely randomized dungeon on demand
  const startRandomQuest = useCallback(() => {
    const freshQuest = generateProceduralQuest({ floorLevel: currentFloor, dungeonSize: 'epic' });
    setSelectedQuest(freshQuest);
    startQuest(freshQuest);
    addLog(
      `🎲 ¡Se ha generado una nueva mazmorra 100% aleatoria con ${freshQuest.rooms.length} salas y ${freshQuest.monsters.length} criaturas del Caos!`,
      'loot'
    );
  }, [currentFloor, startQuest, addLog]);

  // Find room for coordinates
  const getRoomAt = useCallback(
    (x: number, y: number) => {
      return activeQuest.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    },
    [activeQuest.rooms]
  );

  // Check if tile is walkable for the active hero
  const isTileWalkable = useCallback(
    (x: number, y: number) => {
      if (x < 0 || x >= activeQuest.mapWidth || y < 0 || y >= activeQuest.mapHeight) return false;

      // 1. Strict room wall collision: you CANNOT cross between room and corridor (or between rooms) without an OPEN door!
      if (!canCrossBoundary(activeHero.x, activeHero.y, x, y, activeQuest.rooms, activeQuest.doors)) {
        return false;
      }

      // 2. Closed doors block movement
      const closedDoor = activeQuest.doors.find((d) => d.x === x && d.y === y && !d.isOpen);
      if (closedDoor) return false;

      // 3. Furniture blocks movement
      const hasFurn = activeQuest.furniture.some(
        (f) => x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h
      );
      if (hasFurn) return false;

      // 4. Other heroes block tile
      const hasHero = heroes.some((h) => !h.isDead && h.x === x && h.y === y);
      if (hasHero) return false;

      // 5. Living monsters block tile
      const hasMonster = activeQuest.monsters.some((m) => !m.isDead && m.revealed && m.x === x && m.y === y);
      if (hasMonster) return false;

      // 6. Cannot walk into an unrevealed room through solid walls
      const targetRoom = getRoomAt(x, y);
      if (targetRoom && !targetRoom.revealed) {
        // Can only enter if an open door connects to this room
        const hasOpenDoor = activeQuest.doors.some(
          (d) => d.isOpen && ((d.x === x && d.y === y) || (d.tileA && d.tileA.x === x && d.tileA.y === y))
        );
        if (!hasOpenDoor) return false;
      }

      return true;
    },
    [activeQuest, heroes, activeHero, getRoomAt]
  );

  // Every tile reachable with the remaining movement, with its path (one click = walk there)
  const validHeroMoveDestinations = React.useMemo(() => {
    if (movementRemaining <= 0 || activeHero.isDead || isMorcarTurn || isAnimatingMove) return [];
    return getReachableDestinations(activeHero, activeQuest, heroes, movementRemaining, {
      passMonsters: Boolean(activeHero.veilOfMist),
      passWalls: Boolean(activeHero.passThroughRock),
    });
  }, [movementRemaining, activeHero, isMorcarTurn, isAnimatingMove, activeQuest, heroes]);

  const validMoves = React.useMemo(() => {
    return validHeroMoveDestinations.map((d) => ({ x: d.x, y: d.y }));
  }, [validHeroMoveDestinations]);

  // Targetable monsters for attack (Supports 8-directional melee: orthogonal + diagonal!)
  const targetableMonsters = React.useMemo(() => {
    if (hasActed || activeHero.isDead || isMorcarTurn) return [];

    const hasCrossbow = activeHero.inventory.some((i) => i.rangedAttack);

    return activeQuest.monsters
      .filter((m) => {
        if (m.isDead || !m.revealed) return false;

        const dx = Math.abs(m.x - activeHero.x);
        const dy = Math.abs(m.y - activeHero.y);

        if (hasCrossbow && dx + dy > 1) {
          return dx + dy <= 8 && hasLineOfSight(activeHero, m, activeQuest, 8);
        }

        // 8-directional melee adjacency: touches hero tile in any of the 8 directions!
        const isAdjacent = dx <= 1 && dy <= 1 && (dx + dy > 0);
        if (!isAdjacent) return false;

        // Ensure not separated by a solid stone wall without a door
        if (!canCrossBoundary(activeHero.x, activeHero.y, m.x, m.y, activeQuest.rooms, activeQuest.doors)) {
          return false;
        }

        return true;
      })
      .map((m) => m.id);
  }, [hasActed, activeHero, isMorcarTurn, activeQuest]);

  // Adjacent closed doors
  const adjacentDoors = React.useMemo(() => {
    return activeQuest.doors.filter((d) => {
      if (d.isOpen) return false;
      if (d.isSecret && !d.revealed) return false;
      const dist = Math.abs(d.x - activeHero.x) + Math.abs(d.y - activeHero.y);
      return dist <= 1;
    });
  }, [activeQuest.doors, activeHero]);

  // Adjacent furniture
  const adjacentFurniture = React.useMemo(() => {
    return activeQuest.furniture.filter((f) => {
      if (f.searched) return false;
      const dist = Math.abs(f.x - activeHero.x) + Math.abs(f.y - activeHero.y);
      return dist <= 1;
    });
  }, [activeQuest.furniture, activeHero]);

  // Check room status
  const activeRoom = getRoomAt(activeHero.x, activeHero.y);
  const canSearchTreasure = Boolean(
    activeRoom &&
      !activeRoom.treasureSearched &&
      !activeQuest.monsters.some((m) => !m.isDead && m.revealed && m.roomId === activeRoom.id)
  );

  const canSearchTraps = Boolean(
    !activeRoom ||
      !activeRoom.trapsSearched ||
      activeQuest.doors.some((d) => d.isSecret && !d.revealed)
  );

  const canDisarmTrap = activeQuest.traps.some((t) => {
    if (!t.detected || t.sprung) return false;
    const isAdj = Math.abs(t.x - activeHero.x) + Math.abs(t.y - activeHero.y) === 1;
    if (!isAdj) return false;
    if (!canCrossBoundary(activeHero.x, activeHero.y, t.x, t.y, activeQuest.rooms, activeQuest.doors)) return false;
    const hasTools = activeHero.heroClass === 'dwarf' || activeHero.inventory.some((i) => i.effect === 'trap_tool');
    return hasTools;
  });

  const canAttack = targetableMonsters.length > 0;
  const canCastSpell =
    (activeHero.heroClass === 'elf' || activeHero.heroClass === 'wizard') &&
    activeHero.spells.some((s) => !s.isUsed);

  // Two mandatory quest objectives
  const livingBoss = React.useMemo(
    () => activeQuest.monsters.find((m) => m.isBoss && !m.isDead),
    [activeQuest.monsters]
  );
  const bossName = React.useMemo(() => {
    const boss = activeQuest.monsters.find((m) => m.isBoss);
    return boss ? boss.name : 'Jefe Supremo';
  }, [activeQuest.monsters]);

  const isBossDefeated = !livingBoss;
  const livingMonstersCount = React.useMemo(
    () => activeQuest.monsters.filter((m) => !m.isDead).length,
    [activeQuest.monsters]
  );
  const isDungeonCleared = livingMonstersCount === 0;
  const rescue = activeQuest.rescueTarget;
  const isRescueComplete = Boolean(rescue && rescue.escaped);
  // Objective depends on the mode: classic 1 = slay Verag, classic 2 = rescue
  // Sir Ragnar, procedural = slay the boss (purging everything is a bonus).
  const areAllObjectivesComplete =
    activeQuest.objectiveKind === 'rescue' ? isRescueComplete : isBossDefeated;
  const objectiveLabel =
    activeQuest.objectiveKind === 'rescue'
      ? rescue?.escaped
        ? 'Sir Ragnar a salvo: ¡escapad!'
        : rescue?.freed
        ? 'Escoltad a Sir Ragnar a la escalera'
        : 'Liberad a Sir Ragnar en las celdas'
      : isBossDefeated
      ? isDungeonCleared
        ? 'Mazmorra purgada: ¡escapad!'
        : 'Jefe derrotado: escapad (purgar da botín extra)'
      : `Derrotad a ${bossName}`;
  const activeHeroOnExit =
    activeHero.x === activeQuest.exitPosition.x && activeHero.y === activeQuest.exitPosition.y;

  // Active skill node if unlocked for active hero
  const unlockedActiveSkill = React.useMemo(() => {
    const activeSkillNode = activeHero.skills.find((s) => s.unlocked && s.activeEffect);
    if (!activeSkillNode) return null;
    return {
      name: activeSkillNode.name,
      icon: activeSkillNode.icon,
      description: activeSkillNode.description,
      effect: activeSkillNode.activeEffect!,
      usedThisQuest: Boolean(activeHero.activeSkillUsedThisQuest),
    };
  }, [activeHero.skills, activeHero.activeSkillUsedThisQuest]);

  // ACTION: Roll Movement Dice (2d6)
  const handleRollMovement = () => {
    if (hasRolledMovement || activeHero.isDead) return;

    audio.playDiceRoll();
    const { die1, die2, total } = rollMovementDice();
    const multiplier = activeHero.moveMultiplierNextRoll || 1;
    const finalSteps = Math.max(2, total * multiplier + movementModifier(activeHero));
    lastRollTotalRef.current = total;

    if (multiplier > 1) {
      setHeroes((prev) =>
        prev.map((h) => (h.id === activeHero.id ? { ...h, moveMultiplierNextRoll: 1 } : h))
      );
    }
    setMovementRemaining(finalSteps);
    setHasRolledMovement(true);
    addLog(
      `🎲 ${activeHero.name} lanza los dados de movimiento: [${die1}] + [${die2}] = ${finalSteps} casillas.${multiplier > 1 ? ' ¡Viento Veloz!' : ''}`,
      'info'
    );
  };

  // Free Sir Ragnar when a hero reaches him
  const checkRescueFreed = useCallback(
    (heroPos: { x: number; y: number }, quest: Quest): Quest => {
      const r = quest.rescueTarget;
      if (!r || r.freed || r.isDead || r.escaped) return quest;
      const dist = Math.abs(r.x - heroPos.x) + Math.abs(r.y - heroPos.y);
      if (dist <= 1) {
        addLog(`⛓️‍💥 ¡Sir Ragnar ha sido liberado de sus cadenas! Escoltadlo hasta la escalera.`, 'loot');
        audio.playFanfare();
        return { ...quest, rescueTarget: { ...r, freed: true } };
      }
      return quest;
    },
    [addLog]
  );

  // Escape / flee through the stairs (explicit action, not by stepping on it)
  const handleEscape = useCallback(() => {
    if (outcomeState.isOpen) return;
    const victory = areAllObjectivesComplete;
    if (!outcomeRewardAppliedRef.current) {
      outcomeRewardAppliedRef.current = true;
      if (victory) {
        const purgeBonus = activeQuest.mode === 'procedural' && isDungeonCleared;
        const goldReward = activeQuest.rewardGold + (purgeBonus ? 50 : 0);
        const skillReward = activeQuest.rewardSkillPoints + (purgeBonus ? 1 : 0);
        setHeroes((prev) =>
          prev.map((h) =>
            h.isDead
              ? h
              : { ...h, gold: h.gold + goldReward, skillPoints: h.skillPoints + skillReward, escaped: true }
          )
        );
        if (activeQuest.mode === 'classic') {
          setCompletedQuests((prev) =>
            prev.includes(activeQuest.id) ? prev : [...prev, activeQuest.id]
          );
        }
        addLog(
          `🏆 ¡VICTORIA! Los héroes escapan por la escalera. +${goldReward}🪙 y +${skillReward}💎 PH por héroe.${purgeBonus ? ' (incluye botín por purgar la mazmorra)' : ''}`,
          'loot'
        );
      } else {
        addLog(`🏃 Los héroes huyen por la escalera sin cumplir el objetivo. Sin recompensa de misión.`, 'danger');
      }
    }
    audio.playFanfare();
    setOutcomeState({ isOpen: true, isVictory: victory, isEscape: !victory });
  }, [outcomeState.isOpen, areAllObjectivesComplete, activeQuest, isDungeonCleared, addLog]);

  // ACTION: Walk to a destination tile, step by step along the BFS path.
  // Traps trigger on every tile crossed; a trap stops the movement.
  const handleTileClick = useCallback(
    (x: number, y: number) => {
      if (movementRemaining <= 0 || isAnimatingMove) return;
      const dest = validHeroMoveDestinations.find((d) => d.x === x && d.y === y);
      if (!dest || dest.path.length === 0) return;

      const heroId = activeHero.id;
      const path = dest.path;
      let stepIdx = 0;
      let questNow = activeQuest;
      let heroNow: Hero = { ...activeHero };
      setIsAnimatingMove(true);

      const finish = (stepsUsed: number, stoppedByTrap: boolean) => {
        setIsAnimatingMove(false);
        setMovementRemaining((prev) => (stoppedByTrap ? 0 : Math.max(0, prev - stepsUsed)));
        // Veil / pass-through-rock are spent once the hero moves
        if (heroNow.veilOfMist || heroNow.passThroughRock) {
          heroNow = { ...heroNow, veilOfMist: false, passThroughRock: false };
          const list = heroesRef.current.map((h) => (h.id === heroId ? heroNow : h));
          heroesRef.current = list;
          setHeroes(list);
        }
        if (
          heroNow.x === questNow.exitPosition.x &&
          heroNow.y === questNow.exitPosition.y &&
          !heroNow.isDead
        ) {
          addLog(
            areAllObjectivesComplete
              ? `🪜 ${heroNow.name} está en la escalera. Pulsa ESCAPAR para salir con la victoria.`
              : `🪜 ${heroNow.name} está en la escalera. Podéis HUIR sin recompensa o seguir con el objetivo.`,
            'info'
          );
        }
      };

      const step = () => {
        if (stepIdx >= path.length) {
          finish(path.length, false);
          return;
        }
        const tile = path[stepIdx];
        stepIdx++;
        audio.playStep();

        // Entering a room through rock/door reveals it and its monsters
        const room = questNow.rooms.find(
          (r) => tile.x >= r.x && tile.x < r.x + r.w && tile.y >= r.y && tile.y < r.y + r.h
        );
        if (room && !room.revealed) {
          questNow = {
            ...questNow,
            rooms: questNow.rooms.map((r) => (r.id === room.id ? { ...r, revealed: true } : r)),
            monsters: questNow.monsters.map((m) =>
              m.roomId === room.id ? { ...m, revealed: true } : m
            ),
          };
          addLog(`👁️ ${heroNow.name} irrumpe en ${room.name}.`, 'danger');
        }

        const trap = questNow.traps.find((t) => t.x === tile.x && t.y === tile.y && !t.sprung);
        let hpDeduction = 0;
        if (trap) {
          audio.playTrap();
          questNow = {
            ...questNow,
            traps: questNow.traps.map((t) =>
              t.id === trap.id ? { ...t, sprung: true, detected: true } : t
            ),
          };
          hpDeduction = trap.damage;
          addLog(
            `¡PELIGRO! ${heroNow.name} pisa una trampa de ${trap.type === 'pit' ? 'foso' : trap.type === 'spear' ? 'lanzas' : 'roca'} y sufre ${hpDeduction} daño. Su movimiento se detiene.`,
            'trap'
          );
        }

        heroNow = {
          ...heroNow,
          x: tile.x,
          y: tile.y,
          bodyPoints: Math.max(0, heroNow.bodyPoints - hpDeduction),
          isDead: heroNow.bodyPoints - hpDeduction <= 0,
          defenseBonusUntilWounded:
            hpDeduction > 0 ? 0 : heroNow.defenseBonusUntilWounded,
        };
        questNow = checkRescueFreed(tile, questNow);
        setActiveQuest(questNow);
        const list = heroesRef.current.map((h) => (h.id === heroId ? heroNow : h));
        heroesRef.current = list;
        setHeroes(list);

        if (heroNow.isDead) {
          audio.playDamage();
          addLog(`💀 ¡${heroNow.name} ha perecido!`, 'danger');
          setIsAnimatingMove(false);
          setMovementRemaining(0);
          if (!list.some((h) => !h.isDead && h.bodyPoints > 0)) {
            setOutcomeState({ isOpen: true, isVictory: false });
          }
          return;
        }
        if (trap) {
          finish(stepIdx, true);
          return;
        }
        setTimeout(step, path.length > 4 ? 110 : 150);
      };
      step();
    },
    [movementRemaining, isAnimatingMove, validHeroMoveDestinations, activeQuest, activeHero, addLog, checkRescueFreed, areAllObjectivesComplete]
  );

  // Directional move (Arrow keys, WASD, D-Pad): one step, or leap over allies
  const handleDirectionalMove = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      if (movementRemaining <= 0 || activeHero.isDead || isMorcarTurn || isAnimatingMove) return;
      const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
      const targetX = activeHero.x + dx;
      const targetY = activeHero.y + dy;

      if (validHeroMoveDestinations.some((d) => d.x === targetX && d.y === targetY)) {
        handleTileClick(targetX, targetY);
        return;
      }
      // Ally in the way: land on the first free tile beyond them in this line
      const allyInPath = heroes.find(
        (h) => !h.isDead && h.id !== activeHero.id && h.x === targetX && h.y === targetY
      );
      if (allyInPath) {
        for (let stepN = 2; stepN <= movementRemaining; stepN++) {
          const tx = activeHero.x + stepN * dx;
          const ty = activeHero.y + stepN * dy;
          const dest = validHeroMoveDestinations.find((d) => d.x === tx && d.y === ty);
          if (dest && dest.path.some((pt) => pt.x === targetX && pt.y === targetY)) {
            handleTileClick(tx, ty);
            return;
          }
        }
        addLog(`⚠️ No puedes detenerte en la casilla de ${allyInPath.name} ni rebasarla ahora.`, 'danger');
        audio.playBlock();
        return;
      }
      const monsterAtTile = activeQuest.monsters.find(
        (m) => !m.isDead && m.revealed && m.x === targetX && m.y === targetY
      );
      if (monsterAtTile && !activeHero.veilOfMist) {
        addLog(`⚠️ No puedes atravesar a ${monsterAtTile.name}.`, 'danger');
      }
      audio.playBlock();
    },
    [movementRemaining, activeHero, isMorcarTurn, isAnimatingMove, validHeroMoveDestinations, heroes, activeQuest.monsters, handleTileClick, addLog]
  );

  // Keyboard navigation listener (Arrow keys and WASD)
  useEffect(() => {
    if (gamePhase !== 'dungeon' || isMorcarTurn || activeHero.isAI || activeHero.isDead) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (combatState || showSpellDialog || showInstructions || showLore || showSkills || outcomeState.isOpen) {
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleDirectionalMove('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleDirectionalMove('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleDirectionalMove('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        handleDirectionalMove('right');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    gamePhase,
    isMorcarTurn,
    activeHero,
    combatState,
    showSpellDialog,
    showInstructions,
    showLore,
    showSkills,
    outcomeState,
    handleDirectionalMove,
  ]);

  // ACTION: Open Door
  const handleOpenDoor = (door: Door) => {
    audio.playDoor();

    // Reveal connected rooms
    const updatedRooms = activeQuest.rooms.map((r) => {
      if (door.connectsRooms.includes(r.id)) {
        return { ...r, revealed: true };
      }
      return r;
    });

    // Reveal monsters inside newly revealed rooms
    const updatedMonsters = activeQuest.monsters.map((m) => {
      if (m.roomId && door.connectsRooms.includes(m.roomId)) {
        return { ...m, revealed: true };
      }
      return m;
    });

    const updatedDoors = activeQuest.doors.map((d) => (d.id === door.id ? { ...d, isOpen: true } : d));

    setActiveQuest((prev) => ({
      ...prev,
      rooms: updatedRooms,
      monsters: updatedMonsters,
      doors: updatedDoors,
    }));

    addLog(`🚪 ${activeHero.name} abre la puerta de roble. ¡La sala se revela con sus peligros!`, 'info');
  };

  // ACTION: Open Adjacent Door from button
  const handleOpenAdjacentDoor = () => {
    if (adjacentDoors.length > 0) {
      handleOpenDoor(adjacentDoors[0]);
    }
  };

  // ACTION: Search Furniture (Chest, Rack, etc.)
  const handleFurnitureClick = (furn: Furniture) => {
    audio.playLoot();

    const goldFound = furn.goldLoot || 0;
    const bonusPct = hasSkill(activeHero, 'dwarf_gold_greed') ? 0.5 : 0;
    const finalGold = Math.round(goldFound * (1 + bonusPct));

    const updatedFurn = activeQuest.furniture.map((f) => (f.id === furn.id ? { ...f, searched: true } : f));

    const updatedHero: Hero = {
      ...activeHero,
      gold: activeHero.gold + finalGold,
      inventory: furn.itemLoot ? [...activeHero.inventory, furn.itemLoot] : activeHero.inventory,
    };

    setActiveQuest((prev) => ({ ...prev, furniture: updatedFurn }));
    setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));

    addLog(
      `📦 ${activeHero.name} registra el ${furn.name}${finalGold ? ` y encuentra ${finalGold} monedas de oro` : ''}${furn.itemLoot ? ` y un objeto: ${furn.itemLoot.name}` : ''}.`,
      'loot'
    );
  };

  // ACTION: Search Adjacent Furniture from button
  const handleSearchAdjacentFurniture = () => {
    if (adjacentFurniture.length > 0) {
      handleFurnitureClick(adjacentFurniture[0]);
    }
  };

  // ACTION: Trigger Unlocked Active Special Skill
  const handleUseActiveSkill = () => {
    if (hasActed || activeHero.isDead || !unlockedActiveSkill) return;
    if (unlockedActiveSkill.usedThisQuest) {
      audio.playBlock();
      addLog(`⚠️ ${unlockedActiveSkill.name} ya se usó en esta misión (1 uso por misión).`, 'info');
      return;
    }
    const markUsed = () =>
      setHeroes((prev) =>
        prev.map((h) => (h.id === activeHero.id ? { ...h, activeSkillUsedThisQuest: true } : h))
      );

    if (unlockedActiveSkill.effect === 'whirlwind_attack') {
      // Barbarian: strikes all adjacent monsters
      const adjacentMonsters = activeQuest.monsters.filter((m) => {
        if (m.isDead || !m.revealed) return false;
        const dx = Math.abs(m.x - activeHero.x);
        const dy = Math.abs(m.y - activeHero.y);
        return Math.max(dx, dy) === 1;
      });

      if (adjacentMonsters.length === 0) {
        audio.playBlock();
        addLog(`⚠️ Torbellino requiere al menos un monstruo adyacente para ser ejecutado.`, 'combat');
        return;
      }

      audio.playFanfare();
      setHasActed(true);
      markUsed();
      addLog(`🌪️ ¡${activeHero.name} desata el Golpe Circular Torbellino barriendo con su acero!`, 'combat');

      const updatedMonsters = activeQuest.monsters.map((m) => {
        if (adjacentMonsters.some((adj) => adj.id === m.id)) {
          const def = rollCombatDice(m.asleep ? 0 : m.defendDice);
          const dmg = Math.max(0, 2 - def.blackShields);
          const newHp = Math.max(0, m.bodyPoints - dmg);
          return { ...m, bodyPoints: newHp, isDead: newHp <= 0 };
        }
        return m;
      });
      setActiveQuest((prev) => ({ ...prev, monsters: updatedMonsters }));
      addLog(`⚔️ ¡El Torbellino barre a ${adjacentMonsters.length} enemigos (2 calaveras, defienden con escudos negros)!`, 'combat');
    } else if (unlockedActiveSkill.effect === 'shatter_blow') {
      // Dwarf: Impacto demoledor
      const adjacentMonsters = activeQuest.monsters.filter((m) => {
        if (m.isDead || !m.revealed) return false;
        const dx = Math.abs(m.x - activeHero.x);
        const dy = Math.abs(m.y - activeHero.y);
        return Math.max(dx, dy) === 1;
      });

      if (adjacentMonsters.length === 0) {
        audio.playBlock();
        addLog(`⚠️ Impacto Demoledor requiere un enemigo adyacente.`, 'combat');
        return;
      }

      const target = adjacentMonsters[0];
      audio.playFanfare();
      setHasActed(true);
      markUsed();
      const newHp = Math.max(0, target.bodyPoints - 3);
      const updatedMonsters = activeQuest.monsters.map((m) =>
        m.id === target.id ? { ...m, bodyPoints: newHp, isDead: newHp <= 0 } : m
      );
      setActiveQuest((prev) => ({ ...prev, monsters: updatedMonsters }));
      addLog(`🔨 ¡${activeHero.name} aplasta a ${target.name} con un Impacto Demoledor sin posibilidad de defensa! (-3 PV)`, 'combat');
    } else if (unlockedActiveSkill.effect === 'recharge_spell') {
      // Elf: Armonía Silvana
      const spentSpell = activeHero.spells.find((s) => s.isUsed);
      if (!spentSpell) {
        audio.playBlock();
        addLog(`⚠️ Todos tus hechizos elementales están listos para ser invocados.`, 'info');
        return;
      }
      audio.playSpell();
      setHasActed(true);
      const updatedSpells = activeHero.spells.map((s) => (s.id === spentSpell.id ? { ...s, isUsed: false } : s));
      const updatedHero = { ...activeHero, spells: updatedSpells, activeSkillUsedThisQuest: true };
      setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
      addLog(`🍃 ¡${activeHero.name} canaliza la Armonía Silvana y recarga el hechizo: ${spentSpell.name}!`, 'spell');
    } else if (unlockedActiveSkill.effect === 'arcane_nova') {
      // Wizard: Nova Cósmica
      const currentRoom = getRoomAt(activeHero.x, activeHero.y);
      if (!currentRoom) {
        audio.playBlock();
        addLog(`⚠️ Nova Cósmica debe ser canalizada en el interior de una sala de la mazmorra.`, 'info');
        return;
      }
      const roomMonsters = activeQuest.monsters.filter((m) => m.roomId === currentRoom.id && !m.isDead);
      if (roomMonsters.length === 0) {
        audio.playBlock();
        addLog(`⚠️ No hay criaturas del Caos en esta sala para purificar.`, 'info');
        return;
      }
      audio.playSpell();
      setHasActed(true);
      markUsed();
      const updatedMonsters = activeQuest.monsters.map((m) => {
        if (m.roomId === currentRoom.id && !m.isDead) {
          const def = rollCombatDice(m.asleep ? 0 : m.defendDice);
          const dmg = Math.max(0, 2 - def.blackShields);
          const newHp = Math.max(0, m.bodyPoints - dmg);
          return { ...m, bodyPoints: newHp, isDead: newHp <= 0 };
        }
        return m;
      });
      setActiveQuest((prev) => ({ ...prev, monsters: updatedMonsters }));
      addLog(`💥 ¡${activeHero.name} desata la Nova Cósmica de Loretome dañando a todas las criaturas de la sala!`, 'spell');
    }
  };

  // ACTION: Attack Monster
  const handleMonsterClick = (monster: Monster) => {
    if (activeHero.isDead || combatState) return;

    if (hasActed) {
      audio.playBlock();
      addLog(
        `⚠️ ${activeHero.name} ya realizó su acción este asalto. En HeroQuest solo se permite 1 acción por turno. Pulsa "FIN DEL TURNO" para avanzar la ronda.`,
        'info'
      );
      return;
    }

    const hasCrossbow = activeHero.inventory.some((i) => i.rangedAttack);
    const dx = Math.abs(monster.x - activeHero.x);
    const dy = Math.abs(monster.y - activeHero.y);
    const isAdjacent = dx <= 1 && dy <= 1 && (dx + dy > 0);
    const rangedShot = hasCrossbow && !isAdjacent;
    const inRange = isAdjacent
      ? canCrossBoundary(activeHero.x, activeHero.y, monster.x, monster.y, activeQuest.rooms, activeQuest.doors)
      : rangedShot && dx + dy <= 8 && hasLineOfSight(activeHero, monster, activeQuest, 8);

    if (!inRange) {
      audio.playBlock();
      if (activeHero.heroClass === 'wizard') {
        const readySpells = activeHero.spells.filter((s) => !s.isUsed).length;
        addLog(
          `🧙‍♂️ ${activeHero.name} (Mago) no puede alcanzar a ${monster.name} cuerpo a cuerpo. ¡Haz clic en el botón azul "HECHIZO" (${readySpells} disponibles) para dañarlo a distancia con tus conjuros!`,
          'info'
        );
      } else {
        addLog(
          `⚔️ ${monster.name} está fuera de alcance para ${activeHero.name}. Para atacar cuerpo a cuerpo debes desplazarte hasta una casilla contigua al enemigo (1 casilla).`,
          'info'
        );
      }
      return;
    }

    if (monster.isBoss) {
      addLog(`⚡ ¡COMBATE CONTRA EL JEFE! ${activeHero.name} ataca a ${monster.name}!`, 'danger');
    }

    // Roll Combat Dice for Hero and Monster
    const atkDice = effectiveAttackDice(activeHero, rangedShot);
    const attackerRoll = rollCombatDice(atkDice);
    const defenderRoll = rollCombatDice(monster.asleep ? 0 : monster.defendDice);

    const hits = attackerRoll.skulls;
    // Monsters defend ONLY with Black Shields. Postura de Roca: with 2+ skulls they cannot block.
    const blocks =
      hasSkill(activeHero, 'dwarf_stone_stance') && hits >= 2 ? 0 : defenderRoll.blackShields;
    const damage = Math.max(0, hits - blocks);
    if (activeHero.attackBonusNextAttack) {
      setHeroes((prev) =>
        prev.map((h) => (h.id === activeHero.id ? { ...h, attackBonusNextAttack: 0 } : h))
      );
    }

    setCombatState({
      attackerName: activeHero.name,
      attackerType: 'hero',
      attackerAttackDice: atkDice,
      defenderName: monster.name,
      defenderType: 'monster',
      defenderDefendDice: monster.defendDice,
      defenderBodyPoints: monster.bodyPoints,
      attackerRoll,
      defenderRoll,
      damageDealt: damage,
      resolved: false,
      targetId: monster.id,
      isBoss: Boolean(monster.isBoss),
    });
  };

  // ACTION: Initiate Attack from Action Console Button
  const handleInitiateAttack = () => {
    if (activeHero.isDead || combatState) return;

    if (hasActed) {
      audio.playBlock();
      addLog(
        `⚠️ ${activeHero.name} ya realizó su acción este turno (buscar tesoros, trampas o atacar). En HeroQuest solo se permite 1 acción por ronda. Pulsa "FIN DEL TURNO".`,
        'info'
      );
      return;
    }

    if (targetableMonsters.length > 0) {
      const firstTarget = activeQuest.monsters.find((m) => targetableMonsters.includes(m.id));
      if (firstTarget) handleMonsterClick(firstTarget);
    } else {
      audio.playBlock();
      if (activeHero.heroClass === 'wizard') {
        const readySpells = activeHero.spells.filter((s) => !s.isUsed).length;
        addLog(
          `🧙‍♂️ ${activeHero.name} (Mago) porta una Daga corta y no tiene monstruos adyacentes a 1 casilla. ¡Usa el botón "HECHIZO" (${readySpells} disponibles) para atacar a distancia con magia!`,
          'info'
        );
      } else {
        addLog(
          `⚔️ No hay criaturas a 1 casilla de ${activeHero.name}. Para atacar cuerpo a cuerpo debes desplazarte hasta quedar pegado a un enemigo.`,
          'info'
        );
      }
    }
  };

  // ACTION: Toggle Hero AI / Manual mode on the fly
  const handleToggleHeroAI = (heroId: string) => {
    audio.playStep();
    setHeroes((prev) =>
      prev.map((h) => {
        if (h.id === heroId) {
          const nextState = !h.isAI;
          addLog(
            `${nextState ? '🤖' : '👤'} ${h.name} ahora está en modo ${nextState ? 'CONTROL POR IA' : 'CONTROL MANUAL (JUGADOR)'}.`,
            'info'
          );
          return { ...h, isAI: nextState };
        }
        return h;
      })
    );
  };

  // Finish Morcar's turn cleanly and advance to the first living hero with fresh action & move state
  const finishMorcarTurn = useCallback((overrideHeroes?: Hero[]) => {
    // Sir Ragnar makes for the stairs at the end of each round once freed
    const r = activeQuest.rescueTarget;
    if (r && r.freed && !r.isDead && !r.escaped) {
      const occupants = [
        ...heroesRef.current.filter((h) => !h.isDead).map((h) => ({ x: h.x, y: h.y })),
        ...activeQuest.monsters.filter((m) => !m.isDead && m.revealed).map((m) => ({ x: m.x, y: m.y })),
      ];
      const path = findBFSPath(
        { x: r.x, y: r.y },
        (pt) => pt.x === activeQuest.exitPosition.x && pt.y === activeQuest.exitPosition.y,
        activeQuest,
        occupants,
        40
      );
      if (path.length > 0) {
        const steps = path.slice(0, 6);
        const dest = steps[steps.length - 1];
        const escaped =
          dest.x === activeQuest.exitPosition.x && dest.y === activeQuest.exitPosition.y;
        setActiveQuest((prev) => ({
          ...prev,
          rescueTarget: prev.rescueTarget
            ? { ...prev.rescueTarget, x: dest.x, y: dest.y, escaped }
            : prev.rescueTarget,
        }));
        addLog(
          escaped
            ? `🏆 ¡Sir Ragnar ha llegado a la escalera y está a salvo! Escapad vosotros también.`
            : `🛡️ Sir Ragnar avanza ${steps.length} casillas hacia la escalera.`,
          escaped ? 'loot' : 'info'
        );
      }
    }
    isMorcarProcessing.current = false;
    setActiveActorOverride(null);
    setPendingMonsterQueue([]);
    setIsMorcarTurn(false);
    setRoundNumber((prev) => prev + 1);

    const listToCheck = overrideHeroes || heroesRef.current;
    const firstLivingIndex = listToCheck.findIndex((h) => !h.isDead && h.bodyPoints > 0);

    if (firstLivingIndex === -1) {
      setOutcomeState({ isOpen: true, isVictory: false });
      return;
    }

    setActiveHeroIndex(firstLivingIndex);
    setMovementRemaining(0);
    setHasRolledMovement(false);
    setHasActed(false);
    aiVisitedThisTurn.current.clear();
    addLog(`✨ NUEVA RONDA: Comienza el turno de ${listToCheck[firstLivingIndex].name}.`, 'turn');
  }, [addLog, activeQuest]);

  // Execute next monster attack in Morcar's sequence:
  const executeNextMonsterAttack = useCallback(
    (
      queue: Monster[],
      currentHeroes: Hero[],
      currentMonsters: Monster[]
    ) => {
      let nextMonster: Monster | null = null;
      let targetHero: Hero | null = null;
      let remainingQueue: Monster[] = [];

      for (let i = 0; i < queue.length; i++) {
        const candidate = queue[i];
        const freshMonster = currentMonsters.find((m) => m.id === candidate.id && !m.isDead);
        if (!freshMonster) continue;

        // Find LIVING adjacent heroes (strictly excluding any dead heroes!)
        const livingAdjacent = currentHeroes.filter((h) => {
          if (h.isDead || h.bodyPoints <= 0) return false;
          const dx = Math.abs(h.x - freshMonster.x);
          const dy = Math.abs(h.y - freshMonster.y);
          const isAdj = dx <= 1 && dy <= 1 && (dx + dy > 0);
          if (!isAdj) return false;
          return canCrossBoundary(freshMonster.x, freshMonster.y, h.x, h.y, activeQuest.rooms, activeQuest.doors);
        });

        if (livingAdjacent.length > 0) {
          nextMonster = freshMonster;
          targetHero = [...livingAdjacent].sort(
            (a, b) => a.bodyPoints - b.bodyPoints || effectiveDefendDice(a) - effectiveDefendDice(b)
          )[0];
          remainingQueue = queue.slice(i + 1);
          break;
        }
      }

      if (!nextMonster || !targetHero) {
        // No further monster attacks possible in this turn
        isMorcarProcessing.current = false;
        setActiveActorOverride(null);
        finishMorcarTurn(currentHeroes);
        return;
      }

      // Roll fresh combat dice at attack execution time with targetHero's current HP!
      const atkRoll = rollCombatDice(nextMonster.attackDice + (nextMonster.attackBonus || 0));
      const defRoll = rollCombatDice(effectiveDefendDice(targetHero));
      const hits = atkRoll.skulls;
      const blocks = defRoll.whiteShields;
      const dmg = Math.max(0, hits - blocks);

      setPendingMonsterQueue(remainingQueue);
      setActiveActorOverride({ x: nextMonster.x, y: nextMonster.y });

      setCombatState({
        attackerName: nextMonster.name,
        attackerType: 'monster',
        attackerAttackDice: nextMonster.attackDice + (nextMonster.attackBonus || 0),
        defenderName: targetHero.name,
        defenderType: 'hero',
        defenderDefendDice: effectiveDefendDice(targetHero),
        defenderBodyPoints: targetHero.bodyPoints,
        attackerRoll: atkRoll,
        defenderRoll: defRoll,
        damageDealt: dmg,
        resolved: false,
        targetId: targetHero.id,
        isBoss: Boolean(nextMonster.isBoss),
      });
    },
    [activeQuest.rooms, activeQuest.doors, finishMorcarTurn]
  );

  // Resolve Combat Modal
  const handleConfirmCombat = () => {
    if (!combatState) return;

    const { targetId, damageDealt = 0, defenderName, attackerName, defenderType, isBoss } = combatState;

    if (defenderType === 'monster') {
      const monster = activeQuest.monsters.find((m) => m.id === targetId);
      if (monster) {
        const remainingHp = monster.bodyPoints - damageDealt;
        const isDead = remainingHp <= 0;

        const updatedMonsters = activeQuest.monsters.map((m) =>
          m.id === targetId ? { ...m, bodyPoints: remainingHp, isDead } : m
        );

        setActiveQuest((prev) => ({ ...prev, monsters: updatedMonsters }));

        if (isDead) {
          audio.playFanfare();
          const updatedHero: Hero = {
            ...activeHero,
            gold: activeHero.gold + monster.bountyGold,
            skillPoints: activeHero.skillPoints + monster.bountyExp,
          };
          setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));

          const otherMonstersRemaining = updatedMonsters.filter((m) => !m.isDead).length;
          const isBossAlive = updatedMonsters.some((m) => m.isBoss && !m.isDead);

          if (isBoss) {
            if (otherMonstersRemaining === 0) {
              addLog(
                `🏆 ¡EL JEFE SUPREMO ${monster.name.toUpperCase()} HA SIDO ANIQUILADO Y LA MAZMORRA ESTÁ PURGADA! Gana +${monster.bountyGold}🪙 y +${monster.bountyExp}💎 PH. ¡Dirigíos a las escaleras de salida para escapar con la victoria!`,
                'loot'
              );
            } else {
              addLog(
                `⚡ ¡EL JEFE SUPREMO ${monster.name.toUpperCase()} HA CAÍDO! Gana +${monster.bountyGold}🪙 y +${monster.bountyExp}💎 PH. La salida está libre; purgar los ${otherMonstersRemaining} monstruos restantes da botín extra.`,
                'combat'
              );
            }
          } else {
            if (!isBossAlive && otherMonstersRemaining === 0) {
              addLog(
                `🎉 ¡Todos los monstruos han sido erradicados y el Jefe derrotado! Gana +${monster.bountyGold}🪙 y +${monster.bountyExp}💎 PH. ¡La mazmorra está despejada! ¡Id a las escaleras de salida!`,
                'loot'
              );
            } else {
              addLog(
                `⚔️ ¡${attackerName} destruye a ${monster.name}! Gana +${monster.bountyGold}🪙 y +${monster.bountyExp}💎 PH. (${otherMonstersRemaining} monstruos restantes)`,
                'combat'
              );
            }
          }
        } else {
          addLog(
            `⚔️ ${attackerName} asesta ${damageDealt} daño a ${monster.name}. (Le quedan ${remainingHp} PV)`,
            'combat'
          );
        }
      }

      // Hero attacked on their turn -> consumes this hero's action
      setCombatState(null);
      setHasActed(true);
    } else {
      // Monster attacked Hero during Morcar's turn
      const hero = heroes.find((h) => h.id === targetId);
      let updatedHeroesList = heroes;

      if (hero) {
        let finalDamage = damageDealt;
        let mindLeft = hero.mindPoints;
        let mirageUsed = hero.mirageUsedThisQuest;
        if (finalDamage > 0 && hasSkill(hero, 'elf_mirage') && !mirageUsed) {
          finalDamage = 0;
          mirageUsed = true;
          addLog(`✨ ¡Danza del Espejismo! ${hero.name} esquiva por completo el golpe.`, 'spell');
        } else if (finalDamage > 0 && hasSkill(hero, 'wiz_mana_shield') && mindLeft > 0) {
          finalDamage -= 1;
          mindLeft -= 1;
          addLog(`🛡️ Escudo de Maná: ${hero.name} consume 1 Punto de Mente y anula 1 herida.`, 'spell');
        }
        const remainingHp = Math.max(0, hero.bodyPoints - finalDamage);
        const isDead = remainingHp <= 0;

        const updatedHero: Hero = {
          ...hero,
          bodyPoints: remainingHp,
          mindPoints: mindLeft,
          mirageUsedThisQuest: mirageUsed,
          defenseBonusUntilWounded: finalDamage > 0 ? 0 : hero.defenseBonusUntilWounded,
          isDead,
        };

        updatedHeroesList = heroes.map((h) => (h.id === updatedHero.id ? updatedHero : h));
        heroesRef.current = updatedHeroesList;
        setHeroes(updatedHeroesList);

        if (isDead) {
          audio.playDamage();
          addLog(`💀 ¡${hero.name} ha caído en combate ante el ataque de ${attackerName}!`, 'danger');

          const allDead = updatedHeroesList.every((h) => h.isDead || h.bodyPoints <= 0);
          if (allDead) {
            setCombatState(null);
            setPendingMonsterQueue([]);
            isMorcarProcessing.current = false;
            setActiveActorOverride(null);
            setOutcomeState({ isOpen: true, isVictory: false });
            return;
          }
        } else {
          addLog(`🛡️ ${attackerName} hiere a ${hero.name} infligiendo ${Math.max(0, hero.bodyPoints - remainingHp)} de daño.`, 'combat');
        }
      }

      setCombatState(null);
      setHasActed(false);

      if (pendingMorcarCallbackRef.current) {
        const cb = pendingMorcarCallbackRef.current;
        pendingMorcarCallbackRef.current = null;
        cb();
        return;
      }

      if (pendingMonsterQueue.length > 0) {
        executeNextMonsterAttack(pendingMonsterQueue, updatedHeroesList, activeQuest.monsters);
        return;
      }

      // Conclude Morcar's turn cleanly
      isMorcarProcessing.current = false;
      setActiveActorOverride(null);
      finishMorcarTurn(updatedHeroesList);
    }
  };

  // ACTION: Search Room for Treasure
  const handleSearchTreasure = () => {
    if (!activeRoom || hasActed || activeHero.isDead) return;

    audio.playLoot();

    const updatedRooms = activeQuest.rooms.map((r) =>
      r.id === activeRoom.id ? { ...r, treasureSearched: true } : r
    );
    setActiveQuest((prev) => ({ ...prev, rooms: updatedRooms }));

    const rand = Math.random();
    if (rand < 0.45) {
      const gold = Math.floor(Math.random() * 40) + 20;
      const updatedHero: Hero = { ...activeHero, gold: activeHero.gold + gold };
      setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
      addLog(`💰 ${activeHero.name} encuentra un cofre oculto con ${gold} monedas de oro!`, 'loot');
    } else if (rand < 0.75) {
      const potion = {
        id: `potion_${Date.now()}`,
        name: 'Poción de Curación',
        type: 'potion' as const,
        description: 'Restaura hasta 4 Puntos de Cuerpo perdidos.',
        cost: 100,
        usableBy: ['barbarian', 'dwarf', 'elf', 'wizard'] as HeroClass[],
        icon: '🧪',
        consumable: true,
        effect: 'heal_4' as const,
      };
      const updatedHero: Hero = { ...activeHero, inventory: [...activeHero.inventory, potion] };
      setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
      addLog(`🧪 ¡${activeHero.name} halla una Poción de Curación milagrosa!`, 'loot');
    } else {
      audio.playTrap();
      addLog(`⚠️ ¡EMBOSCADA! Un Goblin surge de las grietas atacando a ${activeHero.name}!`, 'trap');
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];
      let ambushPos = { x: activeHero.x, y: activeHero.y };
      for (const { dx, dy } of dirs) {
        const ax = activeHero.x + dx;
        const ay = activeHero.y + dy;
        if (ax < 0 || ax >= activeQuest.mapWidth || ay < 0 || ay >= activeQuest.mapHeight) continue;
        if (!canCrossBoundary(activeHero.x, activeHero.y, ax, ay, activeQuest.rooms, activeQuest.doors)) continue;
        const isOccFurn = activeQuest.furniture.some((f) => ax >= f.x && ax < f.x + f.w && ay >= f.y && ay < f.y + f.h);
        if (isOccFurn) continue;
        const isOccHero = heroes.some((h) => !h.isDead && h.x === ax && h.y === ay);
        const isOccMon = activeQuest.monsters.some((m) => !m.isDead && m.x === ax && m.y === ay);
        if (!isOccHero && !isOccMon) {
          ambushPos = { x: ax, y: ay };
          break;
        }
      }

      const ambushMonster = {
        id: `ambush_${Date.now()}`,
        type: 'goblin' as const,
        name: 'Goblin Emboscado',
        bodyPoints: 1,
        maxBodyPoints: 1,
        mindPoints: 1,
        attackDice: 2,
        defendDice: 1,
        moveSpaces: 10,
        x: ambushPos.x,
        y: ambushPos.y,
        roomId: activeRoom.id,
        revealed: true,
        isDead: false,
        bountyGold: 15,
        bountyExp: 1,
        icon: '👺',
        color: '#84cc16',
      };
      setActiveQuest((prev) => ({ ...prev, monsters: [...prev.monsters, ambushMonster] }));
    }

    setHasActed(true);
  };

  // ACTION: Search for Traps and Secret Doors
  const handleSearchTraps = () => {
    if (hasActed || activeHero.isDead) return;

    audio.playSpell();

    let foundCount = 0;
    const updatedTraps = activeQuest.traps.map((t) => {
      const dist = Math.abs(t.x - activeHero.x) + Math.abs(t.y - activeHero.y);
      // Traps cannot be detected through solid stone walls without an open door
      const canSee = canCrossBoundary(activeHero.x, activeHero.y, t.x, t.y, activeQuest.rooms, activeQuest.doors);
      if (dist <= 4 && !t.detected && canSee) {
        foundCount++;
        return { ...t, detected: true };
      }
      return t;
    });

    let secretFound = 0;
    const updatedDoors = activeQuest.doors.map((d) => {
      if (!d.isSecret || d.revealed) return d;
      const near =
        Math.abs(d.tileA.x - activeHero.x) + Math.abs(d.tileA.y - activeHero.y) <= 4 ||
        Math.abs(d.tileB.x - activeHero.x) + Math.abs(d.tileB.y - activeHero.y) <= 4;
      if (near) {
        secretFound++;
        return { ...d, revealed: true };
      }
      return d;
    });

    const updatedRooms = activeRoom
      ? activeQuest.rooms.map((r) => (r.id === activeRoom.id ? { ...r, trapsSearched: true } : r))
      : activeQuest.rooms;
    setActiveQuest((prev) => ({ ...prev, rooms: updatedRooms, traps: updatedTraps, doors: updatedDoors }));

    if (foundCount > 0) {
      addLog(`⚠️ ¡${activeHero.name} detecta con pericia ${foundCount} trampa(s) mortal(es)!`, 'trap');
    }
    if (secretFound > 0) {
      addLog(`🚪 ¡${activeHero.name} descubre una PUERTA SECRETA en el muro!`, 'loot');
    }
    if (foundCount === 0 && secretFound === 0) {
      addLog(`🔍 ${activeHero.name} inspecciona las losas: ni trampas ni puertas secretas.`, 'info');
    }

    setHasActed(true);
  };

  // ACTION: Disarm Trap
  const handleDisarmTrap = () => {
    if (hasActed || activeHero.isDead) return;

    const hasTools = activeHero.heroClass === 'dwarf' || activeHero.inventory.some((i) => i.effect === 'trap_tool');
    if (!hasTools) {
      audio.playBlock();
      addLog(
        `⚠️ Solo el Enano o héroes equipados con el "Juego de Herramientas de Desarmar" pueden intentar desactivar trampas. Cómpralo en la Armería.`,
        'info'
      );
      return;
    }

    const nearbyTrap = activeQuest.traps.find(
      (t) =>
        t.detected &&
        !t.sprung &&
        Math.abs(t.x - activeHero.x) + Math.abs(t.y - activeHero.y) === 1 &&
        canCrossBoundary(activeHero.x, activeHero.y, t.x, t.y, activeQuest.rooms, activeQuest.doors)
    );
    if (!nearbyTrap) {
      audio.playBlock();
      addLog(`⚠️ No hay trampas detectadas adyacentes a ${activeHero.name} sin muros de por medio.`, 'info');
      return;
    }

    if (activeHero.heroClass === 'dwarf') {
      audio.playLoot();
      nearbyTrap.sprung = true;
      const updatedHero: Hero = { ...activeHero, gold: activeHero.gold + 25, skillPoints: activeHero.skillPoints + 1 };
      setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
      addLog(
        `⛏️ ¡${activeHero.name} (Enano) neutraliza la trampa a la perfección y recupera 25🪙 de piezas!`,
        'loot'
      );
    } else {
      const roll = rollCombatDice(1);
      if (roll.blackShields > 0) {
        audio.playTrap();
        nearbyTrap.sprung = true;
        const newHp = Math.max(0, activeHero.bodyPoints - nearbyTrap.damage);
        const isHeroDead = newHp <= 0;
        const updatedHero: Hero = {
          ...activeHero,
          bodyPoints: newHp,
          isDead: isHeroDead,
        };
        const nextHeroesList = heroes.map((h) => (h.id === updatedHero.id ? updatedHero : h));
        heroesRef.current = nextHeroesList;
        setHeroes(nextHeroesList);

        if (isHeroDead) {
          audio.playDamage();
          addLog(`💀 ¡FALLO FATAL! La trampa detonó y mató a ${activeHero.name}.`, 'danger');
          const anyLiving = nextHeroesList.some((h) => !h.isDead && h.bodyPoints > 0);
          if (!anyLiving) {
            setOutcomeState({ isOpen: true, isVictory: false });
            return;
          }
        } else {
          addLog(`💥 ¡FALLO AL DESARMAR! El resorte se activó e hirió a ${activeHero.name} (-${nearbyTrap.damage} PV).`, 'trap');
        }
      } else {
        audio.playLoot();
        nearbyTrap.sprung = true;
        addLog(`🛠️ ¡${activeHero.name} usa sus Herramientas de Zapador y desactiva la trampa con éxito!`, 'loot');
      }
    }

    setHasActed(true);
  };

  // ACTION: Cast Elemental Spell — every spell does what its card says
  const handleCastSpell = (spell: Spell, targetId: string, targetType: 'monster' | 'hero') => {
    const caster = activeHero;
    const markUsed = (list: Hero[]) =>
      list.map((h) =>
        h.id === caster.id
          ? { ...h, spells: h.spells.map((sp) => (sp.id === spell.id ? { ...sp, isUsed: true } : sp)) }
          : h
      );

    const damageMonster = (monster: Monster, hits: number, label: string) => {
      const def = rollCombatDice(monster.asleep ? 0 : monster.defendDice);
      let dmg = Math.max(0, hits - def.blackShields);
      if (hasSkill(caster, 'wiz_elemental_mastery')) dmg += 1;
      const newHp = Math.max(0, monster.bodyPoints - dmg);
      const isDead = newHp <= 0;
      setActiveQuest((prev) => ({
        ...prev,
        monsters: prev.monsters.map((m) =>
          m.id === monster.id ? { ...m, bodyPoints: newHp, isDead } : m
        ),
      }));
      if (isDead) {
        audio.playFanfare();
        setHeroes((prev) =>
          markUsed(prev).map((h) =>
            h.id === caster.id
              ? { ...h, gold: h.gold + monster.bountyGold, skillPoints: h.skillPoints + monster.bountyExp }
              : h
          )
        );
        addLog(
          `🔥 ¡${label} destruye a ${monster.name}! +${monster.bountyGold}🪙 +${monster.bountyExp}💎 PH.${monster.isBoss ? ' ¡El jefe ha caído: la salida está libre!' : ''}`,
          'spell'
        );
      } else {
        setHeroes((prev) => markUsed(prev));
        addLog(
          `🔥 ${label} golpea a ${monster.name}: ${hits} calavera(s), bloquea ${def.blackShields} con escudos negros, sufre ${dmg} daño (${newHp} PV).`,
          'spell'
        );
      }
    };

    if (spell.effectType === 'heal') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        const healed = Math.min(ally.maxBodyPoints, ally.bodyPoints + spell.value);
        setHeroes((prev) =>
          markUsed(prev).map((h) => (h.id === targetId ? { ...h, bodyPoints: healed } : h))
        );
        addLog(`✨ ¡${caster.name} lanza ${spell.name} y cura a ${ally.name} hasta ${healed} PV!`, 'spell');
      }
    } else if (spell.effectType === 'damage') {
      const monster = activeQuest.monsters.find((m) => m.id === targetId);
      if (monster) damageMonster(monster, spell.value, spell.name);
    } else if (spell.effectType === 'genie') {
      const monster = activeQuest.monsters.find((m) => m.id === targetId);
      if (monster) {
        const roll = rollCombatDice(5);
        addLog(`🧞 ¡El Genio ataca a ${monster.name} con 5 dados: ${roll.skulls} calavera(s)!`, 'spell');
        damageMonster(monster, roll.skulls, 'El Genio');
      }
    } else if (spell.effectType === 'buff_attack') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        setHeroes((prev) =>
          markUsed(prev).map((h) =>
            h.id === targetId
              ? { ...h, attackBonusNextAttack: (h.attackBonusNextAttack || 0) + spell.value }
              : h
          )
        );
        addLog(`🦁 ¡Valor! ${ally.name} gana +${spell.value} dados de ataque en su próximo golpe.`, 'spell');
      }
    } else if (spell.effectType === 'buff_defense') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        setHeroes((prev) =>
          markUsed(prev).map((h) =>
            h.id === targetId ? { ...h, defenseBonusUntilWounded: spell.value } : h
          )
        );
        addLog(`🪨 Piel de Roca: ${ally.name} gana +${spell.value} dado de defensa hasta recibir una herida.`, 'spell');
      }
    } else if (spell.effectType === 'veil') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        setHeroes((prev) =>
          markUsed(prev).map((h) => (h.id === targetId ? { ...h, veilOfMist: true } : h))
        );
        addLog(`🌫️ Velo de Niebla: ${ally.name} podrá atravesar monstruos en su próximo movimiento.`, 'spell');
      }
    } else if (spell.effectType === 'buff_move') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        const alreadyRolled = ally.id === caster.id && hasRolledMovement;
        setHeroes((prev) =>
          markUsed(prev).map((h) =>
            h.id === targetId && !alreadyRolled ? { ...h, moveMultiplierNextRoll: 2 } : h
          )
        );
        if (alreadyRolled) {
          setMovementRemaining((prev) => prev + lastRollTotalRef.current);
          addLog(`💨 Viento Veloz: ${ally.name} gana ${lastRollTotalRef.current} casillas extra ahora mismo.`, 'spell');
        } else {
          addLog(`💨 Viento Veloz: ${ally.name} duplicará su próxima tirada de movimiento.`, 'spell');
        }
      }
    } else if (spell.effectType === 'pass_rock') {
      const ally = heroes.find((h) => h.id === targetId);
      if (ally) {
        setHeroes((prev) =>
          markUsed(prev).map((h) => (h.id === targetId ? { ...h, passThroughRock: true } : h))
        );
        addLog(`🪨 Atravesar la Roca: ${ally.name} puede cruzar muros en su próximo movimiento.`, 'spell');
      }
    } else if (spell.effectType === 'sleep' || spell.effectType === 'tempest') {
      const monster = activeQuest.monsters.find((m) => m.id === targetId);
      if (monster) {
        setHeroes((prev) => markUsed(prev));
        setActiveQuest((prev) => ({
          ...prev,
          monsters: prev.monsters.map((m) =>
            m.id === targetId
              ? { ...m, stunnedTurns: 1, asleep: spell.effectType === 'sleep' }
              : m
          ),
        }));
        addLog(
          spell.effectType === 'sleep'
            ? `💤 ¡${monster.name} cae dormido: pierde su turno y no puede defenderse!`
            : `🌪️ ¡La Tempestad aturde a ${monster.name}: pierde su próximo turno!`,
          'spell'
        );
      }
    }

    setHasActed(true);
  };

  // Next Hero or switch to Morcar
  const handleEndTurn = useCallback(() => {
    setMovementRemaining(0);
    setHasRolledMovement(false);
    setHasActed(false);
    aiVisitedThisTurn.current.clear();

    const currentHeroes = heroesRef.current;
    const livingHeroes = currentHeroes.filter((h) => !h.isDead && h.bodyPoints > 0);
    if (livingHeroes.length === 0) {
      setOutcomeState({ isOpen: true, isVictory: false });
      return;
    }

    let nextIndex = activeHeroIndex + 1;
    while (nextIndex < currentHeroes.length && (currentHeroes[nextIndex].isDead || currentHeroes[nextIndex].bodyPoints <= 0)) {
      nextIndex++;
    }

    if (nextIndex >= currentHeroes.length) {
      setIsMorcarTurn(true);
      addLog(`💀 TURNO DE MORCAR: ¡Las criaturas de las tinieblas se movilizan y atacan!`, 'danger');
    } else {
      setActiveHeroIndex(nextIndex);
      addLog(`Turno de ${currentHeroes[nextIndex].name} (${currentHeroes[nextIndex].title}).`, 'turn');
    }
  }, [activeHeroIndex, addLog]);

  // Morcar's Turn: MONSTERS ADVANCE STEP-BY-STEP AND ATTACK (Cinematic step animation with camera auto-focus!)
  const handleMorcarStep = () => {
    if (isMorcarProcessing.current || combatState) return;

    audio.playDamage();

    const livingHeroes = heroesRef.current.filter((h) => !h.isDead && h.bodyPoints > 0);
    if (livingHeroes.length === 0) {
      setOutcomeState({ isOpen: true, isVictory: false });
      return;
    }

    isMorcarProcessing.current = true;

    // Filter active, revealed, living monsters
    const activeMonsters = activeQuest.monsters.filter((m) => !m.isDead && m.revealed);

    if (activeMonsters.length === 0) {
      addLog(`Las sombras permanecen en calma. No hay criaturas despiertas.`, 'info');
      isMorcarProcessing.current = false;
      setActiveActorOverride(null);
      finishMorcarTurn(heroesRef.current);
      return;
    }

    let mIdx = 0;
    let latestMonsters = [...activeQuest.monsters];

    const processNextMonster = () => {
      if (mIdx >= activeMonsters.length) {
        // All monsters processed!
        isMorcarProcessing.current = false;
        setActiveActorOverride(null);
        finishMorcarTurn(heroesRef.current);
        return;
      }

      const monsterRef = activeMonsters[mIdx];
      mIdx++;

      // Verify monster is still alive
      const currentMonster = latestMonsters.find((m) => m.id === monsterRef.id && !m.isDead);
      if (!currentMonster) {
        processNextMonster();
        return;
      }

      // Stunned/asleep monsters lose this turn
      if ((currentMonster.stunnedTurns || 0) > 0) {
        addLog(
          currentMonster.asleep
            ? `💤 ${currentMonster.name} sigue dormido y pierde su turno.`
            : `🌪️ ${currentMonster.name} está aturdido y pierde su turno.`,
          'spell'
        );
        latestMonsters = latestMonsters.map((m) =>
          m.id === currentMonster.id
            ? { ...m, stunnedTurns: Math.max(0, (m.stunnedTurns || 1) - 1), asleep: false }
            : m
        );
        setActiveQuest((prev) => ({ ...prev, monsters: latestMonsters }));
        setTimeout(processNextMonster, 250);
        return;
      }

      // Boss spell, once per quest: Morcar's bolt at the weakest hero in sight
      if (
        currentMonster.isBoss &&
        !currentMonster.bossSpellUsed &&
        currentMonster.mindPoints >= 3
      ) {
        const heroesNow = heroesRef.current.filter((h) => !h.isDead && h.bodyPoints > 0);
        const inSight = heroesNow.filter((h) => hasLineOfSight(currentMonster, h, activeQuest, 8));
        const adjacentNow = heroesNow.some(
          (h) => Math.abs(h.x - currentMonster.x) <= 1 && Math.abs(h.y - currentMonster.y) <= 1
        );
        if (inSight.length > 0 && !adjacentNow) {
          const victim = [...inSight].sort((a, b) => a.bodyPoints - b.bodyPoints)[0];
          latestMonsters = latestMonsters.map((m) =>
            m.id === currentMonster.id ? { ...m, bossSpellUsed: true } : m
          );
          setActiveQuest((prev) => ({ ...prev, monsters: latestMonsters }));
          setActiveActorOverride({ x: currentMonster.x, y: currentMonster.y });
          const atkRoll = rollCombatDice(3);
          const defRoll = rollCombatDice(effectiveDefendDice(victim));
          const dmg = Math.max(0, atkRoll.skulls - defRoll.whiteShields);
          addLog(`⚡ ¡${currentMonster.name} lanza un rayo de Morcar contra ${victim.name}!`, 'danger');
          pendingMorcarCallbackRef.current = () => setTimeout(processNextMonster, 300);
          setCombatState({
            attackerName: `${currentMonster.name} (rayo de Morcar)`,
            attackerType: 'monster',
            attackerAttackDice: 3,
            defenderName: victim.name,
            defenderType: 'hero',
            defenderDefendDice: effectiveDefendDice(victim),
            defenderBodyPoints: victim.bodyPoints,
            attackerRoll: atkRoll,
            defenderRoll: defRoll,
            damageDealt: dmg,
            resolved: false,
            targetId: victim.id,
            isBoss: true,
          });
          return;
        }
      }

      const freshLivingHeroes = heroesRef.current.filter((h) => !h.isDead && h.bodyPoints > 0);
      if (freshLivingHeroes.length === 0) {
        isMorcarProcessing.current = false;
        setActiveActorOverride(null);
        setOutcomeState({ isOpen: true, isVictory: false });
        return;
      }

      // Compute movement path with latest monster positions!
      let movePath = getMonsterMovePath(currentMonster, activeQuest, freshLivingHeroes, latestMonsters);

      // Malicia de Morcar: a monster in a room with companions and no hero
      // inside holds at the threshold one round instead of filing out alone.
      const monsterRoom = activeQuest.rooms.find(
        (r) =>
          currentMonster.x >= r.x && currentMonster.x < r.x + r.w &&
          currentMonster.y >= r.y && currentMonster.y < r.y + r.h
      );
      if (monsterRoom && !currentMonster.heldOnce && movePath.length > 2) {
        const companions = latestMonsters.filter(
          (m) => !m.isDead && m.id !== currentMonster.id && m.roomId === monsterRoom.id
        ).length;
        const heroInside = freshLivingHeroes.some(
          (h) => h.x >= monsterRoom.x && h.x < monsterRoom.x + monsterRoom.w && h.y >= monsterRoom.y && h.y < monsterRoom.y + monsterRoom.h
        );
        if (companions >= 2 && !heroInside) {
          latestMonsters = latestMonsters.map((m) =>
            m.id === currentMonster.id ? { ...m, heldOnce: true } : m
          );
          setActiveQuest((prev) => ({ ...prev, monsters: latestMonsters }));
          addLog(`👹 ${currentMonster.name} aguarda junto a la puerta con los suyos, en vez de salir solo.`, 'danger');
          movePath = movePath.slice(0, 1);
        }
      }

      // Focus camera on monster before it moves
      setActiveActorOverride({ x: currentMonster.x, y: currentMonster.y });

      if (movePath.length === 0) {
        // Monster doesn't move. Check if it can attack!
        checkMonsterAttackAndProceed(currentMonster, freshLivingHeroes);
      } else {
        // Animate movement tile-by-tile
        let stepIdx = 0;
        addLog(`👹 ${currentMonster.name} avanza ${movePath.length} casillas acechando a los héroes.`, 'danger');

        const moveInterval = setInterval(() => {
          if (stepIdx >= movePath.length) {
            clearInterval(moveInterval);
            // Finished moving! Check attack
            const finalPos = movePath[movePath.length - 1];
            latestMonsters = latestMonsters.map((m) => (m.id === currentMonster.id ? { ...m, x: finalPos.x, y: finalPos.y } : m));
            const updatedFreshMonster = { ...currentMonster, x: finalPos.x, y: finalPos.y };
            checkMonsterAttackAndProceed(updatedFreshMonster, freshLivingHeroes);
            return;
          }

          const nextTile = movePath[stepIdx];
          stepIdx++;

          // Synchronize local tracking array
          latestMonsters = latestMonsters.map((m) => (m.id === currentMonster.id ? { ...m, x: nextTile.x, y: nextTile.y } : m));

          // Update monster position in quest state
          setActiveQuest((prev) => ({
            ...prev,
            monsters: prev.monsters.map((m) => (m.id === currentMonster.id ? { ...m, x: nextTile.x, y: nextTile.y } : m)),
          }));

          // Focus camera on current step tile & play step sound
          setActiveActorOverride({ x: nextTile.x, y: nextTile.y });
          audio.playStep();
        }, 220);
      }
    };

    const checkMonsterAttackAndProceed = (monster: Monster, freshLivingHeroes: Hero[]) => {
      // Find reachable adjacent living heroes
      const reachableHeroes = freshLivingHeroes.filter((hero) => {
        const dx = Math.abs(hero.x - monster.x);
        const dy = Math.abs(hero.y - monster.y);
        const isAdj = dx <= 1 && dy <= 1 && (dx + dy > 0);
        if (!isAdj) return false;
        return canCrossBoundary(monster.x, monster.y, hero.x, hero.y, activeQuest.rooms, activeQuest.doors);
      });

      // Sir Ragnar is a valid (and tempting) target once freed
      const rNow = activeQuest.rescueTarget;
      const ragnarReachable =
        rNow && rNow.freed && !rNow.isDead && !rNow.escaped &&
        Math.abs(rNow.x - monster.x) <= 1 && Math.abs(rNow.y - monster.y) <= 1 &&
        canCrossBoundary(monster.x, monster.y, rNow.x, rNow.y, activeQuest.rooms, activeQuest.doors);

      if (reachableHeroes.length === 0 && ragnarReachable && rNow) {
        const atkRoll = rollCombatDice(monster.attackDice + (monster.attackBonus || 0));
        const defRoll = rollCombatDice(rNow.defendDice);
        const dmg = Math.max(0, atkRoll.skulls - defRoll.whiteShields);
        const newHp = Math.max(0, rNow.bodyPoints - dmg);
        addLog(
          newHp <= 0
            ? `💀 ¡${monster.name} mata a Sir Ragnar! La misión ha fracasado.`
            : `⚔️ ${monster.name} hiere a Sir Ragnar (${dmg} daño, le quedan ${newHp} PV).`,
          'danger'
        );
        setActiveQuest((prev) => ({
          ...prev,
          rescueTarget: prev.rescueTarget
            ? { ...prev.rescueTarget, bodyPoints: newHp, isDead: newHp <= 0 }
            : prev.rescueTarget,
        }));
        if (newHp <= 0) {
          isMorcarProcessing.current = false;
          setActiveActorOverride(null);
          setOutcomeState({ isOpen: true, isVictory: false });
          return;
        }
        setTimeout(processNextMonster, 300);
        return;
      }

      if (reachableHeroes.length > 0) {
        const targetHero = [...reachableHeroes].sort(
          (a, b) => a.bodyPoints - b.bodyPoints || effectiveDefendDice(a) - effectiveDefendDice(b)
        )[0];
        const atkRoll = rollCombatDice(monster.attackDice + (monster.attackBonus || 0));
        const defRoll = rollCombatDice(effectiveDefendDice(targetHero));
        const hits = atkRoll.skulls;
        const blocks = defRoll.whiteShields;
        const dmg = Math.max(0, hits - blocks);

        // Store callback to resume after combat modal
        pendingMorcarCallbackRef.current = () => {
          setTimeout(processNextMonster, 300);
        };

        setActiveActorOverride({ x: monster.x, y: monster.y });

        setCombatState({
          attackerName: monster.name,
          attackerType: 'monster',
          attackerAttackDice: monster.attackDice + (monster.attackBonus || 0),
          defenderName: targetHero.name,
          defenderType: 'hero',
          defenderDefendDice: effectiveDefendDice(targetHero),
          defenderBodyPoints: targetHero.bodyPoints,
          attackerRoll: atkRoll,
          defenderRoll: defRoll,
          damageDealt: dmg,
          resolved: false,
          targetId: targetHero.id,
          isBoss: Boolean(monster.isBoss),
        });
      } else {
        // No attack possible, proceed to next monster
        setTimeout(processNextMonster, 180);
      }
    };

    processNextMonster();
  };

  // Guard: Automatically skip dead heroes during hero turns or trigger party defeat
  useEffect(() => {
    if (gamePhase !== 'dungeon' || outcomeState.isOpen || combatState) return;

    const livingHeroes = heroes.filter((h) => !h.isDead && h.bodyPoints > 0);
    if (livingHeroes.length === 0) {
      setOutcomeState({ isOpen: true, isVictory: false });
      return;
    }

    if (!isMorcarTurn && (activeHero.isDead || activeHero.bodyPoints <= 0)) {
      let nextIndex = activeHeroIndex + 1;
      while (nextIndex < heroes.length && (heroes[nextIndex].isDead || heroes[nextIndex].bodyPoints <= 0)) {
        nextIndex++;
      }

      if (nextIndex >= heroes.length) {
        setIsMorcarTurn(true);
        addLog(`💀 TURNO DE MORCAR: ¡Las criaturas de las tinieblas se movilizan!`, 'danger');
      } else {
        setActiveHeroIndex(nextIndex);
        setMovementRemaining(0);
        setHasRolledMovement(false);
        setHasActed(false);
        aiVisitedThisTurn.current.clear();
        addLog(`El héroe anterior ha caído. Turno de ${heroes[nextIndex].name}.`, 'turn');
      }
    }
  }, [heroes, activeHero, activeHeroIndex, gamePhase, isMorcarTurn, outcomeState.isOpen, combatState, addLog]);

  // AI companions: resource decisions here, board decisions in aiPlanner
  // (exploration with memory, door assignment, combat, loot, escort).
  useEffect(() => {
    if (gamePhase !== 'dungeon' || isMorcarTurn || !activeHero.isAI || activeHero.isDead || combatState || isAnimatingMove || outcomeState.isOpen) {
      return;
    }

    const aiTimer = setTimeout(() => {
      // 0. Healing potion only when it is worth it, and only a healing one
      const missingHp = activeHero.maxBodyPoints - activeHero.bodyPoints;
      if (activeHero.bodyPoints <= 3 || (missingHp >= 4 && activeHero.bodyPoints <= activeHero.maxBodyPoints / 2)) {
        const potionIdx = activeHero.inventory.findIndex((i) => i.effect === 'heal_4');
        if (potionIdx >= 0) {
          audio.playLoot();
          const potion = activeHero.inventory[potionIdx];
          const newHp = Math.min(activeHero.maxBodyPoints, activeHero.bodyPoints + 4);
          const updatedHero = {
            ...activeHero,
            bodyPoints: newHp,
            inventory: activeHero.inventory.filter((_, idx) => idx !== potionIdx),
          };
          setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
          addLog(`🧪 ${activeHero.name} bebe una ${potion.name} y recupera PV (${newHp}/${activeHero.maxBodyPoints}).`, 'loot');
          return;
        }
      }

      // 1. Roll movement dice first if not rolled yet
      if (!hasRolledMovement) {
        handleRollMovement();
        return;
      }

      // 2. Spells with a clear payoff: heal the badly hurt, hurt or stop
      //    dangerous monsters, Valor on the hero about to strike.
      if (canCastSpell && !hasActed) {
        const healSpell = activeHero.spells.find((sp) => !sp.isUsed && sp.effectType === 'heal');
        if (healSpell) {
          const injuredAlly = heroes
            .filter((h) => !h.isDead && h.maxBodyPoints - h.bodyPoints >= 3)
            .sort((a, b) => a.bodyPoints - b.bodyPoints)[0];
          if (injuredAlly) {
            handleCastSpell(healSpell, injuredAlly.id, 'hero');
            return;
          }
        }
        const visibleMonsters = activeQuest.monsters.filter(
          (m) => !m.isDead && m.revealed && hasLineOfSight(activeHero, m, activeQuest, 10)
        );
        const stopSpell = activeHero.spells.find(
          (sp) => !sp.isUsed && (sp.effectType === 'sleep' || sp.effectType === 'tempest')
        );
        const bigThreat = visibleMonsters
          .filter((m) => m.isBoss || m.attackDice >= 4)
          .sort((a, b) => Number(b.isBoss) - Number(a.isBoss))[0];
        if (stopSpell && bigThreat && !bigThreat.stunnedTurns) {
          handleCastSpell(stopSpell, bigThreat.id, 'monster');
          return;
        }
        const dmgSpell =
          activeHero.spells.find((sp) => !sp.isUsed && sp.effectType === 'genie') ||
          activeHero.spells.find((sp) => !sp.isUsed && sp.effectType === 'damage');
        if (dmgSpell) {
          const targets = visibleMonsters.sort(
            (a, b) => Number(b.isBoss) - Number(a.isBoss) || b.bodyPoints - a.bodyPoints
          );
          if (targets.length > 0 && (targets[0].isBoss || targets[0].bodyPoints >= 2)) {
            handleCastSpell(dmgSpell, targets[0].id, 'monster');
            return;
          }
        }
        const valorSpell = activeHero.spells.find((sp) => !sp.isUsed && sp.effectType === 'buff_attack');
        if (valorSpell) {
          const striker = heroes.find(
            (h) =>
              !h.isDead &&
              h.id !== activeHero.id &&
              activeQuest.monsters.some(
                (m) => !m.isDead && m.revealed && Math.max(Math.abs(m.x - h.x), Math.abs(m.y - h.y)) === 1
              )
          );
          if (striker) {
            handleCastSpell(valorSpell, striker.id, 'hero');
            return;
          }
        }
      }

      // 3. Strength potion before hitting something big
      if (!hasActed && !activeHero.attackBonusNextAttack) {
        const strengthIdx = activeHero.inventory.findIndex((i) => i.effect === 'strength_buff');
        const bigAdjacent = activeQuest.monsters.some(
          (m) =>
            !m.isDead &&
            m.revealed &&
            Math.max(Math.abs(m.x - activeHero.x), Math.abs(m.y - activeHero.y)) === 1 &&
            (m.isBoss || m.bodyPoints >= 3)
        );
        if (strengthIdx >= 0 && bigAdjacent) {
          audio.playLoot();
          const updatedHero = {
            ...activeHero,
            attackBonusNextAttack: (activeHero.attackBonusNextAttack || 0) + 2,
            inventory: activeHero.inventory.filter((_, idx) => idx !== strengthIdx),
          };
          setHeroes((prev) => prev.map((h) => (h.id === updatedHero.id ? updatedHero : h)));
          addLog(`🍷 ${activeHero.name} bebe la Poción de Fuerza: +2 dados en su próximo golpe.`, 'loot');
          return;
        }
      }

      // 4. Active skill when it clearly pays off
      if (
        !hasActed &&
        unlockedActiveSkill &&
        !unlockedActiveSkill.usedThisQuest &&
        (unlockedActiveSkill.effect === 'whirlwind_attack' || unlockedActiveSkill.effect === 'shatter_blow')
      ) {
        const adjacentCount = activeQuest.monsters.filter(
          (m) => !m.isDead && m.revealed && Math.max(Math.abs(m.x - activeHero.x), Math.abs(m.y - activeHero.y)) === 1
        ).length;
        if (adjacentCount >= 2 || (unlockedActiveSkill.effect === 'shatter_blow' && adjacentCount >= 1)) {
          handleUseActiveSkill();
          return;
        }
      }

      // 5. Board decision from the planner
      const plan = planAIHeroTurn({
        hero: activeHero,
        quest: activeQuest,
        heroes,
        movementRemaining,
        hasActed,
        objectiveComplete: areAllObjectivesComplete,
        seenTiles: aiSeenTiles.current,
        stoodTiles: aiStoodTiles.current,
        visitedThisTurn: aiVisitedThisTurn.current,
        trapSearchTiles: aiTrapSearchTiles.current,
      });

      // Loop guard: the same plan three ticks in a row means something is
      // stuck; end the turn instead of spinning.
      const planKey = `${activeHero.id}:${roundNumber}:${plan.kind}:${plan.kind === 'move' ? `${plan.x},${plan.y}` : plan.reason}`;
      if (aiPlanGuard.current.key === planKey) {
        aiPlanGuard.current.count += 1;
        if (aiPlanGuard.current.count >= 3) {
          aiPlanGuard.current = { key: '', count: 0 };
          handleEndTurn();
          return;
        }
      } else {
        aiPlanGuard.current = { key: planKey, count: 1 };
      }

      switch (plan.kind) {
        case 'attack': {
          const monster = activeQuest.monsters.find((m) => m.id === plan.monsterId);
          if (monster) handleMonsterClick(monster);
          else handleEndTurn();
          return;
        }
        case 'openDoor': {
          const door = activeQuest.doors.find((d) => d.id === plan.doorId);
          if (door) handleOpenDoor(door);
          else handleEndTurn();
          return;
        }
        case 'move': {
          for (const pt of plan.path) aiVisitedThisTurn.current.add(`${pt.x},${pt.y}`);
          // Walk to the planned tile; if the reachable set disagrees (ally
          // shuffled meanwhile), take the farthest planned tile it allows.
          const dest =
            validHeroMoveDestinations.find((d) => d.x === plan.x && d.y === plan.y) ||
            [...plan.path]
              .reverse()
              .map((pt) => validHeroMoveDestinations.find((d) => d.x === pt.x && d.y === pt.y))
              .find(Boolean);
          if (dest) handleTileClick(dest.x, dest.y);
          else handleEndTurn();
          return;
        }
        case 'searchTraps':
          aiTrapSearchTiles.current.add(`${activeHero.x},${activeHero.y}`);
          handleSearchTraps();
          return;
        case 'searchTreasure':
          handleSearchTreasure();
          return;
        case 'searchFurniture': {
          const furn = activeQuest.furniture.find((f) => f.id === plan.furnitureId);
          if (furn) handleFurnitureClick(furn);
          else handleEndTurn();
          return;
        }
        case 'disarmTrap':
          handleDisarmTrap();
          return;
        case 'escape':
          handleEscape();
          return;
        default:
          handleEndTurn();
      }
    }, 450);

    return () => clearTimeout(aiTimer);
  }, [
    gamePhase,
    isMorcarTurn,
    activeHero,
    hasRolledMovement,
    hasActed,
    movementRemaining,
    canCastSpell,
    combatState,
    activeQuest,
    heroes,
    handleEndTurn,
    handleTileClick,
    isAnimatingMove,
    outcomeState.isOpen,
    areAllObjectivesComplete,
    validHeroMoveDestinations,
    unlockedActiveSkill,
    roundNumber,
  ]);

  // After the outcome: classic campaign advances quest 1 -> 2 -> procedural;
  // defeat/escape retries the same board; procedural victory can descend.
  const nextClassicQuest =
    activeQuest.id === 'quest_1' ? QUESTS.find((q) => q.id === 'quest_2') : undefined;

  const handleNextOrRetry = () => {
    if (outcomeState.isVictory && nextClassicQuest) {
      setSelectedQuest(nextClassicQuest);
      startQuest(nextClassicQuest);
      return;
    }
    if (outcomeState.isVictory && activeQuest.mode === 'classic') {
      // Campaign finished: continue into the endless procedural mode
      startRandomQuest();
      return;
    }
    if (activeQuest.mode === 'procedural') {
      startRandomQuest();
    } else {
      const fresh = QUESTS.find((q) => q.id === activeQuest.id) || selectedQuest;
      setSelectedQuest(fresh);
      startQuest(fresh);
    }
  };

  const handleDescendNextFloor = () => {
    const nextFloor = (activeQuest.floor || currentFloor) + 1;
    setCurrentFloor(nextFloor);
    const newFloorQuest = generateProceduralQuest({ floorLevel: nextFloor, dungeonSize: 'epic' });
    setSelectedQuest(newFloorQuest);
    // Descending is not a full rest: heroes recover half their body points
    startQuest(newFloorQuest, { heal: 'partial' });
    addLog(`🏰 ¡La escuadra desciende al Piso ${nextFloor}! Recuperáis la mitad de los Puntos de Cuerpo.`, 'loot');
  };

  const handleContinueSaved = () => {
    setOutcomeState({ isOpen: false, isVictory: false });
    setGamePhase('dungeon');
    addLog(`📜 Partida recuperada: ${activeQuest.title}.`, 'info');
  };

  return (
    <div className="min-h-[100dvh] bg-stone-950 text-stone-100 flex flex-col font-sans select-none overflow-x-hidden">
      {gamePhase === 'title' ? (
        <TitleScreen
          heroes={heroes}
          quests={QUESTS}
          selectedQuest={selectedQuest}
          onSelectQuest={(q) => setSelectedQuest(q)}
          onUpdateHeroConfig={(updated) => setHeroes(updated)}
          onStartGame={() => startQuest(selectedQuest)}
          onStartRandomGame={startRandomQuest}
          onGenerateRandomQuest={() => startRandomQuest()}
          onOpenInstructions={() => setShowInstructions(true)}
          onOpenLore={(heroClass) => {
            if (heroClass) setInitialLoreHero(heroClass);
            setShowLore(true);
          }}
          onOpenSkills={() => setShowSkills(true)}
          completedQuests={completedQuests}
          currentFloor={currentFloor}
          hasSavedGame={hasSavedGame && savedInDungeon}
          savedQuestTitle={activeQuest.title}
          savedMeta={{
            modeLabel: activeQuest.mode === 'procedural' ? 'Aleatoria' : 'Clásica',
            floor: activeQuest.floor || currentFloor,
            savedAt: savedAt ? new Date(savedAt).toISOString() : undefined,
          }}
          onContinueSaved={handleContinueSaved}
          onDeleteSave={handleDeleteSave}
        />
      ) : (
        /* Dungeon Exploration & Board View: VIEWPORT-LOCKED WITH PINNED COMMAND DOCK */
        <div className="hq-game-shell hq-stonewall">
          {/* Main Dungeon Arena: Scrollable board arena with auto-focus centering */}
          <main className="hq-board-main relative select-none">
            <DungeonBoard
              quest={activeQuest}
              heroes={heroes}
              activeHero={activeHero}
              monsters={activeQuest.monsters}
              validMoves={validMoves}
              targetableMonsters={targetableMonsters}
              adjacentDoors={adjacentDoors}
              adjacentFurniture={adjacentFurniture}
              onTileClick={handleTileClick}
              onMonsterClick={handleMonsterClick}
              onDoorClick={handleOpenDoor}
              onFurnitureClick={handleFurnitureClick}
              isMoving={movementRemaining > 0}
              allObjectivesComplete={areAllObjectivesComplete}
              objectiveLabel={objectiveLabel}
              activeActorTile={activeActorTile}
            />
          </main>

          {/* Pinned Fixed Command Dock: Active Hero & Actions without clutter */}
          <HUD
            quest={activeQuest}
            heroes={heroes}
            activeHeroIndex={activeHeroIndex}
            isMorcarTurn={isMorcarTurn}
            roundNumber={roundNumber}
            movementRemaining={movementRemaining}
            hasRolledMovement={hasRolledMovement}
            hasActed={hasActed}
            canAttack={canAttack}
            canCastSpell={canCastSpell}
            canSearchTreasure={canSearchTreasure}
            canSearchTraps={canSearchTraps}
            canDisarmTrap={canDisarmTrap}
            adjacentDoors={adjacentDoors}
            adjacentFurniture={adjacentFurniture}
            logs={logs}
            isBossDefeated={isBossDefeated}
            bossName={bossName}
            livingMonstersCount={livingMonstersCount}
            isDungeonCleared={isDungeonCleared}
            areAllObjectivesComplete={areAllObjectivesComplete}
            unlockedActiveSkill={unlockedActiveSkill}
            onUseActiveSkill={handleUseActiveSkill}
            objectiveLabel={objectiveLabel}
            canEscape={activeHeroOnExit && !isMorcarTurn && !activeHero.isDead}
            onEscape={handleEscape}
            onRollMovement={handleRollMovement}
            onInitiateAttack={handleInitiateAttack}
            onToggleHeroAI={handleToggleHeroAI}
            onOpenSpellCast={() => setShowSpellDialog(true)}
            onSearchTreasure={handleSearchTreasure}
            onSearchTraps={handleSearchTraps}
            onDisarmTrap={handleDisarmTrap}
            onOpenAdjacentDoor={handleOpenAdjacentDoor}
            onSearchAdjacentFurniture={handleSearchAdjacentFurniture}
            onDirectionalMove={handleDirectionalMove}
            onEndTurn={handleEndTurn}
            onMorcarStep={handleMorcarStep}
            onOpenSkills={() => setShowSkills(true)}
            onOpenInstructions={() => setShowInstructions(true)}
            onOpenLore={() => setShowLore(true)}
            onReturnToTitle={() => setGamePhase('title')}
            onGenerateRandomDungeon={startRandomQuest}
            onOpenPartyOverview={() => setShowPartyModal(true)}
            onOpenQuestBriefing={() => setShowQuestBriefing(true)}
            onOpenGameLogs={() => setShowLogsModal(true)}
            isCombatActive={Boolean(combatState)}
          />
        </div>
      )}

      {/* Combat Resolution Modal with Boss banner support */}
      {combatState && (
        <CombatModal
          isOpen={Boolean(combatState)}
          attackerName={combatState.attackerName}
          attackerType={combatState.attackerType}
          attackerDiceCount={combatState.attackerAttackDice}
          defenderName={combatState.defenderName}
          defenderType={combatState.defenderType}
          defenderDiceCount={combatState.defenderDefendDice}
          defenderHp={combatState.defenderBodyPoints}
          defenderMaxHp={combatState.defenderBodyPoints}
          attackerRoll={combatState.attackerRoll}
          defenderRoll={combatState.defenderRoll}
          damageDealt={combatState.damageDealt}
          isBoss={combatState.isBoss}
          onConfirm={handleConfirmCombat}
        />
      )}

      {/* Spell Cast Picker */}
      <SpellCastDialog
        isOpen={showSpellDialog}
        caster={activeHero}
        spells={activeHero.spells}
        visibleMonsters={activeQuest.monsters.filter((m) => !m.isDead && m.revealed && hasLineOfSight(activeHero, m, activeQuest, 10))}
        allies={heroes.filter((h) => !h.isDead)}
        onCastSpell={handleCastSpell}
        onClose={() => setShowSpellDialog(false)}
      />

      {/* Instructions & Rules Manual */}
      <InstructionsModal
        isOpen={showInstructions}
        onClose={() => setShowInstructions(false)}
      />

      {/* Hero Lore Codex */}
      <HeroLoreModal
        isOpen={showLore}
        onClose={() => setShowLore(false)}
        initialClass={initialLoreHero}
      />

      {/* Skills & Armory Upgrade Tree (ALWAYS PRESENT) */}
      <SkillsUpgradeModal
        isOpen={showSkills}
        onClose={() => setShowSkills(false)}
        heroes={heroes}
        activeHeroId={activeHero.id}
        onUpdateHero={(updated) => {
          setHeroes((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
        }}
        onAddLog={addLog}
      />

      {/* Quest Victory / Defeat Modal */}
      <QuestOutcomeModal
        isOpen={outcomeState.isOpen}
        isVictory={outcomeState.isVictory}
        isEscape={Boolean(outcomeState.isEscape)}
        quest={activeQuest}
        isDungeonCleared={isDungeonCleared}
        nextQuestTitle={outcomeState.isVictory ? nextClassicQuest?.title : undefined}
        onNextOrRetry={handleNextOrRetry}
        onOpenSkills={() => setShowSkills(true)}
        onDescendNextFloor={
          activeQuest.mode === 'procedural' && outcomeState.isVictory ? handleDescendNextFloor : undefined
        }
        onReturnToTitle={() => {
          setOutcomeState({ isOpen: false, isVictory: false });
          setGamePhase('title');
        }}
      />

      {/* Floating Party Overview Modal */}
      <PartyOverviewModal
        isOpen={showPartyModal}
        onClose={() => setShowPartyModal(false)}
        heroes={heroes}
        activeHeroIndex={activeHeroIndex}
        onToggleHeroAI={handleToggleHeroAI}
        onOpenSkills={() => setShowSkills(true)}
      />

      {/* Floating Quest Briefing & Objectives Modal */}
      <QuestBriefingModal
        isOpen={showQuestBriefing}
        onClose={() => setShowQuestBriefing(false)}
        quest={activeQuest}
        isBossDefeated={isBossDefeated}
        bossName={bossName}
        livingMonstersCount={livingMonstersCount}
        areAllObjectivesComplete={areAllObjectivesComplete}
      />

      {/* Floating Complete Game Log Modal */}
      <GameLogModal
        isOpen={showLogsModal}
        onClose={() => setShowLogsModal(false)}
        logs={logs}
      />
    </div>
  );
}
