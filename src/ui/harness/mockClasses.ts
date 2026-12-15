/**
 * HARNESS ONLY — placeholder class / ability definitions so the menus can be developed and screenshotted while
 * the real content is still being written. Never imported by product code. Texts are illustrative.
 */
import { DB } from '@/data/registry';
import type { AbilityDef, ClassDef, SpecDef } from '@/data/types';
import { CLASS_WEAPONS, type ClassId, type DamageType } from '@/shared/ids';

interface MockClass {
  id: ClassId;
  short: string;
  name: string;
  title: string;
  role: string;
  color: string;
  complexity: number;
  resource: [string, string];
  desc: string;
  lore: string;
  passive: [string, string];
  skills: [string, string, string, DamageType][];
  specs: [string, string, string, string, string][];
}

const CLASSES: MockClass[] = [
  {
    id: 'vernichter', short: 'vn', name: 'Vernichter', title: 'Zorn der gefallenen Legion', role: 'Nahkampf · Frontkämpfer', color: '#c8384a', complexity: 1, resource: ['Wut', '#c8384a'],
    desc: 'Ein Koloss mit gewaltiger Waffe. Baut im Getümmel Wut auf und entlädt sie in vernichtenden Hieben.',
    lore: 'Als die Sonne erlosch, hielt die Eiserne Legion die Mauern drei Tage lang. Er ist der Letzte, der noch steht – und er hat nicht vor, sich zu setzen.',
    passive: ['Blutrausch', 'Treffer erzeugen Stapel, die Angriffstempo und Lebensraub erhöhen. Ohne Kampf verfliegen sie.'],
    skills: [['Spaltschlag', 'cleave:blood', 'Weiter Hieb, der alle Gegner vor dir trifft und bluten lässt.', 'physical'], ['Erdbrecher', 'quake:physical', 'Springt zum Ziel und erschüttert den Boden. Betäubt kurz.', 'physical'], ['Kriegsschrei', 'roar:fire', 'Verspottet Gegner und stärkt die Rüstung beider Seelengebundenen.', 'physical']],
    specs: [['vn_berserker', 'Berserker', 'rage:blood', '#c8384a', 'Je niedriger das Leben, desto härter die Hiebe.'], ['vn_waechter', 'Wächter', 'shield:physical', '#c9c2b0', 'Schützt den Partner und wirft Schaden zurück.'], ['vn_seelenbrecher', 'Seelenbrecher', 'skull:soul', '#6fe3e1', 'Zerschmettert Rüstungen und erntet Seelenenergie.']],
  },
  {
    id: 'arkanistin', short: 'ar', name: 'Arkanistin', title: 'Erbin der zerbrochenen Sternwarte', role: 'Fernkampf · Elementarmagie', color: '#d06bff', complexity: 2, resource: ['Mana', '#7fd4ff'],
    desc: 'Beherrscht Feuer, Frost und reines Arkan. Zerbrechlich, aber mit der größten Flächenwirkung.',
    lore: 'Sie hat die Finsternis berechnet, bevor sie kam. Niemand hörte zu. Jetzt rechnet sie aus, wie man sie beendet.',
    passive: ['Arkaner Überschuss', 'Jeder dritte Zauber kostet kein Mana und trifft stärker.'],
    skills: [['Feuerball', 'fireball:fire', 'Schleudert einen Feuerball, der beim Einschlag explodiert und Gegner entzündet.', 'fire'], ['Frostnova', 'frost_nova:frost', 'Friert alle Gegner in deiner Nähe ein.', 'frost'], ['Arkaner Riss', 'rift:arcane', 'Öffnet einen Riss, der Gegner anzieht und Schaden verursacht.', 'arcane']],
    specs: [['ar_feuer', 'Feuer', 'flame:fire', '#ff7a3c', 'Brennende Flächen und Meteore.'], ['ar_frost', 'Frost', 'snowflake:frost', '#7fd4ff', 'Kontrolle durch Kälte und Splitter.'], ['ar_arkan', 'Arkan', 'star:arcane', '#d06bff', 'Reine Magie, Teleport und Zeitverzerrung.']],
  },
  {
    id: 'schatten', short: 'sc', name: 'Schatten', title: 'Klinge ohne Namen', role: 'Nahkampf · Assassine', color: '#9a6be0', complexity: 3, resource: ['Fokus', '#ffe45c'],
    desc: 'Schnell, tödlich, kaum zu fassen. Lebt von Positionierung, kritischen Treffern und Gift.',
    lore: 'Wer im ewigen Zwielicht aufwächst, lernt früh, dass Dunkelheit kein Feind ist. Sie ist ein Mantel.',
    passive: ['Hinterhalt', 'Angriffe von hinten treffen immer kritisch.'],
    skills: [['Schattenschritt', 'teleport:shadow', 'Springt hinter das Ziel und macht den nächsten Treffer kritisch.', 'shadow'], ['Klingenwirbel', 'spin:physical', 'Wirbelt durch Gegner und hinterlässt Blutungen.', 'physical'], ['Rauchbombe', 'cloud:poison', 'Hüllt den Bereich in Rauch: Tarnung für dich, Blindheit für Gegner.', 'poison']],
    specs: [['sc_assassine', 'Assassine', 'dagger:blood', '#c8384a', 'Einzelziele in Sekunden auslöschen.'], ['sc_trickster', 'Trickster', 'clone:shadow', '#9a6be0', 'Doppelgänger, Fallen und Täuschung.'], ['sc_giftmeister', 'Giftmeister', 'poison:poison', '#8fd94a', 'Gifte, die sich ausbreiten.']],
  },
  {
    id: 'druidin', short: 'dr', name: 'Druidin', title: 'Stimme des letzten Hains', role: 'Unterstützung · Natur', color: '#5fbf6a', complexity: 2, resource: ['Essenz', '#5fbf6a'],
    desc: 'Heilt, ruft Bestien und lässt Dornen wachsen. Hält das Duo am Leben, wenn es eng wird.',
    lore: 'Der Flüsterwald spricht noch – leise, verwundet. Sie ist die Einzige, die antwortet.',
    passive: ['Kreislauf', 'Heilung über dem Maximum wird zu einem kurzen Schild.'],
    skills: [['Dornensaat', 'thorn:nature', 'Lässt Dornen aus dem Boden brechen, die Gegner festhalten.', 'nature'], ['Heilkreis', 'heal:nature', 'Erschafft einen Kreis, der Verbündete heilt.', 'nature'], ['Wolfsruf', 'wolf:nature', 'Ruft einen Geisterwolf, der an deiner Seite kämpft.', 'nature']],
    specs: [['dr_natur', 'Natur', 'leaf:nature', '#5fbf6a', 'Dornen, Wurzeln und Gift des Waldes.'], ['dr_bestien', 'Bestien', 'paw:nature', '#d9b36a', 'Wolf, Bär und Rabe als Gefährten.'], ['dr_heilung', 'Heilung', 'heart:holy', '#ffe9a8', 'Die stärksten Heilzauber des Spiels.']],
  },
  {
    id: 'paladin', short: 'pa', name: 'Paladin', title: 'Schild der erloschenen Sonne', role: 'Nahkampf · Beschützer', color: '#ffe9a8', complexity: 1, resource: ['Glaube', '#ffe9a8'],
    desc: 'Schwer gepanzert, mit heiligem Licht. Schützt den Partner und bestraft, wer ihn angreift.',
    lore: 'Sein Orden schwor auf die Sonne. Als sie verschwand, blieb nur der Schwur.',
    passive: ['Unerschütterlich', 'Blockt regelmäßig einen Treffer vollständig.'],
    skills: [['Lichtlanze', 'light_ray:holy', 'Durchbohrt Gegner in einer Linie mit heiligem Licht.', 'holy'], ['Schildwall', 'barrier:holy', 'Errichtet eine Barriere, die Geschosse aufhält.', 'holy'], ['Richtspruch', 'hammer:holy', 'Schmettert den Hammer nieder und betäubt.', 'holy']],
    specs: [['pa_licht', 'Licht', 'sun:holy', '#ffe9a8', 'Heilendes und brennendes Licht.'], ['pa_schutz', 'Schutz', 'shield:holy', '#c9c2b0', 'Barrieren und Auren für das Duo.'], ['pa_vergeltung', 'Vergeltung', 'crit:fire', '#ff7a3c', 'Erlittener Schaden wird zur Waffe.']],
  },
  {
    id: 'nekromant', short: 'ne', name: 'Nekromant', title: 'Hüter der ruhelosen Toten', role: 'Fernkampf · Beschwörer', color: '#6fe3e1', complexity: 3, resource: ['Seelenkraft', '#6fe3e1'],
    desc: 'Befehligt Skelette und Seelen. Verflucht Gegner und nährt sich von ihrem Ende.',
    lore: 'Die Toten finden keinen Weg mehr hinüber. Also gibt er ihnen einen Grund zu bleiben.',
    passive: ['Seelenernte', 'Besiegte Gegner hinterlassen Seelen, die deine Diener stärken.'],
    skills: [['Seelenraub', 'soul:soul', 'Entreißt dem Ziel Lebenskraft und heilt dich.', 'soul'], ['Skelette rufen', 'skeleton:bone', 'Erhebt zwei Skelettkrieger aus dem Boden.', 'shadow'], ['Fluch der Schwäche', 'curse:shadow', 'Verfluchte Gegner verursachen weniger und erleiden mehr Schaden.', 'shadow']],
    specs: [['ne_skelette', 'Skelette', 'skeleton:bone', '#e8dfc8', 'Eine Armee, die niemals müde wird.'], ['ne_seelen', 'Seelen', 'ghost:soul', '#6fe3e1', 'Geister, die heilen und explodieren.'], ['ne_flueche', 'Flüche', 'curse:shadow', '#9a6be0', 'Schwächen, die sich verketten.']],
  },
];

