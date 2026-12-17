import { Equipment, Hero } from '../types/heroquest';

// Equipment slots: one item per slot, no stacking.
export type EquipSlot = 'melee' | 'ranged' | 'shield' | 'helmet' | 'armor' | 'accessory' | 'potion';

export function slotOf(item: Equipment): EquipSlot {
  if (item.type === 'potion') return 'potion';
  if (item.type === 'shield') return 'shield';
  if (item.type === 'accessory') return 'accessory';
  if (item.type === 'armor') return item.id.startsWith('helmet') ? 'helmet' : 'armor';
  return item.rangedAttack ? 'ranged' : 'melee';
}

export function baseItemId(item: Equipment): string {
  return item.id.replace(/_\d{10,}$/, '');
}

export function hasSkill(hero: Hero, skillId: string): boolean {
  return hero.skills.some((s) => s.id === skillId && s.unlocked);
}

const BASE_ATTACK: Record<Hero['heroClass'], number> = {
  barbarian: 3,
  dwarf: 2,
  elf: 2,
  wizard: 1,
};

/**
 * Recompute attack/defense dice from equipment + unlocked skills.
 * Conditional bonuses (Furia Berserker, Valor, pociones, Piel de Roca)
 * are applied at combat time, not baked in here.
 */
export function recomputeHeroStats(hero: Hero): Hero {
  const melee = hero.inventory.filter((i) => slotOf(i) === 'melee');
  const weaponDice = melee.length
    ? Math.max(...melee.map((i) => i.attackDice || 1))
    : BASE_ATTACK[hero.heroClass];

  let attack = weaponDice;
  if (hasSkill(hero, 'elf_precision_shot')) attack += 1;

  let defend = 2;
  for (const slot of ['shield', 'helmet', 'armor'] as EquipSlot[]) {
    const item = hero.inventory.find((i) => slotOf(i) === slot);
    if (item) defend += item.defendDiceBonus || 0;
  }
  if (hasSkill(hero, 'barb_iron_skin')) defend += 1;
  if (hasSkill(hero, 'dwarf_stone_stance')) defend += 1;

  return { ...hero, attackDice: attack, defendDice: defend };
}

export function effectiveAttackDice(hero: Hero, ranged: boolean): number {
  let dice: number;
  if (ranged) {
    const bow = hero.inventory.find((i) => slotOf(i) === 'ranged');
    dice = bow?.attackDice || hero.attackDice;
    if (hasSkill(hero, 'elf_precision_shot')) dice += 1;
  } else {
    dice = hero.attackDice;
    if (hasSkill(hero, 'barb_frenzy') && hero.bodyPoints <= 3) dice += 1;
  }
  dice += hero.attackBonusNextAttack || 0;
  return Math.max(1, dice);
}

export function effectiveDefendDice(hero: Hero): number {
  return hero.defendDice + (hero.defenseBonusUntilWounded || 0);
}

export function movementModifier(hero: Hero): number {
  let mod = 0;
  if (hasSkill(hero, 'elf_swift_step')) mod += 2;
  if (hero.inventory.some((i) => slotOf(i) === 'armor')) mod -= 1; // cota de malla
  return mod;
}
