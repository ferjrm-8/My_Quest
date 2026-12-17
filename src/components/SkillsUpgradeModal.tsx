import React, { useState } from 'react';
import { Award, Shield, Swords, Sparkles, Coins, Check, Lock, ShoppingBag, X, Heart, Brain } from 'lucide-react';
import { Equipment, Hero, SkillNode } from '../types/heroquest';
import { SHOP_ITEMS } from '../data/skillsData';
import { HeroPortrait } from './PixelIcons';
import { audio } from '../utils/audio';
import { recomputeHeroStats, slotOf, baseItemId } from '../utils/heroStats';

interface SkillsUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  heroes: Hero[];
  activeHeroId: string;
  onUpdateHero: (updatedHero: Hero) => void;
  onAddLog?: (message: string, type: 'info' | 'loot' | 'spell') => void;
}

export const SkillsUpgradeModal: React.FC<SkillsUpgradeModalProps> = ({
  isOpen,
  onClose,
  heroes,
  activeHeroId,
  onUpdateHero,
  onAddLog,
}) => {
  const [selectedHeroId, setSelectedHeroId] = useState<string>(activeHeroId || heroes[0]?.id || 'barbarian');
  const [viewTab, setViewTab] = useState<'skills' | 'shop' | 'inventory' | 'spells'>('skills');

  if (!isOpen) return null;

  const currentHero = heroes.find((h) => h.id === selectedHeroId) || heroes[0];
  if (!currentHero) return null;

  const handleUnlockSkill = (skill: SkillNode) => {
    if (skill.unlocked) return;
    if (currentHero.gold < skill.costGold || currentHero.skillPoints < skill.costSkillPoints) {
      audio.playBlock();
      return;
    }

    // Check prerequisite
    if (skill.reqSkillId) {
      const req = currentHero.skills.find((s) => s.id === skill.reqSkillId);
      if (!req || !req.unlocked) {
        audio.playBlock();
        return;
      }
    }

    audio.playFanfare();

    const updatedHero: Hero = {
      ...currentHero,
      gold: currentHero.gold - skill.costGold,
      skillPoints: currentHero.skillPoints - skill.costSkillPoints,
      skills: currentHero.skills.map((s) => (s.id === skill.id ? { ...s, unlocked: true } : s)),
      activePerks: [...currentHero.activePerks, skill.id],
    };

    // Maxima bonuses apply once; dice are derived from equipment + skills
    if (skill.passiveBonus?.maxBodyPoints) {
      updatedHero.maxBodyPoints += skill.passiveBonus.maxBodyPoints;
      updatedHero.bodyPoints = Math.min(
        updatedHero.maxBodyPoints,
        updatedHero.bodyPoints + skill.passiveBonus.maxBodyPoints
      );
    }
    if (skill.passiveBonus?.maxMindPoints) {
      updatedHero.maxMindPoints += skill.passiveBonus.maxMindPoints;
      updatedHero.mindPoints = Math.min(
        updatedHero.maxMindPoints,
        updatedHero.mindPoints + skill.passiveBonus.maxMindPoints
      );
    }

    onUpdateHero(recomputeHeroStats(updatedHero));
    if (onAddLog) {
      onAddLog(`¡${currentHero.name} ha aprendido la habilidad: ${skill.name}!`, 'spell');
    }
  };

  const handleBuyItem = (item: Equipment) => {
    if (currentHero.gold < item.cost || !item.usableBy.includes(currentHero.heroClass)) {
      audio.playBlock();
      return;
    }
    const slot = slotOf(item);
    // One item per slot: no stacking shields, helmets or armour
    if (slot !== 'potion' && currentHero.inventory.some((i) => baseItemId(i) === item.id)) {
      audio.playBlock();
      if (onAddLog) onAddLog(`${currentHero.name} ya lleva ${item.name}.`, 'info');
      return;
    }
    if (slot === 'shield' && currentHero.inventory.some((i) => i.twoHanded)) {
      audio.playBlock();
      if (onAddLog)
        onAddLog(`Un arma a dos manos no permite escudo.`, 'info');
      return;
    }

    audio.playLoot();
    let inventory = [...currentHero.inventory];
    let note = '';
    if (slot !== 'potion') {
      const replaced = inventory.find((i) => slotOf(i) === slot);
      if (replaced) note = ` (sustituye a ${replaced.name})`;
      inventory = inventory.filter((i) => slotOf(i) !== slot);
    }
    if (item.twoHanded) {
      const shield = inventory.find((i) => slotOf(i) === 'shield');
      if (shield) note += ` (deja el ${shield.name}: dos manos)`;
      inventory = inventory.filter((i) => slotOf(i) !== 'shield');
    }
    inventory.push({ ...item, id: `${item.id}_${Date.now()}` });

    const updatedHero = recomputeHeroStats({
      ...currentHero,
      gold: currentHero.gold - item.cost,
      inventory,
    });
    onUpdateHero(updatedHero);
    if (onAddLog) {
      onAddLog(`¡${currentHero.name} ha comprado ${item.name} por ${item.cost} de oro!${note}`, 'loot');
    }
  };

  const handleUsePotion = (item: Equipment, index: number) => {
    if (item.effect === 'strength_buff') {
      audio.playSpell();
      const newInventory = [...currentHero.inventory];
      newInventory.splice(index, 1);
      onUpdateHero({
        ...currentHero,
        inventory: newInventory,
        attackBonusNextAttack: (currentHero.attackBonusNextAttack || 0) + 2,
      });
      if (onAddLog)
        onAddLog(`🍷 ¡${currentHero.name} bebe la Poción de Fuerza: +2 dados en su próximo golpe!`, 'loot');
      return;
    }
    if (item.effect === 'heal_4') {
      audio.playSpell();
      const newInventory = [...currentHero.inventory];
      newInventory.splice(index, 1);
      const healedHp = Math.min(currentHero.maxBodyPoints, currentHero.bodyPoints + 4);

      const updatedHero: Hero = {
        ...currentHero,
        bodyPoints: healedHp,
        inventory: newInventory,
      };

      onUpdateHero(updatedHero);
      if (onAddLog) {
        onAddLog(`¡${currentHero.name} bebe la Poción de Curación y recupera puntos de vida!`, 'loot');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-5xl max-h-[90vh] hq-panel hq-modal-frame rounded-lg flex flex-col overflow-hidden text-stone-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-950 via-stone-900 to-amber-950 px-3 py-2.5 border-b-2 border-amber-600 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold font-pixel text-amber-300 tracking-wider">
              MEJORAS Y ARMERÍA
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-amber-300 hover:bg-stone-800 rounded transition border border-stone-700"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Hero Tabs Selector */}
        <div className="flex bg-stone-950 border-b border-stone-800 p-2 gap-2 overflow-x-auto">
          {heroes.map((hero) => {
            const isSelected = hero.id === currentHero.id;
            return (
              <button
                key={hero.id}
                onClick={() => setSelectedHeroId(hero.id)}
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border font-pixel text-[11px] transition shrink-0 ${
                  isSelected
                    ? 'bg-amber-950/80 border-amber-500 text-amber-300 shadow-md'
                    : 'bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                }`}
              >
                <HeroPortrait heroClass={hero.heroClass} size={26} />
                <div className="text-left">
                  <div>{hero.name}</div>
                  <div className="text-[10px] text-stone-400 flex items-center gap-2">
                    <span className="text-amber-400 font-bold">{hero.gold} 🪙</span>
                    <span className="text-cyan-400 font-bold">{hero.skillPoints} 💎</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Current Hero Stat Banner */}
        <div className="bg-stone-950/90 px-3 py-2 border-b border-stone-800 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <HeroPortrait heroClass={currentHero.heroClass} size={36} />
          <span className="font-pixel text-xs text-amber-300">{currentHero.name}</span>
          <div className="flex items-center gap-2.5 text-[11px] font-pixel text-stone-300" title="PV · mente · ataque · defensa">
            <span className="flex items-center gap-0.5 text-red-400 font-bold">
              <Heart className="w-3.5 h-3.5" />{currentHero.bodyPoints}/{currentHero.maxBodyPoints}
            </span>
            <span className="flex items-center gap-0.5 text-blue-400 font-bold">
              <Brain className="w-3.5 h-3.5" />{currentHero.mindPoints}/{currentHero.maxMindPoints}
            </span>
            <span className="flex items-center gap-0.5 text-amber-400 font-bold">
              <Swords className="w-3.5 h-3.5" />{currentHero.attackDice}
            </span>
            <span className="flex items-center gap-0.5 text-emerald-400 font-bold">
              <Shield className="w-3.5 h-3.5" />{currentHero.defendDice}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2.5 bg-stone-900/90 px-2.5 py-1.5 rounded-lg border border-stone-700 text-[11px] font-pixel">
            <span className="flex items-center gap-1 text-amber-400 font-bold">
              <Coins className="w-3.5 h-3.5" />{currentHero.gold}
            </span>
            <span className="flex items-center gap-1 text-cyan-400 font-bold" title="Puntos de habilidad">
              <Sparkles className="w-3.5 h-3.5" />{currentHero.skillPoints} PH
            </span>
          </div>
        </div>

        {/* Sub-view navigation */}
        <div className="flex border-b border-stone-800 bg-stone-900/80 px-2 text-[11px] font-pixel overflow-x-auto">
          <button
            onClick={() => setViewTab('skills')}
            className={`py-2.5 px-3 border-b-2 whitespace-nowrap shrink-0 transition flex items-center gap-2 ${
              viewTab === 'skills'
                ? 'border-amber-500 text-amber-300 bg-stone-850'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Award className="w-4 h-4" />
            HABILIDADES ({currentHero.skills.filter((s) => s.unlocked).length}/{currentHero.skills.length})
          </button>
          <button
            onClick={() => setViewTab('shop')}
            className={`py-2.5 px-3 border-b-2 whitespace-nowrap shrink-0 transition flex items-center gap-2 ${
              viewTab === 'shop'
                ? 'border-amber-500 text-amber-300 bg-stone-850'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            ARMERÍA
          </button>
          <button
            onClick={() => setViewTab('inventory')}
            className={`py-2.5 px-3 border-b-2 whitespace-nowrap shrink-0 transition flex items-center gap-2 ${
              viewTab === 'inventory'
                ? 'border-amber-500 text-amber-300 bg-stone-850'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Shield className="w-4 h-4" />
            MOCHILA ({currentHero.inventory.length})
          </button>
          {currentHero.spells.length > 0 && (
            <button
              onClick={() => setViewTab('spells')}
              className={`py-2.5 px-3 border-b-2 whitespace-nowrap shrink-0 transition flex items-center gap-2 ${
                viewTab === 'spells'
                  ? 'border-amber-500 text-amber-300 bg-stone-850'
                  : 'border-transparent text-stone-400 hover:text-stone-200'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              HECHIZOS ({currentHero.spells.length})
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {viewTab === 'skills' && (
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-medieval text-stone-400">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                💎 PH: se ganan derrotando monstruos y completando misiones.
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {currentHero.skills.map((skill) => {
                  const reqMet = !skill.reqSkillId || currentHero.skills.some((s) => s.id === skill.reqSkillId && s.unlocked);
                  const canAfford = currentHero.gold >= skill.costGold && currentHero.skillPoints >= skill.costSkillPoints;

                  return (
                    <div
                      key={skill.id}
                      className={`p-3 rounded-lg border-2 transition relative flex flex-col justify-between ${
                        skill.unlocked
                          ? 'bg-amber-950/20 border-amber-600/70 shadow-md'
                          : reqMet
                          ? 'bg-stone-950/60 border-stone-700 hover:border-amber-700/60'
                          : 'bg-stone-950/30 border-stone-800 opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-2xl p-1 bg-stone-800 rounded border border-stone-700 shrink-0">{skill.icon}</span>
                            <div>
                              <h4 className="font-pixel text-xs text-amber-300">{skill.name}</h4>
                              <span className="text-[10px] text-stone-400 font-pixel uppercase">
                                Rango {skill.tier} • {skill.category}
                              </span>
                            </div>
                          </div>

                          {skill.unlocked ? (
                            <span className="px-2 py-1 bg-emerald-950 text-emerald-400 border border-emerald-700 rounded text-[10px] font-pixel flex items-center gap-1">
                              <Check className="w-3 h-3" /> APRENDIDA
                            </span>
                          ) : (
                            <div className="text-right">
                              <div className="text-[11px] font-pixel text-amber-400">{skill.costGold} 🪙</div>
                              <div className="text-[10px] font-pixel text-cyan-400">{skill.costSkillPoints} 💎 PH</div>
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] text-stone-300 leading-snug mt-1.5">{skill.description}</p>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-stone-800 flex items-center justify-between">
                        {skill.unlocked ? (
                          <span className="text-[11px] text-emerald-300">✓ Activa</span>
                        ) : !reqMet ? (
                          <span className="text-[11px] text-red-400 flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Requiere la anterior
                          </span>
                        ) : (
                          <button
                            onClick={() => handleUnlockSkill(skill)}
                            disabled={!canAfford}
                            className={`px-3 py-2 rounded-lg font-pixel text-[11px] transition border flex items-center gap-1.5 ${
                              canAfford
                                ? 'bg-amber-600 hover:bg-amber-500 text-stone-950 border-amber-400 cursor-pointer font-bold'
                                : 'bg-stone-800 text-stone-500 border-stone-700 cursor-not-allowed'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {canAfford ? 'DESBLOQUEAR' : 'SIN RECURSOS'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewTab === 'shop' && (
            <div className="space-y-2.5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SHOP_ITEMS.map((item) => {
                  const usable = item.usableBy.includes(currentHero.heroClass);
                  const canAfford = currentHero.gold >= item.cost;
                  const alreadyOwned =
                    slotOf(item) !== 'potion' &&
                    currentHero.inventory.some((i) => baseItemId(i) === item.id);

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-lg border-2 transition flex flex-col justify-between ${
                        usable
                          ? 'bg-stone-950/70 border-stone-700 hover:border-amber-700/70'
                          : 'bg-stone-950/30 border-stone-800 opacity-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between mb-2">
                          <span className="text-2xl p-1 bg-stone-800 rounded border border-stone-700">{item.icon}</span>
                          <span className="font-pixel text-xs text-amber-400">{item.cost} 🪙</span>
                        </div>
                        <h4 className="font-pixel text-xs text-amber-300">{item.name}</h4>
                        <div className="text-[10px] text-stone-400 uppercase font-pixel mt-0.5">
                          {item.type} {item.twoHanded && '• Dos manos'} {item.rangedAttack && '• A distancia'}
                        </div>
                        <p className="text-[11px] text-stone-300 leading-snug mt-1.5">{item.description}</p>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-stone-800 flex items-center justify-between">
                        {!usable ? (
                          <span className="text-[10px] text-red-400">No lo puede usar</span>
                        ) : (
                          <button
                            onClick={() => handleBuyItem(item)}
                            disabled={!canAfford || alreadyOwned}
                            className={`w-full py-2 rounded font-pixel text-xs transition border ${
                              canAfford && !alreadyOwned
                                ? 'bg-amber-600 hover:bg-amber-500 text-stone-950 border-amber-400 cursor-pointer font-bold'
                                : 'bg-stone-800 text-stone-500 border-stone-700 cursor-not-allowed'
                            }`}
                          >
                            {alreadyOwned ? 'YA EQUIPADO' : canAfford ? 'COMPRAR' : 'SIN ORO'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewTab === 'inventory' && (
            <div className="space-y-2.5">
              {currentHero.inventory.length === 0 ? (
                <div className="text-center py-8 text-stone-500 font-pixel text-xs">
                  🎒 Mochila vacía
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {currentHero.inventory.map((item, index) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg border-2 border-stone-700 bg-stone-950/80 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-2xl p-1 bg-stone-800 rounded border border-stone-700">{item.icon}</span>
                          <div>
                            <h4 className="font-pixel text-xs text-amber-300">{item.name}</h4>
                            <span className="text-[10px] text-stone-400 uppercase font-pixel">{item.type}</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-stone-300 leading-snug">{item.description}</p>
                      </div>

                      {item.consumable && (item.effect === 'heal_4' || item.effect === 'strength_buff') && (
                        <button
                          onClick={() => handleUsePotion(item, index)}
                          className="mt-3 py-1.5 px-3 bg-emerald-700 hover:bg-emerald-600 text-white font-pixel text-xs rounded border border-emerald-400 transition"
                        >
                          {item.effect === 'heal_4' ? 'BEBER POCIÓN (+4 PV)' : 'BEBER POCIÓN (+2 ATQ)'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {viewTab === 'spells' && currentHero.spells.length > 0 && (
            <div className="space-y-2.5">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {currentHero.spells.map((spell) => (
                  <div
                    key={spell.id}
                    className={`p-3 rounded-lg border-2 transition ${
                      spell.isUsed
                        ? 'bg-stone-950/30 border-stone-800 opacity-40'
                        : 'bg-stone-950/80 border-amber-800/60 shadow-md'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-2xl p-1 bg-stone-800 rounded border border-stone-700">{spell.icon}</span>
                      <div>
                        <h4 className="font-pixel text-xs text-amber-300">{spell.name}</h4>
                        <span className="text-[10px] text-blue-400 font-pixel uppercase">
                          {spell.element}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-stone-300 leading-snug mt-1.5">{spell.description}</p>
                    <div className="mt-3 pt-2 border-t border-stone-800 text-[10px] font-pixel">
                      {spell.isUsed ? (
                        <span className="text-stone-500">AGOTADO EN ESTA MISIÓN</span>
                      ) : (
                        <span className="text-emerald-400">DISPONIBLE PARA LANZAR</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-stone-950 px-3 py-2.5 border-t border-stone-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 h-11 bg-amber-600 hover:bg-amber-500 text-stone-950 font-pixel text-xs rounded-lg transition border-2 border-amber-400 font-bold cursor-pointer"
          >
            SALIR
          </button>
        </div>
      </div>
    </div>
  );
};
