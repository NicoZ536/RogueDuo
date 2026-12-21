/**
 * Content-derived part of the audio catalogue: abilities, enemies, bosses, statuses, synergies, soul acts,
 * cutscenes, dialog / lore voice lines. Works with whatever is registered in DB at call time.
 */
import { DB, isBossDef } from '../data/registry';
import type { AbilityDef, BossDef, CutsceneDef, DialogLine, EnemyDef } from '../data/types';
import { clip, DTYPE_NAMES, DTYPE_SOUND, EMOTION_NAMES, ENEMY_CATEGORY_NAMES, STATUS_KIND_NAMES } from './briefs';
import type { CatalogBuilder } from './catalog';
import {
  abilityCastId,
  bossPhaseFallbackId,
  bossPhaseMusicId,
  castFallbackId,
  deathTierId,
  enemyAggroId,
  enemyDeathId,
  envSfxId,
  hitSfxId,
  SFX,
  soulActSfxId,
  statusKindSfxId,
  statusSfxId,
  synergySfxId,
} from './conventions';

const SLOT_NAMES: Record<string, string> = { basic: 'Grundangriff', skill: 'Fertigkeit', dash: 'Ausweichen', ultimate: 'Ultimative Fähigkeit' };

function ownerName(ab: AbilityDef): string {
  if (ab.owner === 'enemy') return 'Gegnerfähigkeit';
  if (ab.owner === 'shared') return 'allgemeine Fähigkeit';
  return DB.classes.find(ab.owner)?.name ?? ab.owner;
}

function regionName(id: string): string {
  return id === 'any' ? 'alle Gebiete' : (DB.regions.find(id)?.name ?? id);
}

function collectAbilities(b: CatalogBuilder): void {
  for (const ab of DB.abilities.all()) {
    const slot = SLOT_NAMES[ab.slot] ?? ab.slot;
    const dtype = ab.dtype ? `Schadensart ${DTYPE_NAMES[ab.dtype]} (${DTYPE_SOUND[ab.dtype]})` : 'ohne Schadensart';
    const user = `${ab.name} (${ownerName(ab)})`;
    const len = ab.slot === 'ultimate' ? '0,8–1,5 s, groß und unverwechselbar' : ab.slot === 'basic' ? '0,15–0,3 s, 3 Variationen (wird sehr oft gespielt)' : '0,3–0,7 s, 2 Variationen';
    b.add(abilityCastId(ab), `Wirken von „${ab.name}“ — ${slot}, ${ownerName(ab)}; ${dtype}. ${clip(ab.desc)} Länge ${len}.`, {
      fallback: castFallbackId(ab),
      source: `ability:${ab.id}.cast`,
      user,
    });
    if (ab.audio?.impact) {
      b.add(ab.audio.impact, `Einschlag / Treffer von „${ab.name}“ (${ownerName(ab)}); ${dtype}. ${clip(ab.desc, 110)} 0,2–0,5 s, 2–3 Variationen.`, {
        fallback: ab.dtype ? hitSfxId(ab.dtype, false) : SFX.hit,
        source: `ability:${ab.id}.impact`,
        user,
      });
    }
  }
}

function enemyLabel(en: EnemyDef | BossDef): string {
  const cat = ENEMY_CATEGORY_NAMES[en.category] ?? en.category;
  return `„${en.name}“ (${cat}, ${regionName(en.region)})`;
}

