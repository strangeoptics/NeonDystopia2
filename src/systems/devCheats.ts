import { createItem } from '../data/items';
import { spawnNpc } from '../data/npcs';
import { Item, LogFn, PlayerStats } from '../types';
import { DevCheatSpec } from '../ui/modals';
import { MAX_INVENTORY_SLOTS } from './inventorySystem';
import { createMeatItem } from './sashimiSystem';

export interface DevCheatContext {
  getStats: () => PlayerStats;
  getInventory: () => Item[];
  toggleGodMode: () => boolean;
  restoreFullHp: () => void;
  toggleFov: () => void;
  toggleRain: () => void;
  renderStats: () => void;
  renderInventory: () => void;
  log: LogFn;
}

export function createDevCheats(ctx: DevCheatContext): DevCheatSpec[] {
  return [
    {
      label: '+100 Cryptos',
      run: () => {
        ctx.getStats().cryptos += 100;
        ctx.renderStats();
        ctx.log('DEV: +100 Cryptos.', 'highlight');
      },
    },
    {
      label: '+5 Reputation',
      run: () => {
        ctx.getStats().reputation += 5;
        ctx.renderStats();
        ctx.log('DEV: +5 Reputation.', 'highlight');
      },
    },
    {
      label: 'Full Heal',
      run: () => {
        ctx.restoreFullHp();
        ctx.log('DEV: Restored full HP.', 'highlight');
      },
    },
    {
      label: 'Toggle God Mode',
      run: () => {
        const enabled = ctx.toggleGodMode();
        ctx.log(`DEV: God Mode ${enabled ? 'ON' : 'OFF'}.`, 'highlight');
      },
    },
    {
      label: '+Cryo-Case',
      run: () => {
        const inv = ctx.getInventory();
        if (inv.length < MAX_INVENTORY_SLOTS) {
          inv.push(createItem('cryo_case'));
          ctx.renderStats();
          ctx.renderInventory();
          ctx.log('DEV: Added Cryo-Stasis Case.', 'highlight');
        }
      },
    },
    {
      label: '+Scalpel (+13)',
      run: () => {
        const inv = ctx.getInventory();
        if (inv.length < MAX_INVENTORY_SLOTS) {
          inv.push(createItem('singularity_scalpel'));
          ctx.renderInventory();
          ctx.log('DEV: Added Singularity Scalpel.', 'highlight');
        }
      },
    },
    {
      label: '+B4 Prime Roe',
      run: () => {
        const inv = ctx.getInventory();
        if (inv.length < MAX_INVENTORY_SLOTS) {
          const roe = createMeatItem(spawnNpc('abyssal_sovereign', 0, 0, 0), 'clean');
          if (roe) {
            inv.push(roe);
            ctx.renderInventory();
            ctx.log('DEV: Added 100% Sovereign Prime Roe (Clean Cut).', 'highlight');
          }
        }
      },
    },
    {
      label: '+Tactical Kit',
      run: () => {
        const inv = ctx.getInventory();
        const kit = ['taser_pistol', 'emp_grenade', 'cryo_capsule'] as const;
        let added = 0;
        for (const tpl of kit) {
          if (inv.length < MAX_INVENTORY_SLOTS) {
            inv.push(createItem(tpl));
            added++;
          }
        }
        ctx.renderInventory();
        ctx.log(
          added > 0 ? `DEV: Added Tactical Kit (${added} items). Press V to aim.` : 'DEV: Inventory full!',
          added > 0 ? 'highlight' : 'danger'
        );
      },
    },
    {
      label: 'Toggle FOV',
      run: () => ctx.toggleFov(),
    },
    {
      label: 'Toggle Rain',
      run: () => ctx.toggleRain(),
    },
  ];
}
