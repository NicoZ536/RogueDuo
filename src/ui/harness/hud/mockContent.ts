/**
 * HARNESS ONLY — placeholder definitions for content categories that the HUD scenes need but that may not be
 * authored yet (boons, exits, a dialog with choices, a cutscene, an event). Real definitions always win: an id is
 * only added when the category has no usable entry. Never imported by product code.
 */
import { DB } from '@/data/registry';
import type { BoonDef, CutsceneDef, DialogDef, EventRoomDef, InteractableDef } from '@/data/types';

export interface HudContent {
  boons: [string, string, string];
  exit: string;
  dialog: string;
  cutscene: string;
  event: string;
}

export function ensureHudContent(): HudContent {
  if (DB.boons.size < 3) {
    const boons: BoonDef[] = [
      { id: 'hud_boon_glut', name: 'Glutherz', desc: 'Deine Treffer entzünden Gegner für 4 s. Brennende Gegner erleiden 12 % mehr Schaden.', icon: 'flame:fire', rarity: 'rare', bundle: {}, duoWith: 'hud_boon_sturm' },
      { id: 'hud_boon_sturm', name: 'Sturmrufer', desc: 'Jeder vierte Angriff entlädt einen Kettenblitz auf bis zu 3 Gegner.', icon: 'chain_lightning:lightning', rarity: 'epic', bundle: {}, duoWith: 'hud_boon_glut' },
      { id: 'hud_boon_mond', name: 'Blasser Mond', desc: 'Nach dem Ausweichen bist du 1,5 s lang getarnt und dein nächster Treffer ist kritisch.', icon: 'moon:shadow', rarity: 'legendary', bundle: {} },
    ];
    for (const b of boons) if (!DB.boons.has(b.id)) DB.boons.add(b);
  }
  let exit = DB.interactables.all().find((i) => i.kind === 'exit');
  if (!exit) {
    exit = DB.interactables.add({ id: 'hud_exit', kind: 'exit', name: 'Durchgang', prompt: 'Weitergehen', visual: 'door', radius: 0.8, range: 2 } satisfies InteractableDef);
  }
  const speakerKnown = (id: string): boolean => id === 'p1' || id === 'p2' || DB.npcs.has(id);
  const usable = (d: DialogDef): boolean => !!d.choices && d.choices.length >= 2 && d.choices.length <= 3 && d.lines.length >= 2 && d.choices.every((c) => !c.requiresFlag) && speakerKnown(d.lines[d.lines.length - 1]!.speaker) && speakerKnown(d.lines[0]!.speaker);
  let dialog = DB.dialogs.all().find((d) => usable(d) && d.choices!.some((c) => c.consequence)) ?? DB.dialogs.all().find(usable) ?? DB.dialogs.find('hud_dialog');
  if (!dialog) {
    dialog = DB.dialogs.add({
      id: 'hud_dialog',
      lines: [
        { speaker: 'p2', text: 'Am Rand des Lagers wartet jemand mit einer Laterne, deren Licht nicht flackert.' },
        { speaker: 'p1', text: 'Du kennst den Weg durch den Wald. Was verlangst du dafür?' },
        { speaker: 'p2', text: 'Nichts, was ihr nicht längst verloren habt. Nur eine Entscheidung.', emotion: 'whisper' },
      ],
      choices: [
        { text: 'Wir folgen dem Licht.', consequence: 'Der Wald wird sich daran erinnern.' },
        { text: 'Wir gehen unseren eigenen Weg.' },
      ],
    } satisfies DialogDef);
  }
  let cutscene = DB.cutscenes.find('cs_fw_exp1_intro') ?? DB.cutscenes.find('hud_cutscene') ?? DB.cutscenes.all()[0];
  if (!cutscene) {
    cutscene = DB.cutscenes.add({
      id: 'hud_cutscene',
      name: 'Der Saum des Waldes',
      skippable: true,
      steps: [
        { t: 'letterbox', on: true },
        { t: 'fade', to: 'black', dur: 0 },
        { t: 'fade', to: 'clear', dur: 1.5 },
        { t: 'camera', to: { tag: 'center' }, zoom: 0.8, dur: 2 },
        { t: 'title', text: 'Kapitel I – Der Flüsterwald', sub: 'Was die Blätter sagen', dur: 4 },
        { t: 'line', speaker: 'p1', text: 'Hörst du das?', dur: 2.5 },
        { t: 'line', speaker: 'p2', text: 'Blätter. Nur Blätter.', dur: 2.5 },
        { t: 'letterbox', on: false },
      ],
    } satisfies CutsceneDef);
  }
  let event = DB.events.all().find((e) => e.options.length === 3) ?? DB.events.all()[0];
  if (!event) {
    event = DB.events.add({
      id: 'hud_event',
      name: 'Der schwebende Altar',
      text: 'Über einem Riss im Boden schwebt ein Altar aus schwarzem Kristall. Etwas darin atmet.',
      staging: 'altar',
      options: [
        { text: 'Eine Opfergabe darbringen', requiresGold: 150, outcomes: [{ weight: 1, text: 'Der Kristall nimmt das Gold und gibt Wärme zurück.' }] },
        { text: 'Den Altar berühren', outcomes: [{ weight: 1, text: 'Kälte fährt dir in die Hand.' }] },
        { text: 'Weitergehen', outcomes: [{ weight: 1, text: 'Ihr lasst den Altar hinter euch.' }] },
      ],
    } satisfies EventRoomDef);
  }
  const b = DB.boons.all();
  const duo = b.find((x) => x.duoWith) ?? b[0];
  const picks = [duo, ...b.filter((x) => x !== duo)].slice(0, 3).map((x) => (x ? x.id : ''));
  return { boons: [picks[0] ?? '', picks[1] ?? '', picks[2] ?? ''], exit: exit.id, dialog: dialog.id, cutscene: cutscene.id, event: event.id };
}
