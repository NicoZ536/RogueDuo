/**
 * Flüsterwald — environment hazards. All four use generic hazard scripts (src/sim/world/hazard_scripts.ts);
 * the parameter vocabulary is documented there and in docs/WORLD_GUIDE.md.
 */
import type { HazardDef } from '../../../types';

export const FW_HAZARDS: HazardDef[] = [
  {
    id: 'hz_poison_plant',
    name: 'Giftblüte',
    desc: 'Eine aufgedunsene Blüte, die in festem Takt Giftsporen ausstößt. Der Kreis am Boden warnt vor dem Ausbruch.',
    script: 'eruption',
    params: { period: 5, warn: 1.1, active: 0.4, dmgPctMaxHp: 0.05, statusDuration: 4, statusStacks: 2 },
    dtype: 'poison',
    status: 'poison',
    visual: 'hz_poison_plant',
    affectsEnemies: false,
  },
  {
    id: 'hz_grasping_roots',
    name: 'Greifwurzeln',
    desc: 'Wurzeln, die sich um die Knöchel schließen. Wer das Zucken im Boden bemerkt, hat einen Augenblick, um beiseitezutreten.',
    script: 'snare',
    params: { delay: 0.7, rearm: 5, dmgPctMaxHp: 0.03, statusDuration: 1.6 },
    dtype: 'nature',
    status: 'root',
    visual: 'hz_grasping_roots',
    affectsEnemies: false,
  },
  {
    id: 'hz_dark_zone',
    name: 'Tiefer Schatten',
    desc: 'Dunkelheit, die das Licht schluckt. Wer darin steht, sieht kaum eine Armlänge weit – Fernangriffe reichen deutlich kürzer.',
    script: 'darkness',
    params: { rangeCut: 0.35, sight: 4.5, interval: 0.25 },
    visual: 'hz_dark_zone',
    affectsEnemies: false,
  },
  {
    id: 'hz_spore_cloud',
    name: 'Sporenwolke',
    desc: 'Eine träge Wolke aus Glühsporen, die langsam um ihren Ursprung treibt. Wer sie einatmet, wird vergiftet.',
    script: 'cloud',
    params: { tick: 0.75, dmgPctMaxHp: 0.012, statusDuration: 3, drift: 0.5, driftRadius: 2.5 },
    dtype: 'poison',
    status: 'poison',
    visual: 'hz_spore_cloud',
    affectsEnemies: false,
  },
];
