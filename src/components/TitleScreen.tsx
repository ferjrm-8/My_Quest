import React, { useState } from 'react';
import {
  Play, BookOpen, Scroll, Award, Users, Bot, User, Volume2, VolumeX, Music,
  Sparkles, Compass, Save, Trash2, Target, Heart, Brain, Swords, Shield,
} from 'lucide-react';
import { Hero, HeroClass, Quest } from '../types/heroquest';
import { HeroPortrait } from './PixelIcons';
import { audio } from '../utils/audio';

interface TitleScreenProps {
  heroes: Hero[];
  quests: Quest[];
  selectedQuest: Quest;
  onSelectQuest: (quest: Quest) => void;
  onUpdateHeroConfig: (heroes: Hero[]) => void;
  onStartGame: () => void;
  onStartRandomGame?: () => void;
  onOpenInstructions: () => void;
  onOpenLore: (initialHero?: HeroClass) => void;
  onOpenSkills: () => void;
  onGenerateRandomQuest?: (size: 'standard' | 'epic') => void;
  completedQuests?: string[];
  currentFloor?: number;
  hasSavedGame?: boolean;
  savedQuestTitle?: string;
  /** Optional extra info for the saved-game card; falls back to savedQuestTitle/currentFloor. */
  savedMeta?: { modeLabel?: string; floor?: number; savedAt?: string };
  onContinueSaved?: () => void;
  onDeleteSave?: () => void;
}

