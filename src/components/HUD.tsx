import React, { useState } from 'react';
import {
  Footprints,
  Swords,
  Sparkles,
  Coins,
  AlertTriangle,
  Award,
  BookOpen,
  Scroll,
  Volume2,
  VolumeX,
  Music,
  Heart,
  Brain,
  Shield,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  DoorOpen,
  Package,
  Users,
  ScrollText,
} from 'lucide-react';
import { Hero, Quest, GameLog, Door, Furniture } from '../types/heroquest';
import { HeroPortrait } from './PixelIcons';
import { audio } from '../utils/audio';

interface HUDProps {
  quest: Quest;
  heroes: Hero[];
  activeHeroIndex: number;
  isMorcarTurn: boolean;
  roundNumber: number;
  movementRemaining: number;
  hasRolledMovement: boolean;
  hasActed: boolean;
  canAttack: boolean;
  canCastSpell: boolean;
  canSearchTreasure: boolean;
  canSearchTraps: boolean;
  canDisarmTrap: boolean;
  adjacentDoors: Door[];
  adjacentFurniture: Furniture[];
  logs: GameLog[];
  isBossDefeated: boolean;
  bossName: string;
  livingMonstersCount: number;
  isDungeonCleared: boolean;
  areAllObjectivesComplete: boolean;
  unlockedActiveSkill?: { name: string; icon: string; description: string; effect: string; usedThisQuest?: boolean } | null;
  objectiveLabel?: string;
  canEscape?: boolean;
  onEscape?: () => void;
  onUseActiveSkill?: () => void;
  onRollMovement: () => void;
  onInitiateAttack: () => void;
  onOpenSpellCast: () => void;
  onSearchTreasure: () => void;
  onSearchTraps: () => void;
  onDisarmTrap: () => void;
  onOpenAdjacentDoor?: () => void;
  onSearchAdjacentFurniture?: () => void;
  onDirectionalMove?: (dir: 'up' | 'down' | 'left' | 'right') => void;
  onEndTurn: () => void;
  onMorcarStep: () => void;
  onOpenSkills: () => void;
  onOpenInstructions: () => void;
  onOpenLore: () => void;
  onReturnToTitle: () => void;
  onGenerateRandomDungeon?: () => void;
  onToggleHeroAI?: (heroId: string) => void;
  onOpenPartyOverview?: () => void;
  onOpenQuestBriefing?: () => void;
  onOpenGameLogs?: () => void;
  isCombatActive?: boolean;
}

