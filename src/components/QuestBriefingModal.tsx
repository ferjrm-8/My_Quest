import React from 'react';
import { X, Scroll, Award, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Quest } from '../types/heroquest';

interface QuestBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  quest: Quest;
  isBossDefeated: boolean;
  bossName: string;
  livingMonstersCount: number;
  areAllObjectivesComplete: boolean;
}

export const QuestBriefingModal: React.FC<QuestBriefingModalProps> = ({
  isOpen,
  onClose,
  quest,
  isBossDefeated,
  bossName,
  livingMonstersCount,
  areAllObjectivesComplete,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-stone-900 border-2 border-stone-700 rounded-xl shadow-2xl flex flex-col overflow-hidden text-stone-200">
        {/* Header */}
        <div className="bg-stone-950 px-3 py-2.5 border-b border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Scroll className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold font-pixel text-amber-300 truncate">
              {quest.number}. {quest.title.toUpperCase()}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition border border-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-3 sm:p-4 space-y-3 overflow-y-auto max-h-[75vh]">
          {/* Intro scroll */}
          <p className="bg-[#181512] px-3 py-2.5 rounded-xl border border-amber-900/60 text-[13px] text-stone-300 font-medieval leading-snug italic line-clamp-3">
            📜 {quest.intro}
          </p>

          {/* Objectives Checkpoints */}
          <div className="space-y-3">
            <h3 className="font-pixel text-[11px] text-stone-400 tracking-wider">🎯 OBJETIVOS</h3>

            {/* Objective 1: Boss */}
            <div className={`px-3 py-2.5 rounded-lg border-2 flex items-center justify-between transition ${
              isBossDefeated
                ? 'bg-emerald-950/50 border-emerald-500/80 text-emerald-200'
                : 'bg-stone-950/80 border-stone-800 text-stone-300'
            }`}>
              <div className="flex items-center gap-3">
                <span className="text-lg shrink-0">{isBossDefeated ? '💀✓' : '👑'}</span>
                <div>
                  <div className="font-pixel text-xs font-bold">Jefe: {bossName}</div>

                </div>
              </div>
              <div className={`px-2.5 py-1 rounded font-pixel text-[10px] font-bold ${
                isBossDefeated ? 'bg-emerald-900 text-emerald-200' : 'bg-red-950 text-red-300 border border-red-800'
              }`}>
                {isBossDefeated ? '✓ HECHO' : 'PENDIENTE'}
              </div>
            </div>

            {/* Objective 2: Clear Dungeon */}
            <div className={`px-3 py-2.5 rounded-lg border-2 flex items-center justify-between transition ${
              livingMonstersCount === 0
                ? 'bg-emerald-950/50 border-emerald-500/80 text-emerald-200'
                : 'bg-stone-950/80 border-stone-800 text-stone-300'
            }`}>
              <div className="flex items-center gap-3">
                <span className="text-lg shrink-0">{livingMonstersCount === 0 ? '⚔️✓' : '👹'}</span>
                <div>
                  <div className="font-pixel text-xs font-bold">Purgar la mazmorra</div>

                </div>
              </div>
              <div className={`px-2.5 py-1 rounded font-pixel text-[10px] font-bold ${
                livingMonstersCount === 0 ? 'bg-emerald-900 text-emerald-200' : 'bg-amber-950 text-amber-300 border border-amber-800'
              }`}>
                {livingMonstersCount === 0 ? '✓ HECHO' : `${livingMonstersCount} VIVOS`}
              </div>
            </div>

            {/* Objective 3: Escape */}
            <div className={`px-3 py-2.5 rounded-lg border-2 flex items-center justify-between transition ${
              areAllObjectivesComplete
                ? 'bg-gradient-to-r from-amber-950/70 to-yellow-950/70 border-yellow-400 text-yellow-200 animate-pulse'
                : 'bg-stone-950/80 border-stone-800 text-stone-400'
            }`}>
              <div className="flex items-center gap-3">
                <span className="text-lg shrink-0">{areAllObjectivesComplete ? '✨🪜' : '🪜🔒'}</span>
                <div>
                  <div className="font-pixel text-xs font-bold">Escapar por la escalera</div>
                  <div className="text-[11px] text-stone-400 font-medieval">
                    {areAllObjectivesComplete ? 'Ve a la escalera 🏆' : 'Antes: jefe + purga'}
                  </div>
                </div>
              </div>
              <div className={`px-2.5 py-1 rounded font-pixel text-[10px] font-bold ${
                areAllObjectivesComplete ? 'bg-yellow-500 text-stone-950' : 'bg-stone-900 text-stone-500'
              }`}>
                {areAllObjectivesComplete ? 'DESBLOQUEADA' : 'SELLADA'}
              </div>
            </div>
          </div>

          {/* Rewards */}
          <div className="bg-stone-950/80 px-3 py-2 rounded-lg border border-stone-800 flex items-center justify-center gap-4 text-xs font-pixel">
            <span className="text-stone-500 text-[10px]">PREMIO</span>
            <span className="text-amber-400 font-bold">+{quest.rewardGold} 🪙</span>
            <span className="text-cyan-400 font-bold">+{quest.rewardSkillPoints} 💎</span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-stone-950 p-3 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg font-pixel text-xs border border-stone-700 transition cursor-pointer font-bold"
          >
            CERRAR
          </button>
        </div>
      </div>
    </div>
  );
};
