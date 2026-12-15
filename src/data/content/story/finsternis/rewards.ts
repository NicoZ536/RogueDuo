/**
 * Achievement and cosmetic of chapter VII (bible §11: ach_fi_siegel, cos_aura_korona; both package `fi`).
 */
import { DB } from '../../../registry';

DB.achievements.add({
  id: 'ach_fi_siegel',
  name: 'Herzträger',
  desc: 'Das Siegel des Herzens ist getragen. Im Sonnenhof hält niemand mehr allein.',
  icon: 'lantern:gold',
  objective: { t: 'flag', flag: 'seal_7_restored', text: 'Die Hauptquest „Heimholen“ abschließen' },
  trophy: true,
});

DB.cosmetics.add({
  id: 'cos_aura_korona',
  name: 'Korona',
  desc: 'Ein fahlgoldener Ring um euch beide, wie der Rand der schwarzen Sonne. Das einzige Licht in Auren, das nicht wehtat.',
  kind: 'aura',
  value: '#d9b36a',
  unlockDesc: 'Hauptquest „Heimholen“ abschließen.',
});