export const HUD: React.FC<HUDProps> = ({
  heroes,
  activeHeroIndex,
  isMorcarTurn,
  roundNumber,
  movementRemaining,
  hasRolledMovement,
  hasActed,
  canAttack,
  canCastSpell,
  canSearchTreasure,
  canSearchTraps,
  canDisarmTrap,
  adjacentDoors,
  adjacentFurniture,
  logs,
  livingMonstersCount,
  areAllObjectivesComplete,
  unlockedActiveSkill,
  onUseActiveSkill,
  objectiveLabel,
  canEscape = false,
  onEscape,
  onRollMovement,
  onInitiateAttack,
  onOpenSpellCast,
  onSearchTreasure,
  onSearchTraps,
  onDisarmTrap,
  onOpenAdjacentDoor,
  onSearchAdjacentFurniture,
  onDirectionalMove,
  onEndTurn,
  onMorcarStep,
  onOpenSkills,
  onOpenInstructions,
  onReturnToTitle,
  onToggleHeroAI,
  onOpenPartyOverview,
  onOpenQuestBriefing,
  onOpenGameLogs,
  isCombatActive = false,
}) => {
  const [bgmActive, setBgmActive] = useState(audio.getBgmState());
  const [soundMuted, setSoundMuted] = useState(audio.isMuted());

  const activeHero = heroes[activeHeroIndex] || heroes[0];
  const recentLogs = logs.slice(-4);
  const lastLog = logs[logs.length - 1];

  const handleToggleSound = () => {
    const isEnabled = audio.toggleMute();
    setSoundMuted(!isEnabled);
    if (!isEnabled) setBgmActive(false);
  };

  const handleToggleBgm = () => {
    const state = audio.toggleBGM();
    setBgmActive(state);
  };

  const drawerBtn =
    'h-11 px-1 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 border border-stone-800 rounded-lg flex items-center justify-center gap-1 transition cursor-pointer font-bold font-pixel text-[9px]';
  // Big touch targets: icon over short label.
  const actionBtn =
    'min-h-[52px] px-1 py-1.5 rounded-lg font-pixel text-[9px] flex flex-col items-center justify-center gap-1 border transition font-bold leading-none';
  const actionOff = 'bg-stone-950 text-stone-600 border-stone-800 cursor-not-allowed';
  const actionIdle = 'bg-stone-950 hover:bg-stone-800 text-stone-300 border-stone-700 cursor-pointer';

  const buffs: string[] = [];
  if (activeHero.attackBonusNextAttack) buffs.push(`🦁 +${activeHero.attackBonusNextAttack} ATQ`);
  if (activeHero.defenseBonusUntilWounded) buffs.push(`🪨 +${activeHero.defenseBonusUntilWounded} DEF`);
  if (activeHero.veilOfMist) buffs.push('🌫️ VELO');
  if (activeHero.passThroughRock) buffs.push('🪨 MUROS');
  if ((activeHero.moveMultiplierNextRoll || 1) > 1) buffs.push('💨 VIENTO');

  return (
    <aside className="hq-hud hq-panel border-t-2 landscape:border-t-0 landscape:border-l-2 z-20">
      {/* Header: menu · round · objective (one line) · audio / modal shortcuts */}
      <div className="hq-hud-top px-2.5 py-2 bg-stone-950 border-b border-stone-800/80 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onReturnToTitle}
            className="w-11 h-11 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 font-pixel text-sm rounded-lg border border-stone-800 transition cursor-pointer shrink-0"
            title="Volver al menú"
            aria-label="Volver al menú"
          >
            ←
          </button>
          <span className="font-pixel text-[10px] text-amber-400 font-bold shrink-0" title="Ronda">
            R{roundNumber}
          </span>
          <span
            className="flex-1 min-w-0 flex items-center gap-1 text-[11px] font-medieval text-amber-200 truncate"
            title={objectiveLabel}
          >
            <Scroll className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{objectiveLabel || 'Explora la mazmorra'}</span>
          </span>
          <span className="text-[10px] font-pixel text-stone-400 shrink-0" title="Monstruos vivos">
            👹{livingMonstersCount}
          </span>
          <span
            className={`text-[9px] font-pixel px-1.5 py-1 rounded border font-bold shrink-0 ${
              areAllObjectivesComplete
                ? 'bg-yellow-500 text-stone-950 border-yellow-300 animate-pulse'
                : 'bg-stone-900 text-stone-400 border-stone-800'
            }`}
            title={areAllObjectivesComplete ? 'Objetivos completos: escapa por la escalera' : 'Puedes huir por la escalera, sin recompensa'}
          >
            {areAllObjectivesComplete ? '✨🪜' : '🪜'}
          </span>
          <button
            onClick={handleToggleSound}
            className={`w-11 h-11 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
              soundMuted ? 'bg-red-950 border-red-700 text-red-400' : 'bg-stone-900 border-stone-800 text-stone-300 hover:text-amber-400'
            }`}
            title={soundMuted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={handleToggleBgm}
            className={`w-11 h-11 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${
              bgmActive ? 'bg-amber-950 border-amber-600 text-amber-300 animate-pulse' : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-amber-400'
            }`}
            title="Música"
          >
            <Music className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button onClick={onOpenPartyOverview} className={drawerBtn} title="Grupo">
            <Users className="w-3.5 h-3.5 text-cyan-400" /> GRUPO
          </button>
          <button onClick={onOpenQuestBriefing} className={drawerBtn} title="Misión y objetivos">
            <Scroll className="w-3.5 h-3.5 text-amber-400" /> MISIÓN
          </button>
          <button onClick={onOpenSkills} className={`${drawerBtn} hover:text-yellow-300`} title="Mejoras y armería">
            <Award className="w-3.5 h-3.5 text-yellow-400" /> MEJORAS
          </button>
          <button onClick={onOpenInstructions} className={drawerBtn} title="Reglas">
            <BookOpen className="w-3.5 h-3.5 text-stone-400" /> REGLAS
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="hq-hud-body px-2.5 py-2 space-y-2 flex-1 min-h-0 overflow-y-auto">
        {isMorcarTurn ? (
          <div className="bg-purple-950/80 border-2 border-purple-600 px-3 py-2.5 rounded-xl flex items-center gap-3">
            <span className="text-3xl shrink-0">💀</span>
            <div className="flex-1 min-w-0">
              <h3 className="font-pixel text-xs text-purple-200 font-bold truncate">TURNO DE MORCAR</h3>
              <p className="text-[11px] text-purple-300/80 font-medieval truncate">Los monstruos se mueven y atacan.</p>
            </div>
            <button
              onClick={onMorcarStep}
              disabled={isCombatActive}
              className={`h-11 px-3 shrink-0 bg-gradient-to-r from-purple-800 to-purple-600 hover:from-purple-700 hover:to-purple-500 text-white font-pixel text-[10px] rounded-lg border-2 border-purple-400 font-bold flex items-center gap-1 ${
                isCombatActive ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              {isCombatActive ? 'COMBATE…' : 'JUGAR'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            {/* Active hero: one compact card */}
            <div className="hq-hero-card bg-stone-950 px-2.5 py-2 rounded-xl border-2 border-amber-500/80 shadow-lg">
              <div className="flex items-center gap-2.5">
                <HeroPortrait heroClass={activeHero.heroClass} size={42} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-pixel text-[11px] text-stone-100 font-bold truncate">{activeHero.name}</span>
                    {onToggleHeroAI && (
                      <button
                        onClick={() => onToggleHeroAI(activeHero.id)}
                        className={`h-8 px-1.5 shrink-0 text-[8px] font-pixel rounded border transition cursor-pointer font-bold ${
                          activeHero.isAI
                            ? 'bg-purple-950 border-purple-500 text-purple-300 hover:bg-purple-900'
                            : 'bg-emerald-950 border-emerald-500 text-emerald-300 hover:bg-emerald-900'
                        }`}
                        title={activeHero.isAI ? 'Lo lleva la IA. Toca para jugarlo tú' : 'Lo juegas tú. Toca para pasarlo a la IA'}
                      >
                        {activeHero.isAI ? '🤖 IA' : '👤 TÚ'}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Heart className="w-3.5 h-3.5 text-red-400 shrink-0" />
                    <div className="flex-1 bg-stone-900 h-2.5 rounded-full overflow-hidden border border-red-950">
                      <div
                        className="bg-red-500 h-full rounded-full transition-all"
                        style={{ width: `${Math.max(0, (activeHero.bodyPoints / activeHero.maxBodyPoints) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-pixel text-red-300 font-bold shrink-0">
                      {activeHero.bodyPoints}/{activeHero.maxBodyPoints}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-pixel shrink-0" title="Mente · ataque · defensa · oro · PH">
                  <span className="flex items-center gap-0.5 text-blue-400 font-bold">
                    <Brain className="w-3 h-3" />{activeHero.mindPoints}/{activeHero.maxMindPoints}
                  </span>
                  <span className="flex items-center gap-0.5 text-red-300 font-bold">
                    <Swords className="w-3 h-3" />{activeHero.attackDice}
                  </span>
                  <span className="flex items-center gap-0.5 text-emerald-400 font-bold">
                    <Shield className="w-3 h-3" />{activeHero.defendDice}
                  </span>
                  <span className="text-amber-400 font-bold">🪙{activeHero.gold}</span>
                  <span className="text-cyan-400 font-bold col-span-2">💎 {activeHero.skillPoints} PH</span>
                </div>
              </div>
              {buffs.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1 text-[9px] font-pixel">
                  {buffs.map((buff) => (
                    <span key={buff} className="px-1.5 py-0.5 rounded bg-stone-800 border border-stone-600 text-stone-200">
                      {buff}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Movement + actions: icon grid */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                onClick={onRollMovement}
                disabled={hasRolledMovement || activeHero.isDead}
                className={`${actionBtn} col-span-2 ${
                  hasRolledMovement || activeHero.isDead
                    ? movementRemaining > 0
                      ? 'bg-emerald-950 text-emerald-200 border-emerald-500'
                      : actionOff
                    : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-200 border-emerald-600 shadow cursor-pointer animate-pulse'
                }`}
                title={hasRolledMovement ? 'Movimiento ya lanzado' : 'Lanzar 2d6 de movimiento'}
              >
                <Footprints className="w-5 h-5 text-emerald-400" />
                <span>{movementRemaining > 0 ? `👣 ${movementRemaining} PASOS` : hasRolledMovement ? 'SIN PASOS' : 'MOVER 2d6'}</span>
              </button>

              <button
                onClick={onInitiateAttack}
                disabled={activeHero.isDead}
                title={
                  hasActed
                    ? 'Acción ya usada este turno'
                    : !canAttack
                    ? activeHero.heroClass === 'wizard'
                      ? 'Daga: solo a 1 casilla. A distancia, HECHIZO'
                      : 'Sin enemigos a 1 casilla'
                    : 'Atacar al monstruo adyacente'
                }
                className={`${actionBtn} ${
                  activeHero.isDead || hasActed
                    ? actionOff
                    : canAttack
                    ? 'bg-red-900 hover:bg-red-800 text-red-100 border-red-500 shadow-lg animate-pulse ring-2 ring-red-500/50 cursor-pointer'
                    : actionIdle
                }`}
              >
                <Swords className="w-5 h-5 text-red-400" />
                <span>{hasActed ? 'USADA' : activeHero.heroClass === 'wizard' ? 'DAGA' : 'ATACAR'}</span>
              </button>

              <button
                onClick={onOpenSpellCast}
                disabled={hasActed || !canCastSpell || activeHero.isDead}
                className={`${actionBtn} ${
                  hasActed || !canCastSpell || activeHero.isDead
                    ? actionOff
                    : 'bg-blue-950 hover:bg-blue-900 text-blue-200 border-blue-600 shadow cursor-pointer animate-pulse'
                }`}
                title="Lanzar un hechizo"
              >
                <Sparkles className="w-5 h-5 text-blue-400" />
                <span>
                  HECHIZO
                  {(activeHero.heroClass === 'wizard' || activeHero.heroClass === 'elf') &&
                    ` (${activeHero.spells.filter((s) => !s.isUsed).length})`}
                </span>
              </button>

              <button
                onClick={onSearchTreasure}
                disabled={hasActed || !canSearchTreasure || activeHero.isDead}
                className={`${actionBtn} ${
                  hasActed || !canSearchTreasure || activeHero.isDead
                    ? actionOff
                    : 'bg-amber-950 hover:bg-amber-900 text-amber-200 border-amber-600 shadow cursor-pointer'
                }`}
                title="Buscar tesoro en la sala"
              >
                <Coins className="w-5 h-5 text-amber-400" />
                <span>TESORO</span>
              </button>

              <button
                onClick={onSearchTraps}
                disabled={hasActed || !canSearchTraps || activeHero.isDead}
                className={`${actionBtn} ${
                  hasActed || !canSearchTraps || activeHero.isDead
                    ? actionOff
                    : 'bg-yellow-950 hover:bg-yellow-900 text-yellow-200 border-yellow-600 shadow cursor-pointer'
                }`}
                title="Buscar trampas y puertas secretas"
              >
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                <span>TRAMPAS</span>
              </button>

              <button
                onClick={onEndTurn}
                disabled={activeHero.isDead}
                className={`${actionBtn} col-span-2 flex-row gap-1.5 text-[10px] ${
                  activeHero.isDead
                    ? actionOff
                    : 'bg-stone-800 hover:bg-stone-700 text-amber-300 border-stone-600 shadow cursor-pointer'
                }`}
                title="Terminar el turno de este héroe"
              >
                <span>PASAR TURNO</span>
                <ChevronRight className="w-4 h-4 text-amber-400" />
              </button>
            </div>

            {/* Directional pad while steps remain (tap-to-move on the board also works) */}
            {movementRemaining > 0 && onDirectionalMove && (
              <div className="grid grid-cols-4 gap-1.5" aria-label="Mover paso a paso">
                {(
                  [
                    ['left', ArrowLeft, 'Izquierda (A)'],
                    ['up', ArrowUp, 'Arriba (W)'],
                    ['down', ArrowDown, 'Abajo (S)'],
                    ['right', ArrowRight, 'Derecha (D)'],
                  ] as const
                ).map(([dir, Icon, label]) => (
                  <button
                    key={dir}
                    onClick={() => onDirectionalMove(dir)}
                    className="h-11 bg-stone-800 hover:bg-emerald-800 text-white rounded-lg border border-stone-700 cursor-pointer flex items-center justify-center"
                    title={label}
                  >
                    <Icon className="w-5 h-5" />
                  </button>
                ))}
              </div>
            )}

            {/* Contextual actions */}
            {unlockedActiveSkill && onUseActiveSkill && (
              <button
                onClick={onUseActiveSkill}
                disabled={hasActed || activeHero.isDead || unlockedActiveSkill.usedThisQuest}
                title={unlockedActiveSkill.description}
                className={`w-full h-11 px-2 rounded-lg font-pixel text-[10px] flex items-center justify-center gap-2 border-2 font-bold ${
                  hasActed || activeHero.isDead || unlockedActiveSkill.usedThisQuest
                    ? actionOff
                    : 'bg-gradient-to-r from-purple-900 to-amber-900 text-yellow-200 border-yellow-400 shadow-lg cursor-pointer animate-pulse'
                }`}
              >
                <span>{unlockedActiveSkill.icon}</span>
                <span className="truncate">
                  {unlockedActiveSkill.name}
                  {unlockedActiveSkill.usedThisQuest ? ' (USADA)' : ' · 1/MISIÓN'}
                </span>
              </button>
            )}

            {adjacentDoors.length > 0 && onOpenAdjacentDoor && (
              <button
                onClick={onOpenAdjacentDoor}
                className="w-full h-11 px-2 bg-amber-900 hover:bg-amber-800 text-yellow-100 border border-yellow-500 rounded-lg font-pixel text-[10px] flex items-center justify-center gap-1.5 shadow cursor-pointer font-bold animate-pulse"
              >
                <DoorOpen className="w-4 h-4 text-yellow-300" /> ABRIR PUERTA
              </button>
            )}

            {adjacentFurniture.length > 0 && onSearchAdjacentFurniture && (
              <button
                onClick={onSearchAdjacentFurniture}
                className="w-full h-11 px-2 bg-yellow-900 hover:bg-yellow-800 text-yellow-100 border border-yellow-400 rounded-lg font-pixel text-[10px] flex items-center justify-center gap-1.5 shadow cursor-pointer font-bold animate-pulse"
              >
                <Package className="w-4 h-4 text-yellow-300" /> REGISTRAR COFRE
              </button>
            )}

            {canDisarmTrap && (
              <button
                onClick={onDisarmTrap}
                disabled={hasActed || activeHero.isDead}
                className="w-full h-11 px-2 bg-teal-950 hover:bg-teal-900 text-teal-200 border border-teal-600 rounded-lg font-pixel text-[10px] flex items-center justify-center gap-1.5 shadow cursor-pointer font-bold disabled:opacity-50"
              >
                <AlertTriangle className="w-4 h-4 text-teal-400" /> DESARMAR TRAMPA
              </button>
            )}

            {canEscape && onEscape && (
              <button
                onClick={onEscape}
                className={`w-full h-11 px-2 rounded-lg font-pixel text-[10px] border-2 font-bold cursor-pointer shadow-lg ${
                  areAllObjectivesComplete
                    ? 'bg-gradient-to-r from-amber-600 to-yellow-500 text-stone-950 border-yellow-300 animate-pulse'
                    : 'bg-stone-900 hover:bg-red-950 text-red-300 border-red-800'
                }`}
              >
                {areAllObjectivesComplete ? '🪜 ESCAPAR · VICTORIA' : '🏃 HUIR POR LA ESCALERA'}
              </button>
            )}
          </>
        )}
      </div>

      {/* Log: last line on small screens, recent entries where there is room */}
      <div className="hq-hud-log px-2.5 py-1.5 bg-stone-950 border-t border-stone-800/80 shrink-0">
        <div className="flex items-center gap-2">
          <ScrollText className="w-3.5 h-3.5 text-stone-400 shrink-0" />
          <span className="hq-hud-log-last flex-1 min-w-0 truncate text-[11px] font-medieval text-stone-300" title={lastLog?.text}>
            {lastLog ? lastLog.text : 'Sin eventos todavía.'}
          </span>
          <button
            onClick={onOpenGameLogs}
            className="h-9 px-2 shrink-0 text-[9px] font-pixel text-amber-400 hover:text-amber-300 border border-stone-800 hover:border-amber-700 rounded-lg cursor-pointer font-bold"
            title="Ver registro completo"
          >
            REGISTRO ({logs.length})
          </button>
        </div>
        <div className="hq-hud-log-list mt-1.5 space-y-1 max-h-28 overflow-y-auto">
          {recentLogs.slice(0, -1).map((log) => (
            <div
              key={log.id}
              className="text-[10px] font-medieval text-stone-400 leading-tight bg-stone-900/80 px-1.5 py-1 rounded border border-stone-800 flex items-start gap-1.5"
            >
              <span className="text-stone-500 font-pixel text-[8px] shrink-0 mt-0.5">[{log.timestamp}]</span>
              <span className="flex-1">{log.text}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
