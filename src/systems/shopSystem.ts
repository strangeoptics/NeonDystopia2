import { createItem, ITEM_TEMPLATES, ItemTemplateId } from '../data/items';
import { Item, LogFn, PlayerStats } from '../types';
import { MAX_INVENTORY_SLOTS } from './inventorySystem';

export interface ShopOffer {
  id: string;
  templateId: ItemTemplateId;
  price: number;
  tag: string;
}

export const RIPPERDOC_OFFERS: ShopOffer[] = [
  { id: 'buy-stim', templateId: 'synth_stim', price: 15, tag: '+25 HP' },
  { id: 'buy-cooler', templateId: 'insulated_cooler', price: 35, tag: '-50% Decay' },
  { id: 'buy-monowire', templateId: 'monowire_blade', price: 65, tag: '+5 ATK · Clean' },
  { id: 'buy-cryo', templateId: 'cryo_case', price: 120, tag: '-80% Decay' },
  { id: 'buy-katana', templateId: 'thermal_katana', price: 145, tag: '+6 ATK · Seared' },
];

export function getOfferDisplayName(offer: ShopOffer): string {
  return ITEM_TEMPLATES[offer.templateId].name;
}

export function buyShopOffer(
  offer: ShopOffer,
  inventory: Item[],
  stats: PlayerStats,
  log: LogFn
): boolean {
  const tpl = ITEM_TEMPLATES[offer.templateId];

  if (stats.cryptos < offer.price) {
    log(`Not enough Cryptos for ${tpl.name} (need ${offer.price}₵, you have ${stats.cryptos}₵).`, 'danger');
    return false;
  }
  if (inventory.length >= MAX_INVENTORY_SLOTS) {
    log(`Your inventory is full (max ${MAX_INVENTORY_SLOTS} items). Drop something first.`, 'danger');
    return false;
  }

  stats.cryptos -= offer.price;
  const bought = createItem(offer.templateId);
  inventory.push(bought);
  log(`Purchased ${bought.name} for ${offer.price}₵!`, 'highlight');
  return true;
}
