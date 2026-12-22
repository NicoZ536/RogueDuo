/**
 * One quiet line at the bottom, once per player and mechanic: what was just taken away and how to get it back. It
 * never blocks play, never takes a touch and respects the "Tipps" setting (settings.gameplay.hints, `lesson:<id>`).
 */
import { h } from '../core/dom';
import { icon } from '../core/icon';
import type { TipStore } from './actions';
import { ShowCell, TextCell, domStats } from './patch';

export const LESSON_SECONDS = 6;
const MAX_WAITING = 2;

interface Lesson {
  key: string;
  icon: string;
  text: string;
}

/** Two short lines at most: about 80 characters. */
export const LESSONS = {
  skill: { key: 'lesson:denied_skill', icon: 'lock', text: 'Vergessen: Die Fähigkeit kehrt von selbst zurück, wenn die Zeit um ist.' },
  boon: { key: 'lesson:denied_boon', icon: 'lock', text: 'Gestrichen: Der Segen ruht nur. Er wirkt wieder, wenn die Zeit um ist.' },
  soulAct: { key: 'lesson:denied_soul', icon: 'lock', text: 'Gesperrt: Der Seelenakt kommt gleich zurück, eure Seelenenergie bleibt.' },
  cold: { key: 'lesson:cold', icon: 'snowflake', text: 'Kälte: Bei 100 erstarrt ihr. Wärmt euch am Feuer oder bleibt dicht zusammen.' },
  coldSolo: { key: 'lesson:cold', icon: 'snowflake', text: 'Kälte: Bei 100 erstarrst du. Am Feuer wird dir wieder warm.' },
  stagger: { key: 'lesson:stagger', icon: 'stun', text: 'Taumel: Wuchtige Treffer füllen die zweite Leiste. Ist sie voll, ist der Boss wehrlos.' },
} as const satisfies Record<string, Lesson>;

export class LessonNote {
  private readonly iconHost = h('span.rdh-lesson__icon');
  private readonly textEl = h('span.rdh-lesson__text');
  readonly el = h('div.rdh-lesson', { hidden: true, role: 'status' }, this.iconHost, this.textEl);
  private readonly cShow = new ShowCell(this.el);
  private readonly cText = new TextCell(this.textEl);
  private readonly waiting: Lesson[] = [];
  private t = 0;

  constructor(private readonly tips: TipStore | null) {}

  get visible(): boolean {
    return this.cShow.visible;
  }

  offer(l: Lesson): void {
    const tips = this.tips;
    if (!tips || tips.enabled?.() === false || tips.seen(l.key)) return;
    for (let i = 0; i < this.waiting.length; i++) if ((this.waiting[i] as Lesson).key === l.key) return;
    if (this.waiting.length < MAX_WAITING) this.waiting.push(l);
  }

  /** `quiet`: another line has the same place (prompt, downed) – the lesson waits. */
  update(dt: number, quiet: boolean): void {
    if (this.t > 0) {
      this.t -= dt;
      this.cShow.set(!quiet);
      if (this.t > 0) return;
      this.cShow.set(false);
    }
    if (quiet || this.waiting.length === 0) return;
    const l = this.waiting.shift() as Lesson;
    this.tips?.mark(l.key);
    this.iconHost.replaceChildren(icon(l.icon, 14));
    this.cText.set(l.text);
    domStats.writes++;
    this.t = LESSON_SECONDS;
    this.cShow.set(true);
  }
}
