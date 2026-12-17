import React, { useEffect, useState } from 'react';
import { Shield, Sparkles, Swords, Heart, Brain, X, Scroll, Award } from 'lucide-react';
import { HeroClass } from '../types/heroquest';
import { HEROES_LORE, MENTOR_LORE, MORCAR_LORE } from '../data/heroesData';
import { HeroPortrait } from './PixelIcons';

interface HeroLoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialClass?: HeroClass;
}

export const HeroLoreModal: React.FC<HeroLoreModalProps> = ({
  isOpen,
  onClose,
  initialClass = 'barbarian',
}) => {
  const [selected, setSelected] = useState<HeroClass | 'mentor' | 'morcar'>(initialClass);

  // Reopening from a hero row should land on that hero, not the last tab viewed.
  useEffect(() => {
    if (isOpen) setSelected(initialClass);
  }, [isOpen, initialClass]);

  if (!isOpen) return null;

  const currentHeroLore = selected !== 'mentor' && selected !== 'morcar' ? HEROES_LORE[selected] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-4xl max-h-[90vh] hq-panel hq-modal-frame rounded-lg flex flex-col overflow-hidden text-stone-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-950 via-stone-900 to-amber-950 px-3 py-2.5 border-b-2 border-amber-600 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Scroll className="w-6 h-6 text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold font-pixel text-amber-300 tracking-wider">HISTORIA</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-amber-300 hover:bg-stone-800 rounded transition border border-stone-700"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Hero Selector Tabs */}
        <div className="flex border-b border-stone-800 bg-stone-950/70 overflow-x-auto text-xs font-pixel">
          <button
            onClick={() => setSelected('barbarian')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'barbarian'
                ? 'border-red-500 text-red-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            ⚔️ Bárbaro
          </button>
          <button
            onClick={() => setSelected('dwarf')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'dwarf'
                ? 'border-yellow-500 text-yellow-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            🪓 Enano
          </button>
          <button
            onClick={() => setSelected('elf')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'elf'
                ? 'border-emerald-500 text-emerald-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            🏹 Elfo
          </button>
          <button
            onClick={() => setSelected('wizard')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'wizard'
                ? 'border-blue-500 text-blue-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            🔮 Mago
          </button>
          <button
            onClick={() => setSelected('mentor')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'mentor'
                ? 'border-amber-500 text-amber-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            📜 Mentor
          </button>
          <button
            onClick={() => setSelected('morcar')}
            className={`px-3 py-2.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap shrink-0 ${
              selected === 'morcar'
                ? 'border-purple-500 text-purple-400 bg-stone-900'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            💀 Morcar
          </button>
        </div>

        {/* Detail Panel */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 text-sm">
          {currentHeroLore && (
            <div className="space-y-3">
              {/* Profile Header */}
              <div className="flex items-center gap-3 bg-stone-950/80 p-3 rounded-lg border-2 border-amber-900/60">
                <HeroPortrait heroClass={currentHeroLore.heroClass} size={60} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="font-pixel text-base text-amber-300">{currentHeroLore.name}</h3>
                    <span className="text-xs bg-amber-950 text-amber-300 px-2 py-0.5 rounded border border-amber-700">
                      {currentHeroLore.origin}
                    </span>
                  </div>
                  <h4 className="text-stone-400 font-medieval text-sm italic">{currentHeroLore.title}</h4>
                  <p className="mt-1.5 text-xs font-serif text-amber-100/90 bg-stone-900/90 px-2.5 py-2 rounded border-l-4 border-amber-500 leading-snug">
                    {currentHeroLore.quote}
                  </p>
                </div>
              </div>

              {/* Stats overview in 16-bit style */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-red-950/40 border border-red-800/60 p-3 rounded">
                  <div className="flex items-center justify-center gap-1 text-red-400 mb-1">
                    <Heart className="w-4 h-4" />
                    <span className="font-pixel text-[10px]">CUERPO</span>
                  </div>
                  <span className="font-pixel text-base text-red-300">
                    {currentHeroLore.heroClass === 'barbarian'
                      ? '8'
                      : currentHeroLore.heroClass === 'dwarf'
                      ? '7'
                      : currentHeroLore.heroClass === 'elf'
                      ? '6'
                      : '4'}
                  </span>
                </div>

                <div className="bg-blue-950/40 border border-blue-800/60 p-3 rounded">
                  <div className="flex items-center justify-center gap-1 text-blue-400 mb-1">
                    <Brain className="w-4 h-4" />
                    <span className="font-pixel text-[10px]">MENTE</span>
                  </div>
                  <span className="font-pixel text-base text-blue-300">
                    {currentHeroLore.heroClass === 'barbarian'
                      ? '2'
                      : currentHeroLore.heroClass === 'dwarf'
                      ? '3'
                      : currentHeroLore.heroClass === 'elf'
                      ? '4'
                      : '6'}
                  </span>
                </div>

                <div className="bg-amber-950/40 border border-amber-800/60 p-3 rounded">
                  <div className="flex items-center justify-center gap-1 text-amber-400 mb-1">
                    <Swords className="w-4 h-4" />
                    <span className="font-pixel text-[10px]">ATAQUE</span>
                  </div>
                  <span className="font-pixel text-base text-amber-300">
                    {currentHeroLore.heroClass === 'barbarian' ? '3 DADOS' : currentHeroLore.heroClass === 'wizard' ? '1 DADO' : '2 DADOS'}
                  </span>
                </div>

                <div className="bg-emerald-950/40 border border-emerald-800/60 p-3 rounded">
                  <div className="flex items-center justify-center gap-1 text-emerald-400 mb-1">
                    <Shield className="w-4 h-4" />
                    <span className="font-pixel text-[10px]">DEFENSA</span>
                  </div>
                  <span className="font-pixel text-base text-emerald-300">2 DADOS</span>
                </div>
              </div>

              {/* History Text */}
              <div className="bg-stone-950/60 p-3 rounded-lg border border-stone-800 space-y-3">
                <h4 className="font-pixel text-amber-400 text-xs flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  HISTORIA
                </h4>
                <p className="text-stone-300 leading-snug text-[13px]">{currentHeroLore.history}</p>
              </div>

              {/* Strengths and Weaknesses */}
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div className="bg-stone-800/50 p-3 rounded border border-emerald-900/60">
                  <h5 className="font-pixel text-emerald-400 text-xs mb-2">FORTALEZAS</h5>
                  <ul className="text-xs space-y-1.5 text-stone-300">
                    {currentHeroLore.strengths.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-emerald-400 font-bold">✓</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-stone-800/50 p-3 rounded border border-red-900/60">
                  <h5 className="font-pixel text-red-400 text-xs mb-2">DEBILIDADES</h5>
                  <ul className="text-xs space-y-1.5 text-stone-300">
                    {currentHeroLore.weaknesses.map((w, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-red-400 font-bold">✗</span>
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {selected === 'mentor' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 bg-stone-950/80 p-3 rounded-lg border-2 border-amber-600">
                <div className="w-16 h-16 shrink-0 rounded-md bg-gradient-to-b from-amber-600 to-amber-950 flex items-center justify-center text-3xl border-2 border-amber-400 shadow-md">
                  🧙‍♂️
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-pixel text-base text-amber-300">{MENTOR_LORE.name}</h3>
                  <h4 className="text-stone-400 font-medieval text-sm italic">{MENTOR_LORE.title}</h4>
                  <p className="mt-1.5 text-xs font-serif text-amber-100/90 bg-stone-900/90 px-2.5 py-2 rounded border-l-4 border-amber-500 leading-snug">
                    {MENTOR_LORE.quote}
                  </p>
                </div>
              </div>

              <div className="bg-stone-950/60 p-3 rounded-lg border border-stone-800 space-y-3">
                <h4 className="font-pixel text-amber-400 text-xs">EL GUARDIÁN DE LORETOME</h4>
                <p className="text-stone-300 leading-snug text-[13px]">{MENTOR_LORE.description}</p>
              </div>
            </div>
          )}

          {selected === 'morcar' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 bg-stone-950/80 p-3 rounded-lg border-2 border-purple-700">
                <div className="w-16 h-16 shrink-0 rounded-md bg-gradient-to-b from-purple-800 to-black flex items-center justify-center text-3xl border-2 border-purple-500 shadow-md">
                  😈
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-pixel text-base text-purple-400">{MORCAR_LORE.name}</h3>
                  <h4 className="text-stone-400 font-medieval text-sm italic">{MORCAR_LORE.title}</h4>
                  <p className="mt-1.5 text-xs font-serif text-purple-200 bg-stone-900/90 px-2.5 py-2 rounded border-l-4 border-purple-500 leading-snug">
                    {MORCAR_LORE.quote}
                  </p>
                </div>
              </div>

              <div className="bg-stone-950/60 p-3 rounded-lg border border-stone-800 space-y-3">
                <h4 className="font-pixel text-purple-400 text-xs">EL SEÑOR DEL CAOS</h4>
                <p className="text-stone-300 leading-snug text-[13px]">{MORCAR_LORE.description}</p>
                <div className="mt-3 bg-red-950/30 p-3 rounded border border-red-900/60 text-xs text-red-300">
                  <span className="font-bold font-pixel">LAS HORDAS DE MORCAR:</span>
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>👺 Goblins (rápidos)</div>
                    <div>👹 Orcos (brutales)</div>
                    <div>🦎 Fimirs (anfibios)</div>
                    <div>💀 No-Muertos (criptas)</div>
                    <div>🦹 Guerreros Caos (4 dados)</div>
                    <div>🗿 Gárgola (Verag)</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-stone-950 px-3 py-2.5 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-amber-600 hover:bg-amber-500 text-stone-950 font-pixel text-xs rounded transition border-2 border-amber-400 font-bold"
          >
            VOLVER
          </button>
        </div>
      </div>
    </div>
  );
};