const formatSavedAt = (savedAt?: string): string | null => {
  if (!savedAt) return null;
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) return savedAt;
  return date.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  heroes,
  quests,
  selectedQuest,
  onSelectQuest,
  onUpdateHeroConfig,
  onStartGame,
  onStartRandomGame,
  onOpenInstructions,
  onOpenLore,
  onOpenSkills,
  completedQuests = [],
  currentFloor = 1,
  hasSavedGame = false,
  savedQuestTitle,
  savedMeta,
  onContinueSaved,
  onDeleteSave,
}) => {
  const [playerCount, setPlayerCount] = useState<number>(
    Math.max(1, heroes.filter((h) => !h.isAI).length)
  );
  const [bgmActive, setBgmActive] = useState<boolean>(audio.getBgmState());
  const [soundMuted, setSoundMuted] = useState<boolean>(audio.isMuted());
  const [isRandomMode, setIsRandomMode] = useState<boolean>(true);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  const handlePlayerCountChange = (count: number) => {
    audio.playLoot();
    setPlayerCount(count);
    const updated = heroes.map((h, idx) => ({
      ...h,
      isAI: idx >= count,
      playerIndex: idx < count ? idx : -1,
    }));
    onUpdateHeroConfig(updated);
  };

  const handleToggleHeroAI = (heroId: string) => {
    audio.playStep();
    const updated = heroes.map((h) => {
      if (h.id === heroId) {
        return { ...h, isAI: !h.isAI };
      }
      return h;
    });
    onUpdateHeroConfig(updated);
  };

  const handleToggleBgm = () => {
    const state = audio.toggleBGM();
    setBgmActive(state);
  };

  const handleToggleSound = () => {
    const isEnabled = audio.toggleMute();
    setSoundMuted(!isEnabled);
    if (!isEnabled) {
      setBgmActive(false);
    }
  };

  const savedFloor = savedMeta?.floor ?? currentFloor;
  const savedWhen = formatSavedAt(savedMeta?.savedAt);
  const iconBtn =
    'h-11 min-w-11 px-2 bg-stone-900/90 hover:bg-stone-800 border border-stone-700 hover:border-amber-500/70 rounded-lg text-[10px] font-pixel text-stone-200 hover:text-amber-300 flex items-center justify-center gap-1.5 transition cursor-pointer';

  return (
    <div className="h-[100dvh] w-full hq-stonewall text-stone-100 flex flex-col px-2.5 py-2 sm:p-4 overflow-y-auto overflow-x-hidden select-none relative">
      {/* Torch sconces */}
      <div className="pointer-events-none absolute top-14 left-3 hidden md:flex flex-col items-center z-0">
        <div className="hq-torch-glow absolute -inset-10 rounded-full" />
        <div className="hq-flame relative" />
        <div className="w-1.5 h-8 bg-gradient-to-b from-[#6b4423] to-[#2a1a0e] border border-black/60" />
      </div>
      <div className="pointer-events-none absolute top-14 right-3 hidden md:flex flex-col items-center z-0">
        <div className="hq-torch-glow absolute -inset-10 rounded-full" />
        <div className="hq-flame relative" style={{ animationDelay: '0.35s' }} />
        <div className="w-1.5 h-8 bg-gradient-to-b from-[#6b4423] to-[#2a1a0e] border border-black/60" />
      </div>

      {/* Header */}
      <header className="flex items-center justify-between border-b border-amber-900/30 pb-2 gap-2 shrink-0 w-full max-w-[1400px] mx-auto relative z-10">
        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden min-[480px]:flex w-9 h-9 shrink-0 rounded-full bg-[#2a1a0e] border-2 border-[#d9a441] flex items-center justify-center text-base shadow-[0_0_14px_rgba(217,164,65,0.45)]">
            ⚔️
          </div>
          <h1 className="hq-title text-lg sm:text-3xl leading-none whitespace-nowrap">MY QUEST</h1>
          <span className="hidden sm:inline text-[8px] font-pixel bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider whitespace-nowrap">
            Crónicas de Morcar
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={onOpenInstructions} className={iconBtn} title="Reglas">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">REGLAS</span>
          </button>
          <button onClick={() => onOpenLore()} className={iconBtn} title="Historia">
            <Scroll className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">HISTORIA</span>
          </button>
          <button onClick={onOpenSkills} className={`${iconBtn} hover:border-cyan-500/70 hover:text-cyan-300`} title="Armería y habilidades">
            <Award className="w-4 h-4 text-cyan-400" />
            <span className="hidden md:inline">ARMERÍA</span>
          </button>
          <button
            onClick={handleToggleSound}
            className={`${iconBtn} ${soundMuted ? 'bg-red-950/80 border-red-700 text-red-400' : ''}`}
            title={soundMuted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={handleToggleBgm}
            className={`${iconBtn} ${bgmActive ? 'bg-amber-950/90 border-amber-500 text-amber-300 animate-pulse' : ''}`}
            title="Música"
          >
            <Music className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="w-full max-w-[1400px] mx-auto flex flex-col gap-2.5 my-2.5 landscape:my-auto relative z-10">
        {/* Saved game: compact visual card */}
        {hasSavedGame && onContinueSaved && (
          <section className="hq-panel rounded-xl px-3 py-2.5 flex flex-col gap-2 border-emerald-700/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 shrink-0 rounded-lg bg-emerald-950 border border-emerald-500 flex items-center justify-center">
                <Save className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-pixel text-[9px] text-emerald-300 font-bold block">PARTIDA GUARDADA</span>
                <span className="font-pixel text-[11px] sm:text-xs text-amber-200 font-bold block truncate">
                  {savedQuestTitle || 'Partida en curso'}
                </span>
              </div>
              <button
                onClick={onContinueSaved}
                className="h-11 px-3.5 shrink-0 bg-emerald-800 hover:bg-emerald-700 text-emerald-50 border border-emerald-400 rounded-lg font-pixel text-[10px] font-bold cursor-pointer flex items-center gap-1.5 shadow"
              >
                <Play className="w-3.5 h-3.5 fill-emerald-50" /> CONTINUAR
              </button>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {heroes.map((hero) => (
                  <span key={hero.id} className={`flex items-center gap-1 ${hero.isDead ? 'opacity-40 grayscale' : ''}`} title={`${hero.name}: ${hero.bodyPoints}/${hero.maxBodyPoints} PV`}>
                    <HeroPortrait heroClass={hero.heroClass} size={26} />
                    <span className="text-[10px] font-pixel text-red-300 flex items-center gap-0.5">
                      <Heart className="w-3 h-3 text-red-400" />
                      {hero.isDead ? '💀' : hero.bodyPoints}
                    </span>
                  </span>
                ))}
                <span className="flex items-center gap-1.5 text-[10px] font-pixel text-stone-400">
                  {savedMeta?.modeLabel && <span className="truncate max-w-[130px]">{savedMeta.modeLabel}</span>}
                  {savedFloor > 1 && <span className="text-amber-300">Piso {savedFloor}</span>}
                  {savedWhen && <span>{savedWhen}</span>}
                </span>
              </div>
              {onDeleteSave &&
                (confirmDelete ? (
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setConfirmDelete(false);
                        onDeleteSave();
                      }}
                      className="h-11 px-2.5 bg-red-900 hover:bg-red-800 text-red-100 border border-red-500 rounded-lg font-pixel text-[9px] font-bold cursor-pointer"
                    >
                      SÍ, BORRAR
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="h-11 px-2.5 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 rounded-lg font-pixel text-[9px] cursor-pointer"
                    >
                      NO
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="h-11 px-2.5 shrink-0 bg-stone-900/80 hover:bg-red-950 text-stone-400 hover:text-red-300 border border-stone-700 hover:border-red-700 rounded-lg font-pixel text-[9px] cursor-pointer flex items-center gap-1.5"
                    title="Borrar partida guardada"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> BORRAR
                  </button>
                ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 min-[640px]:landscape:grid-cols-12 gap-2.5 items-start">
          {/* Mode & quest */}
          <section className="min-[640px]:landscape:col-span-5 hq-panel rounded-xl p-2.5 sm:p-3 flex flex-col gap-2">
            <span className="font-pixel text-[11px] text-amber-300 font-bold flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-amber-400" /> MODO
            </span>

            <button
              onClick={() => {
                audio.playSpell();
                setIsRandomMode(true);
              }}
              className={`w-full px-3 py-1.5 text-left rounded-lg border transition cursor-pointer ${
                isRandomMode
                  ? 'bg-gradient-to-r from-purple-950/90 via-indigo-950/90 to-purple-950/90 border-yellow-400 ring-2 ring-yellow-400/40 shadow-xl'
                  : 'bg-stone-950/80 border-stone-800 hover:border-purple-800'
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[11px] sm:text-xs text-yellow-300 font-bold flex items-center gap-1.5 truncate">
                  <Sparkles className="w-4 h-4 shrink-0 text-yellow-400" /> MAZMORRA ALEATORIA
                </span>
                <span className="text-[9px] font-pixel bg-amber-500 text-stone-950 px-1.5 py-0.5 rounded font-bold shrink-0">
                  PISO {currentFloor}
                </span>
              </span>
              <span className="block text-[11px] text-purple-200 font-medieval mt-1 truncate">
                Mapa nuevo cada vez · jefe y escalera
              </span>
            </button>

            <span className="text-[9px] font-pixel text-stone-500 uppercase tracking-wider">Clásicas</span>
            <div className="flex flex-col gap-1.5">
              {quests.map((q) => {
                const isSelected = !isRandomMode && selectedQuest.id === q.id;
                const done = completedQuests.includes(q.id);
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      audio.playStep();
                      setIsRandomMode(false);
                      onSelectQuest(q);
                    }}
                    className={`w-full px-3 py-2 text-left rounded-lg border transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-950/80 border-amber-400 ring-1 ring-amber-400/50'
                        : 'bg-stone-950/70 border-stone-800/80 hover:border-stone-700'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-[11px] text-amber-300 font-bold truncate">
                        {q.number}. {q.title}
                      </span>
                      <span className={`text-[10px] font-pixel font-bold shrink-0 ${done ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {done ? '✓' : `+${q.rewardGold}🪙`}
                      </span>
                    </span>
                    <span className="hidden min-[640px]:block text-[11px] text-stone-400 font-medieval truncate">{q.subtitle}</span>
                  </button>
                );
              })}
            </div>

            <p className="flex items-start gap-1.5 text-[11px] text-stone-300 font-medieval leading-snug px-0.5">
              <Target className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
              <span className="line-clamp-2">
                {isRandomMode
                  ? 'Derrota al jefe y escapa 🪜 · purgar todo = botín extra'
                  : selectedQuest.objective}
              </span>
            </p>
          </section>

          {/* Heroes & players */}
          <section className="min-[640px]:landscape:col-span-7 hq-panel rounded-xl p-2.5 sm:p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[11px] text-amber-300 font-bold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-400" /> JUGADORES
              </span>
              <div className="flex items-center gap-1" role="group" aria-label="Número de jugadores">
                {[1, 2, 3, 4].map((count) => (
                  <button
                    key={count}
                    onClick={() => handlePlayerCountChange(count)}
                    title={count === 1 ? '1 jugador (solo)' : `${count} jugadores (coop)`}
                    className={`w-11 h-11 rounded-lg font-pixel text-xs transition border cursor-pointer ${
                      playerCount === count
                        ? 'bg-amber-600 text-stone-950 border-amber-300 font-bold ring-1 ring-amber-400'
                        : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    {count}P
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 [@media(min-width:640px)_and_(orientation:portrait)]:grid-cols-2 [@media(min-width:1100px)]:grid-cols-2 gap-1.5">
              {heroes.map((hero) => (
                <div
                  key={hero.id}
                  className="bg-stone-950/90 px-2.5 py-1.5 rounded-lg border border-stone-800/90 flex items-center gap-2.5 hover:border-amber-700/60 transition"
                >
                  <HeroPortrait heroClass={hero.heroClass} size={38} />
                  <div className="flex-1 min-w-0">
                    <div className="font-pixel text-[11px] text-amber-300 font-bold truncate">{hero.name}</div>
                    <div className="flex items-center gap-2 text-[10px] font-pixel mt-1 text-stone-300">
                      <span className="flex items-center gap-0.5 text-red-400 font-bold" title="Puntos de cuerpo">
                        <Heart className="w-3 h-3" />{hero.bodyPoints}
                      </span>
                      <span className="flex items-center gap-0.5 text-blue-400 font-bold" title="Puntos de mente">
                        <Brain className="w-3 h-3" />{hero.mindPoints}
                      </span>
                      <span className="flex items-center gap-0.5 text-amber-300 font-bold" title="Dados de ataque">
                        <Swords className="w-3 h-3" />{hero.attackDice}
                      </span>
                      <span className="flex items-center gap-0.5 text-emerald-400 font-bold" title="Dados de defensa">
                        <Shield className="w-3 h-3" />{hero.defendDice}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenLore(hero.heroClass)}
                    className="w-11 h-11 shrink-0 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-800 hover:border-amber-600 text-stone-400 hover:text-amber-300 flex items-center justify-center cursor-pointer transition"
                    title={`Historia de ${hero.name}`}
                  >
                    <Scroll className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggleHeroAI(hero.id)}
                    title={hero.isAI ? 'Lo lleva la IA. Toca para jugarlo tú' : 'Lo juegas tú. Toca para pasarlo a la IA'}
                    className={`w-[74px] h-11 shrink-0 rounded-lg font-pixel text-[9px] flex items-center justify-center gap-1 border transition cursor-pointer font-bold ${
                      hero.isAI
                        ? 'bg-purple-950/80 border-purple-600 text-purple-200 hover:bg-purple-900/90'
                        : 'bg-emerald-950/80 border-emerald-600 text-emerald-200 hover:bg-emerald-900/90'
                    }`}
                  >
                    {hero.isAI ? <Bot className="w-3.5 h-3.5 text-purple-400" /> : <User className="w-3.5 h-3.5 text-emerald-400" />}
                    {hero.isAI ? 'IA' : 'JUGADOR'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Start */}
      <footer className="sticky bottom-0 z-20 border-t border-amber-900/30 pt-2 pb-1 shrink-0 w-full max-w-[1400px] mx-auto bg-[#14100c]/90 backdrop-blur-sm flex justify-center sm:justify-end">
        <button
          onClick={() => {
            audio.playFanfare();
            if (isRandomMode && onStartRandomGame) {
              onStartRandomGame();
            } else {
              onStartGame();
            }
          }}
          className="w-full sm:w-auto px-7 h-11 hq-btn-blood font-cinzel tracking-widest text-sm sm:text-base rounded-lg font-bold transition transform hover:scale-[1.02] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-[#ffe9d6]" />
          {isRandomMode ? 'GENERAR Y ENTRAR' : 'DESCENDER A LA MAZMORRA'}
        </button>
      </footer>
    </div>
  );
};
