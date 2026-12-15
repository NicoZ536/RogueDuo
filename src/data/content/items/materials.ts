/**
 * Materials. Generic tiers (salvage / smith), alchemy reagents, artifact shards and two regional materials per
 * region (`mat_<region shorthand>_<name>`; RegionDef.materials should list exactly these ids).
 */
import type { Rarity, RegionId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { MaterialDef } from '../../types';

const list: MaterialDef[] = [];
function mat(id: string, name: string, rarity: Rarity, icon: string, desc: string, region?: RegionId): void {
  const def: MaterialDef = { id: `mat_${id}`, name, desc, rarity, icon };
  if (region) def.region = region;
  list.push(def);
}

// Generic tiers (salvage results, one per rarity)
mat('eisenschrott', 'Eisenschrott', 'common', 'ore:physical', 'Verbogenes Metall aus zerlegter Ausrüstung. Grundstoff jeder Schmiedearbeit.');
mat('runenstaub', 'Runenstaub', 'uncommon', 'dust:arcane', 'Feiner, schwach leuchtender Staub aus verzauberten Gegenständen.');
mat('seelenessenz', 'Seelenessenz', 'rare', 'essence:soul', 'Ein Rest von Willen, der in seltener Ausrüstung haften bleibt.');
mat('schattenkristall', 'Schattenkristall', 'epic', 'crystal:shadow', 'Gewachsen im Dunkel der Finsternis. Schluckt Licht – und speichert Macht.');
mat('sonnenfunke', 'Sonnenfunke', 'legendary', 'sun:legendary', 'Ein Funke der erloschenen Sonne. Legendäre Gegenstände geben ihn frei, wenn sie vergehen.');
mat('finsterniskern', 'Kern der Finsternis', 'mythic', 'eclipse:mythic', 'Verdichtete Ewige Finsternis. Es gibt nichts Dunkleres, das man in der Hand halten kann.');
// Alchemy reagents
mat('heilkraut', 'Heilkraut', 'common', 'herb:nature', 'Wächst überall dort, wo noch ein Rest Licht hinfällt.');
mat('nachtpilz', 'Nachtschattenpilz', 'uncommon', 'poison:poison', 'Giftig, betäubend, unverzichtbar.');
mat('geisterwasser', 'Geisterwasser', 'rare', 'drop:soul', 'Tau, der sich auf Gräbern sammelt. Er verdunstet nicht.');
// Artifact master
mat('reliktsplitter', 'Reliktsplitter', 'rare', 'shard:gold', 'Bruchstück eines alten Artefakts. Der Artefaktmeister kann daraus Neues fügen.');

// Regional materials (two per region)
mat('fw_fluesterholz', 'Flüsterholz', 'common', 'tree:nature', 'Holz aus dem Flüsterwald. Wer es ans Ohr hält, hört den Wald.', 'fluesterwald');
mat('fw_gluehspore', 'Glühspore', 'uncommon', 'seed:nature', 'Leuchtende Spore der Glühpilze. Hält ein Fläschchen tagelang hell.', 'fluesterwald');
mat('al_obsidiansplitter', 'Obsidiansplitter', 'common', 'shard:fire', 'Schwarzes Vulkanglas aus den Aschelanden. Schärfer als jede Klinge.', 'aschelande');
mat('al_gluterz', 'Gluterz', 'uncommon', 'ore:fire', 'Erz, das nie ganz abkühlt.', 'aschelande');
mat('vr_tiefenperle', 'Tiefenperle', 'common', 'orb:frost', 'Perle aus den überfluteten Hallen des Versunkenen Reichs.', 'versunkenes_reich');
mat('vr_korallenstahl', 'Korallenstahl', 'uncommon', 'ingot:frost', 'Von Korallen durchwachsener Stahl der ertrunkenen Garde. Rostet nicht.', 'versunkenes_reich');
mat('fk_ewigeis', 'Ewigeis', 'uncommon', 'icicle:frost', 'Eis von der Frostkrone, das selbst in der Schmiedeglut nicht schmilzt.', 'frostkrone');
mat('fk_wyrmschuppe', 'Frostwyrmschuppe', 'rare', 'scale:frost', 'Schuppe eines Frostwyrms. Kalt genug, um Atem gefrieren zu lassen.', 'frostkrone');
mat('vw_sonnenglas', 'Sonnenglas', 'uncommon', 'gem:gold', 'Wüstensand, einst von der Sonne zu Glas gebrannt. Er erinnert sich an die Hitze.', 'vergessene_wueste');
mat('vw_skarabaeenpanzer', 'Skarabäenpanzer', 'rare', 'scale:gold', 'Chitin der Grabskarabäen, hart wie Bronze.', 'vergessene_wueste');
mat('ab_leerensplitter', 'Leerensplitter', 'rare', 'shard:void', 'Ein Stück Nichts mit scharfen Kanten.', 'abgrund');
mat('ab_rissgewebe', 'Rissgewebe', 'rare', 'cloth:void', 'Gewebe vom Rand eines Risses. Es gehört nur halb in diese Welt.', 'abgrund');
mat('fi_schattenseide', 'Schattenseide', 'rare', 'cloth:shadow', 'Gesponnene Dunkelheit aus dem Herzen der Finsternis.', 'finsternis');
mat('fi_seelenasche', 'Seelenasche', 'epic', 'dust:soul', 'Was von einer Seele bleibt, wenn Nharos mit ihr fertig ist.', 'finsternis');

DB.materials.addAll(list);
