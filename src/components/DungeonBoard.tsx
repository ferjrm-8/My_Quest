import React from 'react';
import { Door, Furniture, Hero, Monster, Quest, Trap } from '../types/heroquest';
import { HeroTokenView, MonsterTokenView } from './PixelTokens';
import {
  ChestSprite,
  WeaponsRackSprite,
  TableSprite,
  TombSprite,
  ThroneSprite,
  BookshelfSprite,
  PitTrapSprite,
  SpearTrapSprite,
  RockTrapSprite,
  ExitStaircaseSprite,
} from './FurnitureSprites';

// Clean 16-Bit Furniture Component strictly contained within tile boundaries
interface FurnitureViewProps {
  furniture: Furniture;
  isInteractive: boolean;
  onClick: () => void;
}

const FurnitureView: React.FC<FurnitureViewProps> = ({ furniture, isInteractive, onClick }) => {
  const { type, name, w, h, searched } = furniture;

  const isMultiTile = w > 1 || h > 1;

  return (
    <div
      onClick={(e) => {
        if (isInteractive) {
          e.stopPropagation();
          onClick();
        }
      }}
      style={{
        width: isMultiTile ? `calc(${w * 100}% + ${(w - 1) * 1}px)` : '100%',
        height: isMultiTile ? `calc(${h * 100}% + ${(h - 1) * 1}px)` : '100%',
      }}
      title={`${name} ${searched ? '(Vacío / Registrado)' : '(Sin abrir / Clic para rebuscar)'}`}
      className={`absolute ${isMultiTile ? 'top-0 left-0' : 'inset-0.5'} z-28 rounded-md transition-all select-none flex items-center justify-center p-0.5 border shadow-[0_4px_12px_rgba(0,0,0,0.85)] overflow-hidden ${
        searched
          ? 'opacity-60 bg-[#14100c]/90 border-stone-800 cursor-default'
          : isInteractive
          ? 'bg-amber-950/80 border-amber-400 cursor-pointer ring-2 ring-yellow-400 animate-pulse shadow-[0_0_16px_rgba(250,204,21,0.8)]'
          : 'bg-[#18130e]/90 border-amber-900/60 cursor-default'
      }`}
    >
      {type === 'chest' && <ChestSprite searched={searched} />}
      {type === 'weapons_rack' && <WeaponsRackSprite searched={searched} />}
      {type === 'table' && <TableSprite searched={searched} w={w} />}
      {type === 'tomb' && <TombSprite searched={searched} h={h} />}
      {type === 'throne' && <ThroneSprite searched={searched} />}
      {type === 'bookshelf' && <BookshelfSprite searched={searched} />}
    </div>
  );
};

// Pure Vector Trap Model (Contained within single cell)
interface TrapViewProps {
  trap: Trap;
}

const TrapView: React.FC<TrapViewProps> = ({ trap }) => {
  const { type, sprung } = trap;

  return (
    <div
      className={`absolute inset-0.5 rounded-md flex items-center justify-center z-26 transition p-0.5 shadow-xl border overflow-hidden ${
        sprung
          ? 'bg-[#180808] border-red-600/90 shadow-[inset_0_0_12px_rgba(239,68,68,0.8)]'
          : 'bg-[#1f1708] border-yellow-500/90 animate-pulse shadow-[0_0_12px_rgba(234,179,8,0.6)]'
      }`}
      title={`Trampa detectada: ${type === 'pit' ? 'Foso de Estacas' : type === 'spear' ? 'Trampa de Lanzas' : 'Derrumbe'} (${sprung ? 'DESENCADENADA' : 'ACTIVA'})`}
    >
      {type === 'pit' && <PitTrapSprite sprung={sprung} />}
      {type === 'spear' && <SpearTrapSprite sprung={sprung} />}
      {type === 'falling_rock' && <RockTrapSprite sprung={sprung} />}
    </div>
  );
};

// Isometric Dungeon Exit Staircase
interface ExitStaircaseViewProps {
  allObjectivesComplete: boolean;
}