function collectEnemies(b: CatalogBuilder): void {
  for (const en of DB.enemies.all()) {
    const label = enemyLabel(en);
    const boss = isBossDef(en);
    const big = boss || en.category === 'miniboss' || en.category === 'boss';
    const about = clip(en.desc, 140);
    b.add(enemyAggroId(en), `Kampfschrei / Erscheinen von ${label}. ${about} 0,4–0,8 s${big ? ', mächtig und raumfüllend' : ', 2 Variationen'}.`, {
      fallback: SFX.enemyAggro,
      source: `enemy:${en.id}.aggro`,
      user: en.name,
    });
    b.add(enemyDeathId(en), `Tod von ${label}. ${about} ${big ? '2–3,5 s, endgültig und groß' : '0,4–0,8 s, 2 Variationen'}.`, {
      fallback: deathTierId(false, big),
      source: `enemy:${en.id}.death`,
      user: en.name,
    });
    if (en.audio?.hit) {
      b.add(en.audio.hit, `Materialklang, wenn ${label} getroffen wird (zusätzliche Schicht unter dem Waffentreffer): Körperbeschaffenheit hörbar machen. 0,15–0,25 s, 3 Variationen.`, {
        fallback: SFX.hit,
        source: `enemy:${en.id}.hit`,
        user: en.name,
      });
    }
    for (const atk of en.attacks) {
      if (!atk.audio) continue;
      b.add(atk.audio, `Angriff „${atk.name ?? atk.id}“ von ${label}: Muster „${atk.pattern}“, Schadensart ${DTYPE_NAMES[atk.dtype] ?? atk.dtype} (${DTYPE_SOUND[atk.dtype] ?? ''}). Setzt beim Ausholen ein (Vorwarnzeit ${atk.windup.toFixed(1)} s) — der Klang soll den Angriff lesbar ankündigen. 0,3–1 s.`, {
        fallback: SFX.enemyAttack,
        source: `enemy:${en.id}.attack.${atk.id}`,
        user: `${en.name}: ${atk.name ?? atk.id}`,
      });
    }
    if (boss) collectBoss(b, en);
  }
}

function collectBoss(b: CatalogBuilder, boss: BossDef): void {
  const n = boss.phases.length;
  for (let i = 0; i < n; i++) {
    const ph = boss.phases[i];
    const mood = i === 0 ? 'Eröffnung: bedrohlich, mit Raum für Steigerung' : i === n - 1 ? 'Finale: höchste Intensität' : 'Steigerung gegenüber der vorherigen Phase';
    b.add(
      bossPhaseMusicId(boss.id, i, boss),
      `Bossmusik „${boss.name}“ (${boss.title}), Phase ${i + 1} von ${n}: „${ph.name}“. ${mood}. ${clip(boss.desc, 180)} Gleiche Tonart und verwandtes Tempo über alle Phasen (Überblendung beim Phasenwechsel). Nahtlose Schleife, 60–90 s.`,
      { category: 'music', fallback: bossPhaseFallbackId(i), source: `boss:${boss.id}.phase${i + 1}`, loop: true },
    );
    if (ph.arenaState) {
      b.add(envSfxId(ph.arenaState), `Arena verändert sich in Phase ${i + 1} („${ph.name}“) von „${boss.name}“: Zustand „${ph.arenaState}“. Großer, raumfüllender Übergang, 1,5–2,5 s.`, {
        fallback: SFX.envChange,
        source: `boss:${boss.id}.arena`,
      });
    }
  }
}

function collectStatuses(b: CatalogBuilder): void {
  for (const st of DB.statuses.all()) {
    const kind = STATUS_KIND_NAMES[st.kind] ?? st.kind;
    b.add(statusSfxId(st), `Statuseffekt „${st.name}“ (${kind}) wird angewendet: ${clip(st.desc, 130)} Kurzer, eindeutiger Akzent, 0,25–0,4 s.`, {
      fallback: statusKindSfxId(st.kind),
      source: `status:${st.id}`,
      user: st.name,
    });
  }
}

function collectCoopContent(b: CatalogBuilder): void {
  for (const sy of DB.synergies.all()) {
    b.add(synergySfxId(sy), `Koop-Synergie „${sy.name}“: ${clip(sy.desc, 150)} Zwei Elemente verschmelzen hörbar zu etwas Größerem; belohnender, unverwechselbarer Akzent, 0,8–1,2 s.`, {
      fallback: SFX.synergy,
      source: `synergy:${sy.id}`,
      user: sy.name,
    });
  }
  for (const sa of DB.soulActs.all()) {
    b.add(soulActSfxId(sa), `Seelenakt „${sa.name}“: ${clip(sa.desc, 150)} Gemeinsame Seelenenergie entlädt sich, hohl-gläsern und groß, 0,8–1,5 s.`, {
      fallback: SFX.soulAct,
      source: `soulAct:${sa.id}`,
      user: sa.name,
    });
  }
}

interface Speaker {
  name: string;
  profile: string;
}

