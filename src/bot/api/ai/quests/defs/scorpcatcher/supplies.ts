// docs/QUESTS.md
import { foodHealAmount } from '../../../../combat/food.js';
import { talkTo, waitStep } from '../../engine/questSteps.js';
import type { QuestSnapshot, QuestStep } from '../../engine/types.js';
import { bankedId, heldId, wornId } from '../../engine/snapshotItems.js';
import { BARCRAWL_CARD } from '../../barcrawl/BarcrawlLogic.js';
import { QUEST_FOOD_ITEMS, questFoodNames } from '../../food.js';
import { CAGE_NAME, ANTIPOISON_DOSES, ANTIPOISON_GP, ANTIPOISON_SHOP, DUKE_SHIELD, SC_ID, SC_ITEM } from './areas.js';

/** Hitpoints of food the pack must hold before the Taverley leg, 5 sharks' worth. */
export const TAVERLEY_FOOD_HP = 100;

/** The foods the leg eats and draws, the configured quest food aside. */
export const TAVERLEY_FOODS: readonly string[] = ['Lobster', 'Swordfish', 'Tuna', 'Shark', 'Bass'];

/** Surface tiles sit below this z; the dungeons are mapped 6400 further north. */
const UNDERGROUND_Z = 6400;

/** Hitpoints the named foods in these counts heal between them. */
export function foodHealHeld(counts: ReadonlyMap<string, number> | undefined, foods: readonly string[]): number {
    let total = 0;
    for (const food of new Set(foods.map(name => name.toLowerCase()))) {
        total += (counts?.get(food) ?? 0) * foodHealAmount(food);
    }
    return total;
}

function heldDose(snap: QuestSnapshot): boolean {
    return ANTIPOISON_DOSES.some(dose => (snap.inv.get(dose.toLowerCase()) ?? 0) > 0);
}

/** The banked food that heals most per bite, and how many of it close the gap to the floor. */
function foodDraw(snap: QuestSnapshot, foods: readonly string[], short: number): { name: string; qty: number } | null {
    const banked = foods.filter(name => (snap.bank?.get(name.toLowerCase()) ?? 0) > 0)
        .sort((a, b) => foodHealAmount(b) - foodHealAmount(a));
    const best = banked[0];
    if (best === undefined) {
        return null;
    }
    const qty = Math.min(Math.ceil(short / foodHealAmount(best)), snap.bank?.get(best.toLowerCase()) ?? 0);
    return { name: best, qty };
}

// Why: the leg crosses the Black Demons' hall, 8 `poisonspider` (poison severity 27) and the blue dragon corridor with no teleport out; an account that went in with a lobster and no cure died of the poison on the way home.
export const SC_TOOLS = [CAGE_NAME, SC_ITEM.DUSTY_KEY, SC_ITEM.JAIL_KEY, SC_ITEM.DRAGON_SHIELD, BARCRAWL_CARD, ...ANTIPOISON_DOSES];

export function makeRoom(reason: string): QuestStep {
    return {
        kind: 'deposit',
        keep: [...SC_TOOLS, 'coins', ...questFoodNames(TAVERLEY_FOODS)],
        room: 1,
        roomKeep: { foods: QUEST_FOOD_ITEMS.map(item => item.id) },
        reason
    };
}

/** The anti-dragon shield worn before the Taverley leg: from the pack, the bank, or the Duke once Dragon Slayer is done. */
export function taverleyShield(snap: QuestSnapshot, dragonSlayerDone: () => boolean): QuestStep | null {
    if ((snap.tile?.z ?? 0) >= UNDERGROUND_Z || wornId(snap, SC_ID.DRAGON_SHIELD)) {
        return null;
    }
    if (heldId(snap, SC_ID.DRAGON_SHIELD) > 0) {
        return { kind: 'equip', item: SC_ITEM.DRAGON_SHIELD };
    }
    if (snap.bankKnown !== true) {
        return { kind: 'scanBank' };
    }
    const banked = bankedId(snap, SC_ID.DRAGON_SHIELD) > 0;
    if (!banked && !dragonSlayerDone()) return null;
    if (snap.freeSlots === 0) return makeRoom('room for the dragonfire shield');
    if (banked) {
        return { kind: 'withdraw', items: [{ name: SC_ITEM.DRAGON_SHIELD, qty: 1, id: SC_ID.DRAGON_SHIELD }] };
    }
    return talkTo(DUKE_SHIELD);
}

/**
 * What the pack still needs before the Taverley leg: the food floor from the bank, then an antipoison dose from the bank, else from the Karamja store.
 * Null once both are held, or below ground. No food anywhere waits, so the engine parks the quest rather than run the leg hungry.
 */
export function taverleySupplies(snap: QuestSnapshot, foods: readonly string[]): QuestStep | null {
    if ((snap.tile?.z ?? 0) >= UNDERGROUND_Z) {
        return null;
    }
    const short = TAVERLEY_FOOD_HP - foodHealHeld(snap.inv, foods);
    const cured = heldDose(snap);
    if (short <= 0 && cured) {
        return null;
    }
    if (snap.bankKnown !== true) {
        return { kind: 'scanBank' };
    }
    if (short > 0) {
        const draw = foodDraw(snap, foods, short);
        if (draw === null) {
            return waitStep(`no food in the bank for the Taverley leg: ${TAVERLEY_FOOD_HP} hitpoints of it are needed past the poison spiders`);
        }
        return { kind: 'withdraw', items: [draw] };
    }
    const banked = ANTIPOISON_DOSES.find(dose => (snap.bank?.get(dose.toLowerCase()) ?? 0) > 0);
    if (banked !== undefined) {
        return { kind: 'withdraw', items: [{ name: banked, qty: 1 }] };
    }
    return { kind: 'buy', item: SC_ITEM.ANTIPOISON, qty: 1, shop: ANTIPOISON_SHOP, estGp: ANTIPOISON_GP };
}