const ExitStaircaseView: React.FC<ExitStaircaseViewProps> = ({ allObjectivesComplete }) => {
  return (
    <div
      className={`absolute inset-0.5 rounded-md flex items-center justify-center p-0.5 z-28 shadow-2xl border transition-all overflow-hidden select-none ${
        allObjectivesComplete
          ? 'bg-amber-950/80 border-yellow-300 ring-2 ring-yellow-400 animate-pulse shadow-[0_0_20px_rgba(250,204,21,0.9)]'
          : 'bg-stone-950/90 border-stone-700/80'
      }`}
      title={
        allObjectivesComplete
          ? 'Escalera de Salida (¡ABIERTA! Pulsa ESCAPAR en el panel)'
          : 'Escalera de Salida (objetivo pendiente: puedes huir sin recompensa)'
      }
    >
      <ExitStaircaseSprite isOpen={allObjectivesComplete} />
    </div>
  );
};

interface DungeonBoardProps {
  quest: Quest;
  heroes: Hero[];
  activeHero: Hero;
  monsters: Monster[];
  validMoves: { x: number; y: number }[];
  targetableMonsters: string[]; // Monster IDs
  adjacentDoors: Door[];
  adjacentFurniture: Furniture[];
  onTileClick: (x: number, y: number) => void;
  onMonsterClick: (monster: Monster) => void;
  onDoorClick: (door: Door) => void;
  onFurnitureClick: (furniture: Furniture) => void;
  isMoving: boolean;
  allObjectivesComplete?: boolean;
  objectiveLabel?: string;
  activeActorTile?: { x: number; y: number } | null;
}