function speakerOf(id: string): Speaker {
  if (id === 'narrator') return { name: 'Erzähler', profile: 'narrator' };
  if (id === 'p1' || id === 'p2') {
    // the line is spoken by a player character: the voice depends on the chosen class (ClassDef.voiceProfile)
    return { name: id === 'p1' ? 'Spielerfigur 1' : 'Spielerfigur 2', profile: `player (${id}; klassenabhängig, siehe ClassDef.voiceProfile)` };
  }
  const npc = DB.npcs.find(id);
  if (npc) return { name: npc.name, profile: npc.voiceProfile || npc.id };
  const en = DB.enemies.find(id);
  if (en) return { name: en.name, profile: (isBossDef(en) && en.voiceProfile) || en.id };
  const cls = DB.classes.find(id);
  if (cls) return { name: cls.name, profile: cls.voiceProfile ?? cls.id };
  return { name: id, profile: id };
}

function addVoice(b: CatalogBuilder, voice: string | undefined, speakerId: string, text: string, where: string, source: string, emotion?: DialogLine['emotion']): void {
  if (!voice) return;
  const sp = speakerOf(speakerId);
  const emo = emotion && emotion !== 'neutral' ? ` Emotion: ${EMOTION_NAMES[emotion] ?? emotion}.` : '';
  b.add(voice, `Sprachaufnahme — ${sp.name}, ${where}.${emo} Trocken aufgenommen (kein Raumhall), Deutsch.`, {
    category: 'voice',
    source,
    text,
    voiceProfile: sp.profile,
    loop: false,
    note: `Auch verwendet: ${where}.${emo}`,
  });
}

function collectCutscene(b: CatalogBuilder, cs: CutsceneDef): void {
  let line = 0;
  for (const step of cs.steps) {
    const source = `cutscene:${cs.id}`;
    if (step.t === 'music') {
      const ambient = step.id.startsWith('ambient_');
      b.add(step.id, ambient ? `Umgebungsbett, das in der Zwischensequenz „${cs.name}“ gesetzt wird. Nahtlose Schleife, 30–60 s.` : `Musikeinsatz in der Zwischensequenz „${cs.name}“ (läuft danach weiter, bis der Raum oder die Bossphase wechselt). Nahtlose Schleife, falls nicht als einmaliger Einsatz gedacht.`, { source });
    } else if (step.t === 'sfx') {
      b.add(step.id, `Geräusch in der Zwischensequenz „${cs.name}“ (inszenierter Einzelmoment, darf länger und filmischer sein als Kampfgeräusche).`, { source, user: cs.name });
    } else if (step.t === 'env') {
      b.add(envSfxId(step.change), `Umgebungsveränderung „${step.change}“ in der Zwischensequenz „${cs.name}“: großer, raumfüllender Übergang, 1,5–3 s.`, { fallback: SFX.envChange, source, user: cs.name });
    } else if (step.t === 'line') {
      line++;
      addVoice(b, step.voice, step.speaker, step.text, `Zwischensequenz „${cs.name}“, Zeile ${line}`, source);
    }
  }
}

function collectStory(b: CatalogBuilder): void {
  for (const cs of DB.cutscenes.all()) collectCutscene(b, cs);
  for (const dlg of DB.dialogs.all()) {
    for (let i = 0; i < dlg.lines.length; i++) {
      const l = dlg.lines[i];
      addVoice(b, l.voice, l.speaker, l.text, `Dialog „${dlg.id}“, Zeile ${i + 1} von ${dlg.lines.length}`, `dialog:${dlg.id}`, l.emotion);
    }
  }
  for (const lore of DB.lore.all()) {
    if (!lore.voice) continue;
    b.add(lore.voice, `Vorgelesener Lore-Eintrag „${lore.title}“ (${lore.category}). Ruhig, erzählend, trocken aufgenommen, Deutsch.`, {
      category: 'voice',
      source: `lore:${lore.id}`,
      text: lore.text,
      voiceProfile: 'narrator',
      loop: false,
    });
  }
}

export function collectContentAudio(b: CatalogBuilder): void {
  collectAbilities(b);
  collectEnemies(b);
  collectStatuses(b);
  collectCoopContent(b);
  collectStory(b);
}
