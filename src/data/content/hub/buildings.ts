/**
 * The seven buildings of the Letzte Zuflucht, five levels each. NPC ids per docs/CONTENT_IDS.md.
 * Story gates use the flag conventions `exp_<id>_done` and `seal_<n>_restored`.
 *
 * Level bundles are CUMULATIVE: every reached level contributes its bundle (the values below are increments;
 * the level descriptions state the resulting totals).
 */
import { DB } from '../../registry';
import type { HubBuildingDef, StatMod } from '../../types';
import { FEATURE as F } from './config';

const add = (stat: StatMod['stat'], value: number): StatMod => ({ stat, op: 'add', value });

const buildings: HubBuildingDef[] = [
  {
    id: 'smith', name: 'Schmiede', npc: 'npc_brannok', icon: 'anvil',
    desc: 'Brannok zerlegt, schmiedet, wertet auf und verzaubert. Mit jeder Ausbaustufe wagt er sich an feinere Arbeit.',
    levels: [
      { level: 1, name: 'Kalte Esse', desc: 'Zerlegen, einfache Schmiedearbeiten und Aufwerten bis +3.', cost: { gold: 0, materials: {} },
        unlocks: [F.SMITH_SALVAGE, F.SMITH_CRAFT, `${F.SMITH_UPGRADE}.3`] },
      { level: 2, name: 'Glühende Esse', desc: 'Aufwerten bis +5, Verzauberungen und seltene Ausrüstung.', cost: { gold: 500, materials: { mat_eisenschrott: 25, mat_fw_fluesterholz: 10 } },
        unlocks: [`${F.SMITH_UPGRADE}.5`, F.SMITH_ENCHANT], bundle: { stats: [add('armor', 5)] } },
      { level: 3, name: 'Runenschmiede', desc: 'Aufwerten bis +7, Waffenmods und Schmuck.', cost: { gold: 1800, materials: { mat_runenstaub: 25, mat_al_gluterz: 10 } }, requiresFlag: 'seal_1_restored',
        unlocks: [`${F.SMITH_UPGRADE}.7`, F.SMITH_WEAPONMODS], bundle: { stats: [add('armor', 5)] } },
      { level: 4, name: 'Meisterschmiede', desc: 'Aufwerten bis +9, zweiter Waffenmod-Platz, epische Ausrüstung und +25 % Material beim Zerlegen.', cost: { gold: 5000, materials: { mat_seelenessenz: 20, mat_vr_korallenstahl: 12 }, soulShards: 60 }, requiresFlag: 'seal_3_restored',
        unlocks: [`${F.SMITH_UPGRADE}.9`, `${F.SMITH_WEAPONMODS}.2`, F.SMITH_SALVAGE_BONUS], bundle: { stats: [add('armor', 6)] } },
      { level: 5, name: 'Sonnenesse', desc: 'Aufwerten bis +10 und legendäre Meisterstücke.', cost: { gold: 12000, materials: { mat_schattenkristall: 10, mat_sonnenfunke: 2, mat_vw_skarabaeenpanzer: 10 }, soulShards: 160 }, requiresFlag: 'seal_5_restored',
        unlocks: [`${F.SMITH_UPGRADE}.10`, F.SMITH_CRAFT_LEGENDARY], bundle: { stats: [add('armor', 8)] } },
    ],
  },
  {
    id: 'alchemist', name: 'Alchemielabor', npc: 'npc_ysolde', icon: 'cauldron',
    desc: 'Ysolde braut Tränke, Elixiere für die nächste Expedition und beschriftet Schriftrollen.',
    levels: [
      { level: 1, name: 'Kräuterküche', desc: 'Neue Tränke brauen.', cost: { gold: 150, materials: { mat_heilkraut: 8 } },
        unlocks: [F.ALCH_POTIONS] },
      { level: 2, name: 'Destille', desc: 'Elixiere: ein Elixier pro Expedition.', cost: { gold: 600, materials: { mat_heilkraut: 20, mat_fw_gluehspore: 8 } }, requiresFlag: 'exp_fw_exp1_done',
        unlocks: [F.ALCH_ELIXIRS, `${F.ALCH_ELIXIRS}.1`], bundle: { stats: [add('potionPower', 0.05)] } },
      { level: 3, name: 'Laboratorium', desc: 'Schriftrollen und ein zweites Elixier pro Expedition.', cost: { gold: 2000, materials: { mat_nachtpilz: 15, mat_al_obsidiansplitter: 12 } }, requiresFlag: 'seal_1_restored',
        unlocks: [F.ALCH_SCROLLS, `${F.ALCH_ELIXIRS}.2`], bundle: { stats: [add('potionPower', 0.05)] } },
      { level: 4, name: 'Transmutationskammer', desc: 'Materialien umwandeln und mächtige Elixiere.', cost: { gold: 5000, materials: { mat_geisterwasser: 10, mat_vr_tiefenperle: 15 }, soulShards: 50 }, requiresFlag: 'seal_3_restored',
        unlocks: [F.ALCH_TRANSMUTE], bundle: { stats: [add('potionPower', 0.05)] } },
      { level: 5, name: 'Großes Werk', desc: 'Drei Elixiere pro Expedition, +1 Trankladung für beide Spieler.', cost: { gold: 11000, materials: { mat_geisterwasser: 20, mat_ab_rissgewebe: 8, mat_schattenkristall: 6 }, soulShards: 150 }, requiresFlag: 'seal_5_restored',
        unlocks: [`${F.ALCH_ELIXIRS}.3`], bundle: { stats: [add('potionPower', 0.05), add('potionCharges', 1)] } },
    ],
  },
  {
    id: 'artifact', name: 'Artefaktkammer', npc: 'npc_orrin', icon: 'relic',
    desc: 'Orrin identifiziert unbekannte Artefakte, verstärkt sie und fügt aus Splittern neue.',
    levels: [
      { level: 1, name: 'Studierstube', desc: 'Artefakte identifizieren und auf Stufe 1 verstärken.', cost: { gold: 300, materials: { mat_runenstaub: 6 } }, requiresFlag: 'exp_fw_exp1_done',
        unlocks: [F.ART_IDENTIFY, `${F.ART_UPGRADE}.1`] },
      { level: 2, name: 'Reliktwerkstatt', desc: 'Artefakte fügen, Verstärkung bis Stufe 2.', cost: { gold: 900, materials: { mat_reliktsplitter: 4, mat_fw_gluehspore: 10 } }, requiresFlag: 'exp_fw_exp3_done',
        unlocks: [F.ART_CRAFT, `${F.ART_UPGRADE}.2`], bundle: { stats: [add('magicFind', 0.03)] } },
      { level: 3, name: 'Resonanzkammer', desc: 'Zeigt Resonanzen zwischen Artefakten, Verstärkung bis Stufe 3.', cost: { gold: 2500, materials: { mat_reliktsplitter: 10, mat_vr_tiefenperle: 12 } }, requiresFlag: 'seal_2_restored',
        unlocks: [F.ART_RESONANCE, `${F.ART_UPGRADE}.3`], bundle: { stats: [add('magicFind', 0.03)] } },
      { level: 4, name: 'Siegelarchiv', desc: 'Verstärkung bis Stufe 4.', cost: { gold: 6000, materials: { mat_reliktsplitter: 18, mat_fk_wyrmschuppe: 8 }, soulShards: 70 }, requiresFlag: 'seal_4_restored',
        unlocks: [`${F.ART_UPGRADE}.4`], bundle: { stats: [add('magicFind', 0.03)] } },
      { level: 5, name: 'Kammer der Krone', desc: 'Verstärkung bis Stufe 5 und legendäre Artefakte.', cost: { gold: 13000, materials: { mat_reliktsplitter: 30, mat_ab_leerensplitter: 12, mat_sonnenfunke: 2 }, soulShards: 180 }, requiresFlag: 'seal_6_restored',
        unlocks: [`${F.ART_UPGRADE}.5`, F.ART_CRAFT_LEGENDARY], bundle: { stats: [add('magicFind', 0.03)] } },
    ],
  },
  {
    id: 'library', name: 'Bibliothek', npc: 'npc_selma', icon: 'library',
    desc: 'Archivarin Selma ordnet Dokumente, Erinnerungen und Bossakten. Wissen macht euch beide klüger – und schneller erfahren.',
    levels: [
      { level: 1, name: 'Lesepult', desc: 'Gefundene Dokumente und Erinnerungen nachlesen.', cost: { gold: 0, materials: {} },
        unlocks: [F.LIB_LORE] },
      { level: 2, name: 'Bestiarium', desc: 'Bestiarium mit Kill-Zählern. +3 % Erfahrung.', cost: { gold: 400, materials: { mat_fw_fluesterholz: 15 } },
        unlocks: [F.LIB_BESTIARY], bundle: { stats: [add('xpGain', 0.03)] } },
      { level: 3, name: 'Archiv der Schwächen', desc: 'Schwächen-Hinweise im Bestiarium, Zwischensequenzen erneut ansehen. +6 % Erfahrung.', cost: { gold: 1500, materials: { mat_runenstaub: 20, mat_al_obsidiansplitter: 10 } }, requiresFlag: 'seal_1_restored',
        unlocks: [F.LIB_WEAKNESSES, F.LIB_CUTSCENES], bundle: { stats: [add('xpGain', 0.03)] } },
      { level: 4, name: 'Saal der Bossakten', desc: 'Bossakten mit Phasen und Angriffsmustern. +9 % Erfahrung.', cost: { gold: 4000, materials: { mat_seelenessenz: 12, mat_vw_sonnenglas: 10 }, soulShards: 40 }, requiresFlag: 'seal_3_restored',
        unlocks: [F.LIB_BOSSFILES], bundle: { stats: [add('xpGain', 0.03)] } },
      { level: 5, name: 'Verbotener Flügel', desc: 'Schriften der Ewigen Finsternis. +12 % Erfahrung.', cost: { gold: 9000, materials: { mat_fi_schattenseide: 10, mat_schattenkristall: 6 }, soulShards: 120 }, requiresFlag: 'seal_6_restored',
        unlocks: [F.LIB_NGPLUS], bundle: { stats: [add('xpGain', 0.03)] } },
    ],
  },
  {
    id: 'training', name: 'Trainingshalle', npc: 'npc_reva', icon: 'training',
    desc: 'Bei Reva testet ihr Builds an Puppen, Gegnern und später sogar an Boss-Nachbildungen.',
    levels: [
      { level: 1, name: 'Strohpuppen', desc: 'Trainingspuppe und Talente zurücksetzen.', cost: { gold: 0, materials: {} },
        unlocks: [F.TRAIN_DUMMY] },
      { level: 2, name: 'Übungsplatz', desc: 'Schadensmesser und ein dritter Build-Speicherplatz.', cost: { gold: 400, materials: { mat_fw_fluesterholz: 12, mat_eisenschrott: 20 } },
        unlocks: [F.TRAIN_DPS, `${F.TRAIN_BUILDS}.3`] },
      { level: 3, name: 'Kampfgrube', desc: 'Normale Gegner beschwören, vierter Build-Speicherplatz. +2 % Schaden.', cost: { gold: 1500, materials: { mat_runenstaub: 15, mat_al_gluterz: 8 } }, requiresFlag: 'seal_1_restored',
        unlocks: [F.TRAIN_ENEMIES, `${F.TRAIN_BUILDS}.4`], bundle: { stats: [add('power', 0.02)] } },
      { level: 4, name: 'Arena', desc: 'Elitegegner mit wählbaren Affixen. +4 % Schaden.', cost: { gold: 4500, materials: { mat_seelenessenz: 14, mat_fk_ewigeis: 10 }, soulShards: 50 }, requiresFlag: 'seal_3_restored',
        unlocks: [F.TRAIN_ELITES], bundle: { stats: [add('power', 0.02)] } },
      { level: 5, name: 'Halle der Echos', desc: 'Besiegte Bosse als Übungsgegner, sechs Build-Speicherplätze. +6 % Schaden.', cost: { gold: 10000, materials: { mat_schattenkristall: 8, mat_ab_rissgewebe: 8 }, soulShards: 140 }, requiresFlag: 'seal_5_restored',
        unlocks: [F.TRAIN_BOSSES, `${F.TRAIN_BUILDS}.6`], bundle: { stats: [add('power', 0.02)] } },
    ],
  },
  {
    id: 'portal', name: 'Expeditionsportal', npc: 'npc_ilm', icon: 'portal',
    desc: 'Torwächter Ilm hält das Portal offen. Je stabiler es wird, desto mehr Risiko – und Rückhalt – erlaubt es.',
    levels: [
      { level: 1, name: 'Flackerndes Tor', desc: 'Story-Expeditionen.', cost: { gold: 0, materials: {} },
        unlocks: [F.PORTAL_STORY] },
      { level: 2, name: 'Gefestigtes Tor', desc: 'Freie Expeditionen in abgeschlossenen Gebieten und ein zusätzlicher Modifikator-Platz.', cost: { gold: 700, materials: { mat_runenstaub: 10, mat_fw_gluehspore: 10 } }, requiresFlag: 'exp_fw_exp3_done',
        unlocks: [F.PORTAL_FREE, `${F.PORTAL_MODIFIERS}.1`] },
      { level: 3, name: 'Seelentor', desc: 'Dritter Seelenfunke pro Expedition und zweiter Modifikator-Platz. +10 % Wiederbelebungstempo.', cost: { gold: 2500, materials: { mat_seelenessenz: 10, mat_vr_korallenstahl: 8 } }, requiresFlag: 'seal_2_restored',
        unlocks: [`${F.PORTAL_SPARKS}.3`, `${F.PORTAL_MODIFIERS}.2`], bundle: { stats: [add('reviveSpeed', 0.1)] } },
      { level: 4, name: 'Weltentor', desc: 'Expeditions-Seed wählbar und dritter Modifikator-Platz. +20 % Wiederbelebungstempo.', cost: { gold: 6000, materials: { mat_seelenessenz: 18, mat_vw_sonnenglas: 12 }, soulShards: 80 }, requiresFlag: 'seal_4_restored',
        unlocks: [F.PORTAL_SEED, `${F.PORTAL_MODIFIERS}.3`], bundle: { stats: [add('reviveSpeed', 0.1)] } },
      { level: 5, name: 'Tor der Finsternis', desc: 'Vierter Seelenfunke pro Expedition. +30 % Wiederbelebungstempo und +5 % Seelenenergie-Gewinn.', cost: { gold: 14000, materials: { mat_fi_seelenasche: 6, mat_finsterniskern: 1, mat_schattenkristall: 8 }, soulShards: 200 }, requiresFlag: 'ngplus_unlocked',
        unlocks: [`${F.PORTAL_SPARKS}.4`], bundle: { stats: [add('reviveSpeed', 0.1), add('soulGain', 0.05)] } },
    ],
  },
  {
    id: 'trophy', name: 'Trophäenhalle', npc: 'npc_fenn', icon: 'trophy',
    desc: 'Chronist Fenn hält eure Taten fest. Ruhm zieht Glück an – und Auftraggeber.',
    levels: [
      { level: 1, name: 'Leere Halle', desc: 'Boss-Trophäen und Erfolge ausstellen.', cost: { gold: 250, materials: { mat_fw_fluesterholz: 10 } }, requiresFlag: 'exp_fw_exp3_done',
        unlocks: [F.TROPHY_HALL] },
      { level: 2, name: 'Chronik', desc: 'Statistiken und kosmetische Belohnungen. +5 % Goldfund.', cost: { gold: 900, materials: { mat_runenstaub: 12, mat_al_obsidiansplitter: 10 } }, requiresFlag: 'seal_1_restored',
        unlocks: [F.TROPHY_STATS, F.TROPHY_COSMETICS], bundle: { stats: [add('goldFind', 0.05)] } },
      { level: 3, name: 'Kopfgeldbrett', desc: 'Wiederholbare Kopfgeldaufträge. +10 % Goldfund.', cost: { gold: 2800, materials: { mat_seelenessenz: 10, mat_vr_tiefenperle: 10 } }, requiresFlag: 'seal_2_restored',
        unlocks: [F.TROPHY_BOUNTIES], bundle: { stats: [add('goldFind', 0.05)] } },
      { level: 4, name: 'Ruhmeshalle', desc: 'Titel für eure Charaktere. +15 % Goldfund und +3 % Magiefund.', cost: { gold: 6500, materials: { mat_seelenessenz: 18, mat_vw_skarabaeenpanzer: 8 }, soulShards: 60 }, requiresFlag: 'seal_4_restored',
        unlocks: [F.TROPHY_TITLES], bundle: { stats: [add('goldFind', 0.05), add('magicFind', 0.03)] } },
      { level: 5, name: 'Halle der Ewigkeit', desc: 'Trophäen der Ewigen Finsternis. +20 % Goldfund und +6 % Magiefund.', cost: { gold: 13000, materials: { mat_fi_schattenseide: 12, mat_sonnenfunke: 2 }, soulShards: 180 }, requiresFlag: 'seal_7_restored',
        unlocks: [F.TROPHY_NGPLUS], bundle: { stats: [add('goldFind', 0.05), add('magicFind', 0.03)] } },
    ],
  },
];

DB.hubBuildings.addAll(buildings);
