import { Inventory } from '../../../inventory/Inventory.js';
import { eatForSlot } from './eatForSlot.js';

export async function roomForOre(item: string, log: (m: string) => void): Promise<boolean> {
    if (!Inventory.isFull() || await eatForSlot()) return true;
    log(`the pack is full, with no slot for the ${item}`);
    return false;
}