function ability(partial: Partial<AbilityDef> & Pick<AbilityDef, 'id' | 'name' | 'desc' | 'icon' | 'owner' | 'slot'>): AbilityDef {
  return { cooldown: 0, cost: 0, windup: 0.2, recover: 0.2, moveFactor: 0.5, range: 6, targeting: 'enemy', tags: [], anim: 'cast1' as AbilityDef['anim'], params: {}, ...partial };
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '_');
}

/** Register placeholder definitions for every class that the loaded content does not provide. */
export function registerMockClasses(): number {
  let added = 0;
  for (const c of CLASSES) {
    if (DB.classes.has(c.id)) continue;
    const add = (a: AbilityDef): string => {
      if (!DB.abilities.has(a.id)) DB.abilities.add(a);
      return a.id;
    };
    const weapons = CLASS_WEAPONS[c.id];
    const basicAttacks: Record<string, string> = {};
    for (const w of weapons) {
      basicAttacks[w] = add(ability({ id: `${c.short}_basic_${w}`, owner: c.id, slot: 'basic', name: 'Grundangriff', desc: 'Dreiteilige Angriffsfolge; der letzte Treffer ist stärker und erzeugt mehr ' + c.resource[0] + '.', icon: 'slash:physical', weapon: w, range: 2.4, cost: -6 }));
    }
    const skills = c.skills.map(([name, icon, desc, dtype], i) =>
      add(ability({ id: `${c.short}_${slug(name)}`, owner: c.id, slot: 'skill', name, icon, desc, dtype, cooldown: 6 + i * 3, cost: 20 + i * 5, range: 5 + i * 2 })),
    ) as [string, string, string];
    const dash = add(ability({ id: `${c.short}_dash`, owner: c.id, slot: 'dash', name: 'Ausweichen', icon: 'dash', desc: 'Weicht schnell in Bewegungsrichtung aus und ist dabei kurz unverwundbar.', cooldown: 4, charges: 2, range: 5 }));
    const specs = c.specs.map(([id, name, icon, color, desc]) => {
      const ultimate = add(ability({ id: `${id}_ult`, owner: c.id, slot: 'ultimate', spec: id, name: `Zorn: ${name}`, icon, desc: 'Entfesselt die volle Macht dieser Spezialisierung für kurze Zeit.', cooldown: 0, ultCost: 100 }));
      return { id, name, desc, icon, color, tree: id, ultimate } satisfies SpecDef;
    }) as [SpecDef, SpecDef, SpecDef];
    const def: ClassDef = {
      id: c.id,
      name: c.name,
      title: c.title,
      role: c.role,
      desc: c.desc,
      lore: c.lore,
      color: c.color,
      complexity: c.complexity,
      model: c.id,
      resource: { name: c.resource[0], color: c.resource[1], max: 100, regen: 2, startPct: 0.5, onBasicHit: 6, decay: 0 },
      baseStats: { maxHp: 120 },
      perLevel: { maxHp: 12 },
      weapons,
      basicAttacks,
      dash,
      starterSkills: skills,
      specs,
      classTree: `${c.id}_class`,
      modsTree: `${c.id}_mods`,
      passivesTree: `${c.id}_passives`,
      passive: { name: c.passive[0], desc: c.passive[1], bundle: {} },
    };
    DB.classes.add(def);
    added++;
  }
  return added;
}
