import { createItem, ITEM_TEMPLATES, ItemTemplateId } from '../data/items';
import { Item, LogFn, PlayerStats } from '../types';
import { addItemToInventory } from './inventorySystem';

export interface ShopOffer {
  id: string;
  templateId?: ItemTemplateId;
  customName?: string;
  unlocksBestiary?: boolean;
  price: number;
  tag: string;
}

export interface ShopPurchaseContext {
  bestiaryUnlocked?: boolean;
  onUnlockBestiary?: () => void;
}

export const RIPPERDOC_OFFERS: ShopOffer[] = [
  { id: 'buy-stim', templateId: 'synth_stim', price: 15, tag: '+25 HP' },
  { id: 'buy-antitox', templateId: 'antitox_stim', price: 22, tag: '+35 HP · Cure Acid/Shock' },
  { id: 'buy-rad-cleanse', templateId: 'rad_cleanse', price: 24, tag: '+20 HP · Cure Rad/Acid' },
  { id: 'buy-neuro', templateId: 'neuro_blocker', price: 20, tag: 'Suppress PSY 60t' },
  {
    id: 'buy-bestiary',
    customName: "Hunter's Bio-Codex",
    unlocksBestiary: true,
    price: 25,
    tag: 'Bestiary (B)',
  },
  { id: 'buy-cooler', templateId: 'insulated_cooler', price: 35, tag: '-50% Decay' },
  { id: 'buy-monowire', templateId: 'monowire_blade', price: 65, tag: '+5 ATK · Clean' },
  { id: 'buy-cryo', templateId: 'cryo_case', price: 120, tag: '-80% Decay' },
  { id: 'buy-katana', templateId: 'thermal_katana', price: 145, tag: '+6 ATK · Seared' },
];

export const RIPPERDOC_TACTICAL_OFFERS: ShopOffer[] = [
  { id: 'buy-emp', templateId: 'emp_grenade', price: 22, tag: 'x2 · Stun Cyber 5t' },
  { id: 'buy-flash', templateId: 'flashbang', price: 18, tag: 'x2 · Blind AoE 4t' },
  { id: 'buy-cryo-cap', templateId: 'cryo_capsule', price: 28, tag: 'x2 · Freeze + Chill' },
  { id: 'buy-taser', templateId: 'taser_pistol', price: 55, tag: '6 Ammo · Stun 2t' },
  { id: 'buy-harpoon', templateId: 'harpoon_net', price: 75, tag: '4 Ammo · Net 4t' },
  { id: 'buy-ammo', templateId: 'ammo_cell', price: 16, tag: '+4 Ranged Ammo' },
];

export function getOfferDisplayName(offer: ShopOffer): string {
  if (offer.customName) return offer.customName;
  if (offer.templateId) return ITEM_TEMPLATES[offer.templateId].name;
  return offer.id;
}

export function buyShopOffer(
  offer: ShopOffer,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn,
  ctx?: ShopPurchaseContext
): boolean {
  const displayName = getOfferDisplayName(offer);

  if (offer.unlocksBestiary) {
    if (ctx?.bestiaryUnlocked) {
      log(`You already installed the ${displayName}! Press B to open your Bestiary.`, 'info');
      return false;
    }
    if (stats.cryptos < offer.price) {
      log(`Not enough Cryptos for ${displayName} (need ${offer.price}₵, you have ${stats.cryptos}₵).`, 'danger');
      return false;
    }
    stats.cryptos -= offer.price;
    ctx?.onUnlockBestiary?.();
    log(`Installed ${displayName} for ${offer.price}₵! Press B anytime to open your Hunter's Bestiary.`, 'highlight');
    return true;
  }

  if (!offer.templateId) return false;

  if (stats.cryptos < offer.price) {
    log(`Not enough Cryptos for ${displayName} (need ${offer.price}₵, you have ${stats.cryptos}₵).`, 'danger');
    return false;
  }

  const bought = createItem(offer.templateId);
  const added = addItemToInventory(bought, inventory, log);
  if (!added) {
    return false;
  }

  stats.cryptos -= offer.price;
  log(`Purchased ${bought.name} for ${offer.price}₵!`, 'highlight');
  return true;
}
