import { afterEach, beforeEach, expect, test } from 'bun:test';
import { QuestFood } from '#/bot/api/ai/quests/food.js';
import { Execution } from '#/bot/api/execution/Execution.js';
import { Inventory, type InvItem } from '#/bot/api/inventory/Inventory.js';
import { FA_OBJ } from '#/bot/api/ai/quests/defs/fightarena/areas.js';
import { roomForBrew } from '#/bot/api/ai/quests/defs/fightarena/legs.js';
import { stubProps } from '../../../../lib/stubSingletons.js';

const PACK_SLOTS = 28;
const LOBSTER = 379;
const CABBAGE = 1965;
const PART = 1893;
const SLICE = 1895;
const names: Record<number, string> = { [LOBSTER]: 'Lobster', [CABBAGE]: 'Cabbage', [PART]: '2/3 cake', [SLICE]: 'Slice of cake' };
const RUNE_CHAINBODY = 1113;

let restore: (() => void)[] = [];
let chosen: string | null;
beforeEach(() => {
    chosen = QuestFood.name;
    QuestFood.name = 'Lobster';
});
afterEach(() => {
    QuestFood.name = chosen;
    for (const undo of restore.reverse()) undo();
    restore = [];
});

/** A pack of these ids, one a slot; the meals eaten from it are returned. */
function pack(ids: number[]): number[] {
    const eaten: number[] = [];
    const item = (id: number, slot: number): InvItem => ({
        slot,
        id,
        name: names[id] ?? 'other',
        count: 1,
        actions: () => (names[id] ? ['Eat', 'Drop'] : ['Drop']),
        interact: async (op: string) => {
            expect(op).toBe('Eat');
            eaten.push(id);
            if (id === PART) ids[slot] = SLICE;
            else ids.splice(slot, 1);
            return true;
        }
    }) as unknown as InvItem;
    restore.push(
        stubProps(Inventory, {
            free: () => PACK_SLOTS - ids.length,
            countById: (id: number) => ids.filter(held => held === id).length,
            items: () => ids.map(item)
        }),
        stubProps(Execution, { delayUntil: async (condition: () => boolean) => condition() })
    );
    return eaten;
}

const full = (...first: number[]): number[] => [...first, ...Array<number>(PACK_SLOTS - first.length).fill(RUNE_CHAINBODY)];

test('a full pack eats one meal before the brew is paid for', async () => {
    const eaten = pack(full(CABBAGE, LOBSTER, LOBSTER));
    expect(await roomForBrew(() => {})).toBe(true);
    expect(eaten).toEqual([LOBSTER]);
    expect(Inventory.free()).toBe(1);
});

test('a full pack with nothing to eat does not order', async () => {
    pack(full());
    const said: string[] = [];
    expect(await roomForBrew(m => said.push(m))).toBe(false);
    expect(said.join()).toContain('the pack is full');
});

test('a free slot, or the brew already held, costs no food', async () => {
    const spare = pack(full(LOBSTER).slice(0, -1));
    expect(await roomForBrew(() => {})).toBe(true);
    expect(spare).toEqual([]);
    const brew = pack(full(LOBSTER, FA_OBJ.BREW));
    expect(await roomForBrew(() => {})).toBe(true);
    expect(brew).toEqual([]);
});

test('a partial cake is finished before buying the brew', async () => {
    QuestFood.name = 'Cake';
    const eaten = pack(full(PART, LOBSTER));
    expect(await roomForBrew(() => {})).toBe(true);
    expect(eaten).toEqual([PART, SLICE]);
    expect(Inventory.free()).toBe(1);
});