export const DungeonBoard: React.FC<DungeonBoardProps> = ({
  quest,
  heroes,
  activeHero,
  monsters,
  validMoves,
  targetableMonsters,
  adjacentDoors,
  adjacentFurniture,
  onTileClick,
  onMonsterClick,
  onDoorClick,
  onFurnitureClick,
  isMoving,
  allObjectivesComplete = false,
  objectiveLabel,
  activeActorTile = null,
}) => {
  const { mapWidth, mapHeight, rooms, doors, traps, furniture, exitPosition } = quest;

  // Responsive tile size: fit the whole board when it stays legible, else a
  // comfortable tile with pan/scroll (portrait phones) plus manual zoom.
  const boardRef = React.useRef<HTMLDivElement>(null);
  const [tileSize, setTileSize] = React.useState(36);
  const [fitMode, setFitMode] = React.useState(false);

  const computeFitTile = React.useCallback(() => {
    const scroller = boardRef.current?.parentElement;
    if (!scroller) return 36;
    const availW = scroller.clientWidth - 28;
    const availH = scroller.clientHeight - 118; // board header + legend
    return Math.max(14, Math.min(44, Math.floor(Math.min(availW / mapWidth, availH / mapHeight))));
  }, [mapWidth, mapHeight]);

  React.useEffect(() => {
    const fit = computeFitTile();
    if (fit >= 28) {
      setFitMode(true);
      setTileSize(fit);
    } else {
      setFitMode(false);
      setTileSize(window.innerWidth < 640 ? 30 : 34);
    }
    // Only on mount / map change: manual zoom must not be overridden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapWidth, mapHeight]);

  React.useEffect(() => {
    if (!fitMode) return;
    const onResize = () => setTileSize(computeFitTile());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [fitMode, computeFitTile]);

  const zoomBy = (delta: number) => {
    setFitMode(false);
    setTileSize((t) => Math.max(18, Math.min(56, t + delta)));
  };
  const zoomFit = () => {
    setFitMode(true);
    setTileSize(computeFitTile());
  };

  // Auto-center map on active actor inside the board scroller only
  // (scrollIntoView would also drag the page/HUD on mobile).
  React.useEffect(() => {
    if (!activeActorTile) return;
    const tileElem = document.getElementById(`hq-tile-${activeActorTile.x}-${activeActorTile.y}`);
    const scroller = boardRef.current?.parentElement;
    if (!tileElem || !scroller) return;
    const t = tileElem.getBoundingClientRect();
    const c = scroller.getBoundingClientRect();
    scroller.scrollTo({
      left: scroller.scrollLeft + (t.left + t.width / 2) - (c.left + c.width / 2),
      top: scroller.scrollTop + (t.top + t.height / 2) - (c.top + c.height / 2),
      behavior: 'smooth',
    });
  }, [activeActorTile?.x, activeActorTile?.y]);

  // Helper to determine which room a coordinate belongs to
  const getRoomAt = (x: number, y: number) => {
    return rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  };

  // Check if tile is visible (fog of war)
  const isTileVisible = (x: number, y: number) => {
    const room = getRoomAt(x, y);
    if (!room) {
      // Corridors visible if within 5.5 tiles of any living hero
      return heroes.some((h) => !h.isDead && Math.hypot(h.x - x, h.y - y) <= 5.5);
    }
    return room.revealed;
  };

  const isMoveValid = (x: number, y: number) => {
    return validMoves.some((m) => m.x === x && m.y === y);
  };

  const isSamePoint = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    return a.x === b.x && a.y === b.y;
  };

  // Helper: Find a door that connects a room tile (fromX, fromY) across a specific wall edge to (toX, toY)
  const findDoorOnEdge = (fromX: number, fromY: number, toX: number, toY: number): Door | undefined => {
    return doors.find((d) => {
      if (d.isSecret && !d.revealed) return false;
      if (d.tileA && d.tileB) {
        const match1 = isSamePoint(d.tileA, { x: fromX, y: fromY }) && isSamePoint(d.tileB, { x: toX, y: toY });
        const match2 = isSamePoint(d.tileB, { x: fromX, y: fromY }) && isSamePoint(d.tileA, { x: toX, y: toY });
        if (match1 || match2) return true;
      }
      if ((d.x === fromX && d.y === fromY) || (d.x === toX && d.y === toY)) {
        return true;
      }
      return false;
    });
  };

  // Build grid
  const gridCells = [];
  for (let y = 0; y < mapHeight; y++) {
    for (let x = 0; x < mapWidth; x++) {
      const room = getRoomAt(x, y);
      const visible = isTileVisible(x, y);
      const isMoveTarget = isMoveValid(x, y);
      const isExit = exitPosition.x === x && exitPosition.y === y;

      const heroAtTile = heroes.find((h) => !h.isDead && h.x === x && h.y === y);
      const monsterAtTile = monsters.find((m) => !m.isDead && m.revealed && m.x === x && m.y === y);
      const furnAtTile = furniture.find((f) => x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h);
      const trapAtTile = traps.find((t) => t.x === x && t.y === y && (t.detected || t.sprung));

      const isTargetableMonster = monsterAtTile && targetableMonsters.includes(monsterAtTile.id);
      const isInteractiveFurniture = furnAtTile && !furnAtTile.searched && adjacentFurniture.some((f) => f.id === furnAtTile.id);

      // In HeroQuest, walls exist on room perimeters or where corridors touch rooms/map edges
      const isRoomNorthEdge = Boolean((room && y === room.y) || (!room && (y === 0 || getRoomAt(x, y - 1) !== undefined)));
      const isRoomSouthEdge = Boolean((room && y === room.y + room.h - 1) || (!room && (y === mapHeight - 1 || getRoomAt(x, y + 1) !== undefined)));
      const isRoomWestEdge = Boolean((room && x === room.x) || (!room && (x === 0 || getRoomAt(x - 1, y) !== undefined)));
      const isRoomEastEdge = Boolean((room && x === room.x + room.w - 1) || (!room && (x === mapWidth - 1 || getRoomAt(x + 1, y) !== undefined)));

      // Doors located on these perimeter edges
      const northDoor = isRoomNorthEdge ? findDoorOnEdge(x, y, x, y - 1) : undefined;
      const southDoor = isRoomSouthEdge ? findDoorOnEdge(x, y, x, y + 1) : undefined;
      const westDoor = isRoomWestEdge ? findDoorOnEdge(x, y, x - 1, y) : undefined;
      const eastDoor = isRoomEastEdge ? findDoorOnEdge(x, y, x + 1, y) : undefined;

      // Check if any closed door touches this tile and is interactive
      const touchingInteractiveDoor = [northDoor, southDoor, westDoor, eastDoor].find(
        (d) => d && !d.isOpen && adjacentDoors.some((ad) => ad.id === d.id)
      );

      const isActiveActor = Boolean(activeActorTile && activeActorTile.x === x && activeActorTile.y === y);

      const roomIdx = room ? rooms.indexOf(room) : -1;
      const roomPalette = [
        ['#2e2620', '#261f19'],
        ['#2a2e26', '#22261f'],
        ['#2e2430', '#251d27'],
        ['#33261a', '#2a1f15'],
        ['#26303a', '#1f2831'],
        ['#30261e', '#28201a'],
      ][((roomIdx % 6) + 6) % 6];
      const checker = (x + y) % 2 === 0;
      const rescueAtTile =
        quest.rescueTarget &&
        !quest.rescueTarget.isDead &&
        !quest.rescueTarget.escaped &&
        quest.rescueTarget.x === x &&
        quest.rescueTarget.y === y;

      gridCells.push(
        <div
          key={`${x}-${y}`}
          id={`hq-tile-${x}-${y}`}
          onClick={() => {
            if (isMoveTarget) {
              onTileClick(x, y);
            } else if (isInteractiveFurniture && furnAtTile) {
              onFurnitureClick(furnAtTile);
            } else if (monsterAtTile && visible) {
              onMonsterClick(monsterAtTile);
            }
          }}
          className={`relative shrink-0 transition-all select-none flex items-center justify-center ${
            !visible
              ? 'bg-[#060504] cursor-default'
              : room
              ? 'bg-[#1c1814] hover:bg-[#25201a]'
              : 'bg-[#100e0c] hover:bg-[#161411]'
          } ${
            isActiveActor
              ? 'ring-4 ring-amber-400 bg-amber-950/40 shadow-[0_0_24px_rgba(245,158,11,0.95)] z-25 animate-pulse'
              : isMoveTarget
              ? 'ring-2 ring-emerald-400 bg-emerald-950/70 cursor-pointer shadow-[inset_0_0_12px_rgba(52,211,153,0.35)] z-20 animate-pulse'
              : ''
          } ${
            isTargetableMonster
              ? 'ring-4 ring-red-500 bg-red-950/60 cursor-pointer shadow-[0_0_16px_rgba(239,68,68,0.8)] z-20 animate-pulse'
              : monsterAtTile && visible
              ? 'cursor-pointer hover:ring-2 hover:ring-red-400'
              : ''
          } ${
            isInteractiveFurniture ? 'ring-2 ring-yellow-400 cursor-pointer z-20' : ''
          }`}
          style={{
            width: tileSize,
            height: tileSize,
            backgroundColor: visible ? (room ? roomPalette[checker ? 0 : 1] : checker ? '#1a1712' : '#14110d') : undefined,
            backgroundImage: visible
              ? room
                ? 'radial-gradient(circle at 50% 42%, rgba(255,190,100,0.10) 0%, rgba(0,0,0,0.28) 100%)'
                : 'radial-gradient(circle at 50% 50%, rgba(148,163,184,0.05) 0%, rgba(0,0,0,0.35) 100%)'
              : undefined,
          }}
          title={
            !visible
              ? 'Zona oculta en las sombras'
              : monsterAtTile
              ? `${monsterAtTile.name} (${monsterAtTile.bodyPoints}/${monsterAtTile.maxBodyPoints} PV)${
                  monsterAtTile.isBoss ? ' ★ JEFE SUPREMO ★' : ''
                }`
              : heroAtTile
              ? `${heroAtTile.name} (${heroAtTile.bodyPoints}/${heroAtTile.maxBodyPoints} PV)`
              : isExit
              ? allObjectivesComplete
                ? 'Escalera de Salida (¡ABIERTA! Pulsa ESCAPAR en el panel)'
                : 'Escalera de Salida (objetivo pendiente: puedes huir sin recompensa)'
              : furnAtTile
              ? `${furnAtTile.name} ${furnAtTile.searched ? '(Registrado)' : ''}`
              : `Casilla (${x}, ${y})`
          }
        >
          {/* Detailed Stone Floor Grid Texture */}
          {visible && (
            <div className="absolute inset-0 pointer-events-none opacity-30">
              <div className="absolute inset-0 border border-stone-800/40" />
              <div className="absolute top-0 left-0 w-full h-[1px] bg-stone-700/30" />
              <div className="absolute top-0 left-0 w-[1px] h-full bg-stone-700/30" />
            </div>
          )}

          {/* Abyssal Fog of War Shroud */}
          {!visible && (
            <div className="absolute inset-0 bg-[#060504] flex items-center justify-center opacity-98">
              <span className="text-[10px] text-stone-900 font-pixel">·</span>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════════════════
              CONSISTENT ARCHITECTURAL ROOM WALLS & INTEGRATED DOORS
              Walls exist strictly along room perimeters.
              Doors sit directly on the wall dividing room and corridor.
              ══════════════════════════════════════════════════════════════════════════════ */}
          {visible && (
            <>
              {/* ── NORTH WALL / DOOR ── */}
              {isRoomNorthEdge && (
                northDoor ? (
                  /* Door on North Wall */
                  <div
                    onClick={(e) => {
                      if (!northDoor.isOpen && adjacentDoors.some((ad) => ad.id === northDoor.id)) {
                        e.stopPropagation();
                        onDoorClick(northDoor);
                      }
                    }}
                    className={`absolute top-[-4px] left-0 right-0 h-[8px] z-30 flex items-center justify-center transition-all ${
                      northDoor.isOpen
                        ? 'pointer-events-none'
                        : adjacentDoors.some((ad) => ad.id === northDoor.id)
                        ? 'cursor-pointer ring-2 ring-yellow-400 animate-pulse'
                        : 'pointer-events-none'
                    }`}
                    title={northDoor.isOpen ? 'Puerta abierta' : 'Puerta de roble cerrada'}
                  >
                    {northDoor.isOpen ? (
                      /* Open Portal Threshold: Door swung perpendicular into room */
                      <div className="relative w-full h-full flex items-center justify-between px-1">
                        <div className="w-1.5 h-3 bg-[#78350f] border border-[#a16207] shadow" />
                        <div className="w-full h-1 bg-amber-500/40 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                      </div>
                    ) : (
                      /* Closed Sturdy Oak Door Beam on Wall */
                      <div className="w-full h-full bg-gradient-to-r from-[#78350f] via-[#92400e] to-[#78350f] border-y border-[#ca8a04] shadow-[0_2px_4px_rgba(0,0,0,0.9)] rounded-xs flex items-center justify-center">
                        <div className="w-2 h-1 bg-amber-400 rounded-full shadow-[0_0_4px_#fde047]" />
                      </div>
                    )}
                  </div>
                ) : (
                  /* Solid North Stone Wall */
                  <div className="absolute top-0 left-0 right-0 h-[5px] bg-[#3a342c] border-t border-[#665c4e] border-b border-[#1c1915] shadow-[0_2px_4px_rgba(0,0,0,0.9)] z-25 pointer-events-none" />
                )
              )}

              {/* ── SOUTH WALL / DOOR ── */}
              {isRoomSouthEdge && (
                southDoor ? (
                  /* Door on South Wall */
                  <div
                    onClick={(e) => {
                      if (!southDoor.isOpen && adjacentDoors.some((ad) => ad.id === southDoor.id)) {
                        e.stopPropagation();
                        onDoorClick(southDoor);
                      }
                    }}
                    className={`absolute bottom-[-4px] left-0 right-0 h-[8px] z-30 flex items-center justify-center transition-all ${
                      southDoor.isOpen
                        ? 'pointer-events-none'
                        : adjacentDoors.some((ad) => ad.id === southDoor.id)
                        ? 'cursor-pointer ring-2 ring-yellow-400 animate-pulse'
                        : 'pointer-events-none'
                    }`}
                    title={southDoor.isOpen ? 'Puerta abierta' : 'Puerta de roble cerrada'}
                  >
                    {southDoor.isOpen ? (
                      <div className="relative w-full h-full flex items-center justify-between px-1">
                        <div className="w-1.5 h-3 bg-[#78350f] border border-[#a16207] shadow" />
                        <div className="w-full h-1 bg-amber-500/40 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                      </div>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-r from-[#78350f] via-[#92400e] to-[#78350f] border-y border-[#ca8a04] shadow-[0_2px_4px_rgba(0,0,0,0.9)] rounded-xs flex items-center justify-center">
                        <div className="w-2 h-1 bg-amber-400 rounded-full shadow-[0_0_4px_#fde047]" />
                      </div>
                    )}
                  </div>
                ) : (
                  /* Solid South Stone Wall */
                  <div className="absolute bottom-0 left-0 right-0 h-[5px] bg-[#3a342c] border-b border-[#1c1915] border-t border-[#665c4e] shadow-[0_-2px_4px_rgba(0,0,0,0.9)] z-25 pointer-events-none" />
                )
              )}

              {/* ── WEST WALL / DOOR ── */}
              {isRoomWestEdge && (
                westDoor ? (
                  /* Door on West Wall */
                  <div
                    onClick={(e) => {
                      if (!westDoor.isOpen && adjacentDoors.some((ad) => ad.id === westDoor.id)) {
                        e.stopPropagation();
                        onDoorClick(westDoor);
                      }
                    }}
                    className={`absolute left-[-4px] top-0 bottom-0 w-[8px] z-30 flex items-center justify-center transition-all ${
                      westDoor.isOpen
                        ? 'pointer-events-none'
                        : adjacentDoors.some((ad) => ad.id === westDoor.id)
                        ? 'cursor-pointer ring-2 ring-yellow-400 animate-pulse'
                        : 'pointer-events-none'
                    }`}
                    title={westDoor.isOpen ? 'Puerta abierta' : 'Puerta de roble cerrada'}
                  >
                    {westDoor.isOpen ? (
                      <div className="relative w-full h-full flex flex-col items-center justify-between py-1">
                        <div className="h-1.5 w-3 bg-[#78350f] border border-[#a16207] shadow" />
                        <div className="w-1 h-full bg-amber-500/40 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                      </div>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-b from-[#78350f] via-[#92400e] to-[#78350f] border-x border-[#ca8a04] shadow-[0_2px_4px_rgba(0,0,0,0.9)] rounded-xs flex items-center justify-center">
                        <div className="h-2 w-1 bg-amber-400 rounded-full shadow-[0_0_4px_#fde047]" />
                      </div>
                    )}
                  </div>
                ) : (
                  /* Solid West Stone Wall */
                  <div className="absolute top-0 bottom-0 left-0 w-[5px] bg-[#3a342c] border-l border-[#665c4e] border-r border-[#1c1915] shadow-[2px_0_4px_rgba(0,0,0,0.9)] z-25 pointer-events-none" />
                )
              )}

              {/* ── EAST WALL / DOOR ── */}
              {isRoomEastEdge && (
                eastDoor ? (
                  /* Door on East Wall */
                  <div
                    onClick={(e) => {
                      if (!eastDoor.isOpen && adjacentDoors.some((ad) => ad.id === eastDoor.id)) {
                        e.stopPropagation();
                        onDoorClick(eastDoor);
                      }
                    }}
                    className={`absolute right-[-4px] top-0 bottom-0 w-[8px] z-30 flex items-center justify-center transition-all ${
                      eastDoor.isOpen
                        ? 'pointer-events-none'
                        : adjacentDoors.some((ad) => ad.id === eastDoor.id)
                        ? 'cursor-pointer ring-2 ring-yellow-400 animate-pulse'
                        : 'pointer-events-none'
                    }`}
                    title={eastDoor.isOpen ? 'Puerta abierta' : 'Puerta de roble cerrada'}
                  >
                    {eastDoor.isOpen ? (
                      <div className="relative w-full h-full flex flex-col items-center justify-between py-1">
                        <div className="h-1.5 w-3 bg-[#78350f] border border-[#a16207] shadow" />
                        <div className="w-1 h-full bg-amber-500/40 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                      </div>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-b from-[#78350f] via-[#92400e] to-[#78350f] border-x border-[#ca8a04] shadow-[0_2px_4px_rgba(0,0,0,0.9)] rounded-xs flex items-center justify-center">
                        <div className="h-2 w-1 bg-amber-400 rounded-full shadow-[0_0_4px_#fde047]" />
                      </div>
                    )}
                  </div>
                ) : (
                  /* Solid East Stone Wall */
                  <div className="absolute top-0 bottom-0 right-0 w-[5px] bg-[#3a342c] border-r border-[#1c1915] border-l border-[#665c4e] shadow-[-2px_0_4px_rgba(0,0,0,0.9)] z-25 pointer-events-none" />
                )
              )}

              {/* Solid Room Corner Masonry Blocks */}
              {isRoomNorthEdge && isRoomWestEdge && !northDoor && !westDoor && (
                <div className="absolute top-0 left-0 w-[6px] h-[6px] bg-[#4a4237] border-t border-l border-[#807462] z-26 pointer-events-none shadow" />
              )}
              {isRoomNorthEdge && isRoomEastEdge && !northDoor && !eastDoor && (
                <div className="absolute top-0 right-0 w-[6px] h-[6px] bg-[#4a4237] border-t border-r border-[#807462] z-26 pointer-events-none shadow" />
              )}
              {isRoomSouthEdge && isRoomWestEdge && !southDoor && !westDoor && (
                <div className="absolute bottom-0 left-0 w-[6px] h-[6px] bg-[#29241f] border-b border-l border-[#52493d] z-26 pointer-events-none shadow" />
              )}
              {isRoomSouthEdge && isRoomEastEdge && !southDoor && !eastDoor && (
                <div className="absolute bottom-0 right-0 w-[6px] h-[6px] bg-[#29241f] border-b border-r border-[#52493d] z-26 pointer-events-none shadow" />
              )}
            </>
          )}

          {/* DUNGEON STAIRCASE (Entrance / Exit) */}
          {visible && isExit && (
            <ExitStaircaseView allObjectivesComplete={allObjectivesComplete} />
          )}

          {/* DETECTED / SPRUNG TRAPS */}
          {visible && trapAtTile && <TrapView trap={trapAtTile} />}

          {/* 3D SKEUOMORPHIC INTEGRATED FURNITURE (Chests, Sarcophagi, Tables, Thrones, Weapon Racks) */}
          {visible && furnAtTile && x === furnAtTile.x && y === furnAtTile.y && (
            <FurnitureView
              furniture={furnAtTile}
              isInteractive={
                adjacentFurniture.some((f) => f.id === furnAtTile.id) && !furnAtTile.searched
              }
              onClick={() => onFurnitureClick(furnAtTile)}
            />
          )}

          {/* MONSTER FIGURE TOKEN */}
          {visible && monsterAtTile && (
            <div
              className={`relative z-30 flex flex-col items-center justify-center transition-all ${
                monsterAtTile.isBoss
                  ? 'ring-4 ring-red-500 shadow-[0_0_20px_rgba(239,68,68,0.95)] scale-110 animate-pulse'
                  : isTargetableMonster
                  ? 'ring-3 ring-red-400 scale-105'
                  : ''
              }`}
            >
              <MonsterTokenView
                type={monsterAtTile.type}
                isBoss={Boolean(monsterAtTile.isBoss)}
                size={Math.max(16, tileSize - 6)}
              />
              {(monsterAtTile.stunnedTurns || 0) > 0 && (
                <span className="absolute -top-2 -right-2 text-sm z-40" title="Aturdido/dormido: pierde su turno">💤</span>
              )}
              {monsterAtTile.maxBodyPoints > 1 && (
                <div className="h-1 bg-black/80 border border-red-950 rounded overflow-hidden -mt-0.5" style={{ width: Math.max(16, tileSize - 8) }}>
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${Math.max(0, (monsterAtTile.bodyPoints / monsterAtTile.maxBodyPoints) * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* SIR RAGNAR */}
          {visible && rescueAtTile && quest.rescueTarget && (
            <div
              className="relative z-30 flex flex-col items-center justify-center"
              title={`Sir Ragnar (${quest.rescueTarget.bodyPoints}/${quest.rescueTarget.maxBodyPoints} PV)${quest.rescueTarget.freed ? ' — liberado' : ' — encadenado'}`}
            >
              <div
                style={{ width: Math.max(18, tileSize - 6), height: Math.max(18, tileSize - 6) }}
                className={`rounded-full border-2 flex items-center justify-center text-base shadow-[0_4px_10px_rgba(0,0,0,0.8)] ${quest.rescueTarget.freed ? 'bg-sky-950 border-sky-300 animate-pulse' : 'bg-stone-800 border-stone-500'}`}
              >
                🛡️
              </div>
              <span className="text-[8px] font-pixel text-sky-200 bg-black/70 px-1 rounded -mt-1">
                {quest.rescueTarget.freed ? 'RAGNAR' : '⛓️ RAGNAR'}
              </span>
            </div>
          )}

          {/* HERO FIGURE TOKEN */}
          {visible && heroAtTile && (
            <div
              className={`relative z-30 flex flex-col items-center justify-center transition-all ${
                heroAtTile.id === activeHero.id
                  ? 'ring-4 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.9)] scale-110 z-35'
                  : ''
              }`}
            >
              <HeroTokenView
                heroClass={heroAtTile.heroClass}
                isActive={heroAtTile.id === activeHero.id}
                size={Math.max(16, tileSize - 6)}
              />
            </div>
          )}

          {/* MOVEMENT DESTINATION RUNE */}
          {isMoveTarget && !heroAtTile && !monsterAtTile && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-22">
              <div className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] animate-ping" />
            </div>
          )}
        </div>
      );
    }
  }

  return (
    <div ref={boardRef} className="relative inline-block p-2 sm:p-4 hq-panel rounded-2xl">
      {/* Board Header with Dimensions & Ambiance */}
      <div className="sticky top-0 left-0 z-40 w-max max-w-[calc(100vw-2rem)] flex flex-wrap items-center gap-x-3 gap-y-1 mb-2 px-2 py-1 text-[10px] font-pixel text-stone-500 border border-stone-800/80 rounded-lg bg-[#211407]/95 backdrop-blur-sm">
        <div className="flex items-center gap-2 text-amber-500 font-bold min-w-0">
          <span className="font-cinzel text-amber-300 tracking-widest truncate">⚔️ {quest.title.toUpperCase()}</span>
          <span className="text-stone-400 font-normal hidden sm:inline">{mapWidth}x{mapHeight}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Zoom del tablero">
          <button onClick={() => zoomBy(-4)} className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-700 rounded cursor-pointer font-bold" title="Alejar">−</button>
          <button onClick={zoomFit} className={`px-2.5 py-1 border rounded cursor-pointer font-bold ${fitMode ? 'bg-amber-900 text-amber-200 border-amber-500' : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border-stone-700'}`} title="Ver todo el tablero">AJUSTAR</button>
          <button onClick={() => zoomBy(4)} className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-700 rounded cursor-pointer font-bold" title="Acercar">+</button>
        </div>
      </div>

      {/* Grid container with uniform outer dungeon masonry border */}
      <div
        className="grid gap-[1px] bg-[#0c0a09] p-1.5 rounded-lg border-4 border-[#4a3826] shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] overflow-hidden"
        style={{
          gridTemplateColumns: `repeat(${mapWidth}, ${tileSize}px)`,
          width: 'max-content',
        }}
      >
        {gridCells}
      </div>

      {/* Board Footnote / Legend */}
      <div className="mt-2.5 pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-3 text-[10px] font-pixel text-stone-400">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded bg-emerald-500 ring-1 ring-emerald-300" />
            <span>Destino alcanzable (clic y camina)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded bg-red-600 ring-1 ring-red-300" />
            <span>Monstruo atacable</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-1.5 bg-[#854d0e] border border-[#ca8a04] rounded-xs" />
            <span>Puerta en muro</span>
          </div>
        </div>

        <div className="text-stone-500 font-medieval italic hidden sm:block">
          Clic en destino, flechas o WASD
        </div>
      </div>
    </div>
  );
};
