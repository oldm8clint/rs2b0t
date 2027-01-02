import { foodForms, isEdibleFood } from '../../../combat/food.js';
import { Execution } from '../../../execution/Execution.js';
import { Inventory } from '../../../inventory/Inventory.js';
import { QuestFood } from '../food.js';

export async function eatForSlot(): Promise<boolean> {
    if (!QuestFood.name) return false;
    const forms = foodForms(QuestFood.name);
    const meals = Inventory.items().filter(item => isEdibleFood(item, forms) && item.actions().includes('Eat'));
    const meal = meals.find(item => item.name?.toLowerCase() !== forms[0]) ?? meals[0];
    if (!meal) return false;

    const before = Inventory.free();
    const freed = () => Inventory.free() > before;
    const current = () => Inventory.items().find(item => item.slot === meal.slot);
    const dish = forms[0]?.endsWith(' pie') ? 'Pie dish' : ['stew', 'curry'].includes(forms[0]!) ? 'Bowl' : null;
    for (let bite = 0; bite < forms.length; bite++) {
        const part = current();
        if (!part || !isEdibleFood(part, forms) || !(await part.interact('Eat'))) return false;
        if (!(await Execution.delayUntil(() => freed() || current()?.name !== part.name, 3000))) return false;
        if (freed()) return true;
        const left = current();
        if (dish && left?.name === dish && !left.noted && left.actions().includes('Drop')) {
            return await left.interact('Drop') && Execution.delayUntil(freed, 3000);
        }
    }
    return false;
}
