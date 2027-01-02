// docs/reference/quest-primitives.md#a-talk-with-a-full-pack
import { Inventory } from '../../../inventory/Inventory.js';
import { eatForSlot } from './eatForSlot.js';

// Why: Thormac, King Narnode, Lord Iorwerth, the smith of Death Plateau and a dozen others check `inv_freespace` and end the talk instead of giving, so the same talk with the same pack ends the same way every time.
const NO_ROOM_LINE = new RegExp([
    '(free up|clear|make yourself|free) (some |a little )(inventory )?space',
    'come back .*when you have some (inventory )?space',
    "(don't|haven't) (seem to )?(have|got) (enough |any |the )?(space|room)",
    "doesn't look like you (got|have) (the |enough )?room",
    "can't carry any ?more",
    'inventory is too full'
].join('|'));

/** The most slots an NPC asks for at once: King Narnode wants four. */
const MOST_ASKED = 4;

/** True when an NPC, or the player to the NPC, says that the pack has no room for what is handed over. */
export function wantsRoom(line: string): boolean {
    return NO_ROOM_LINE.test(line.replace(/’/g, "'").replace(/@\w{3}@/g, '').replace(/[|\s]+/g, ' ').toLowerCase());
}

/** Eats one of the quests' food after a talk that ended for want of room, so the next talk is given the item. */
export async function eatAfterRefusal(said: readonly string[], npc: string, log: (m: string) => void): Promise<void> {
    const free = Inventory.free();
    if (free >= MOST_ASKED || !said.some(wantsRoom)) {
        return;
    }
    if (!(await eatForSlot())) {
        log(`${npc} wants room in the pack (${free} free slots) and no slot was freed`);
        return;
    }
    log(`${npc} wants room in the pack: ate quest food for a slot`);
}
