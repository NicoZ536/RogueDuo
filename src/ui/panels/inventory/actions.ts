/**
 * Inventory actions: every change goes through ctx.profile.update() with a meta function, reports refusals as
 * toasts and keeps the running session in sync (updateLoadout) when the worn character changed.
 */
import type { AppContext } from '@/app/api';
import {
  SLOT_NAMES,
  claimMailbox,
  equip,
  findItem,
  itemName,
  markSeen,
  queueElixir,
  salvage,
  salvageMany,
  sellItem,
  setLocked,
  setPotion,
  swapSlots,
  unequip,
  unqueueElixir,
} from '@/meta';
import type { ClassId, EquipSlot } from '@/shared/ids';
import { fmtInt } from '../../core/format';
import { equipBlockReason, formatMaterials, materialAmounts, needsConfirm, salvageConfirmText, salvageSummary } from './model';

export class InventoryActions {
  constructor(private readonly ctx: AppContext) {}

  get classId(): ClassId | null {
    return this.ctx.profile.profile.activeClass;
  }

  /** Reason why gear cannot be changed right now, or null. */
  blocked(): string | null {
    return equipBlockReason(this.ctx.game);
  }

  /** Tell the running session about the changed character. */
  syncLoadout(): void {
    const classId = this.classId;
    if (classId && this.ctx.game) this.ctx.game.updateLoadout(this.ctx.profile.buildLoadout(classId));
  }

  private guard(): ClassId | null {
    const classId = this.classId;
    if (!classId) {
      this.ctx.toast('Wähle zuerst eine Klasse.', 'bad');
      return null;
    }
    const reason = this.blocked();
    if (reason) {
      this.ctx.toast(reason, 'bad');
      return null;
    }
    return classId;
  }

  equip(uid: string, slot?: EquipSlot): boolean {
    const classId = this.guard();
    if (!classId) return false;
    let res!: ReturnType<typeof equip>;
    this.ctx.profile.update('inventory', (p) => {
      res = equip(p, classId, uid, slot);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.syncLoadout();
    return true;
  }

  unequip(slot: EquipSlot): boolean {
    const classId = this.guard();
    if (!classId) return false;
    let res!: ReturnType<typeof unequip>;
    this.ctx.profile.update('inventory', (p) => {
      res = unequip(p, classId, slot);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.syncLoadout();
    return true;
  }

  swap(a: EquipSlot, b: EquipSlot): boolean {
    const classId = this.guard();
    if (!classId) return false;
    let res!: ReturnType<typeof swapSlots>;
    this.ctx.profile.update('inventory', (p) => {
      res = swapSlots(p, classId, a, b);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.ctx.toast(`${SLOT_NAMES[a]} und ${SLOT_NAMES[b]} getauscht.`, 'info');
    this.syncLoadout();
    return true;
  }

  toggleLock(uid: string): boolean {
    const loc = findItem(this.ctx.profile.profile, uid);
    if (!loc) return false;
    const lock = !loc.item.locked;
    let res!: ReturnType<typeof setLocked>;
    this.ctx.profile.update('inventory', (p) => {
      res = setLocked(p, uid, lock);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    return true;
  }

  /** Clear the "new" marker of one item (or of the whole stash) without a toast. */
  seen(uid?: string): void {
    const p = this.ctx.profile.profile;
    const any = uid ? !!findItem(p, uid)?.item.isNew : p.inventory.some((it) => it.isNew);
    if (!any) return;
    this.ctx.profile.update('inventory', (profile) => markSeen(profile, uid));
  }

  /** Salvage one item; rare and better (or improved) items ask first. Resolves true when it was salvaged. */
  async salvageOne(uid: string): Promise<boolean> {
    const profile = this.ctx.profile.profile;
    const loc = findItem(profile, uid);
    if (!loc || loc.where !== 'inventory') {
      this.ctx.toast('Der Gegenstand liegt nicht im Inventar.', 'bad');
      return false;
    }
    if (loc.item.locked) {
      this.ctx.toast('Der Gegenstand ist gesperrt. Entsperre ihn, bevor du ihn zerlegst.', 'bad');
      return false;
    }
    if (needsConfirm(loc.item)) {
      const summary = salvageSummary(profile, [uid]);
      const yes = await this.ctx.confirm({ title: `${itemName(loc.item)} zerlegen?`, text: salvageConfirmText(summary), ok: 'Zerlegen', danger: true });
      if (!yes) return false;
    }
    let res!: ReturnType<typeof salvage>;
    this.ctx.profile.update('all', (p) => {
      res = salvage(p, uid);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.ctx.toast(`Zerlegt: ${formatMaterials(materialAmounts(res.materials))}`, 'loot');
    return true;
  }

  /** Mass salvage (multi-select). Locked items are skipped by the meta layer and reported. */
  async salvageSelection(uids: readonly string[]): Promise<boolean> {
    const summary = salvageSummary(this.ctx.profile.profile, uids);
    if (summary.count === 0) {
      this.ctx.toast(summary.locked > 0 ? 'Gesperrte Gegenstände werden nicht zerlegt.' : 'Wähle zuerst Gegenstände aus.', 'info');
      return false;
    }
    const yes = await this.ctx.confirm({
      title: summary.count === 1 ? 'Gegenstand zerlegen?' : `${summary.count} Gegenstände zerlegen?`,
      text: salvageConfirmText(summary),
      ok: 'Zerlegen',
      danger: summary.needsConfirm,
    });
    if (!yes) return false;
    let res!: ReturnType<typeof salvageMany>;
    this.ctx.profile.update('all', (p) => {
      res = salvageMany(p, summary.uids);
    });
    if (res.salvaged === 0) {
      this.ctx.toast('Zum Zerlegen wird die Schmiede benötigt.', 'bad');
      return false;
    }
    const skipped = res.skipped.length ? ` (${res.skipped.length} übersprungen)` : '';
    this.ctx.toast(`${res.salvaged} zerlegt${skipped}: ${formatMaterials(materialAmounts(res.materials))}`, 'loot');
    return true;
  }

  async sell(uid: string): Promise<boolean> {
    const loc = findItem(this.ctx.profile.profile, uid);
    if (!loc || loc.where !== 'inventory') {
      this.ctx.toast('Der Gegenstand liegt nicht im Inventar.', 'bad');
      return false;
    }
    if (loc.item.locked) {
      this.ctx.toast('Der Gegenstand ist gesperrt. Entsperre ihn, bevor du ihn verkaufst.', 'bad');
      return false;
    }
    if (needsConfirm(loc.item)) {
      const yes = await this.ctx.confirm({ title: `${itemName(loc.item)} verkaufen?`, text: 'Der Gegenstand ist danach endgültig fort.', ok: 'Verkaufen', danger: true });
      if (!yes) return false;
    }
    let res!: ReturnType<typeof sellItem>;
    this.ctx.profile.update('all', (p) => {
      res = sellItem(p, uid);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.ctx.toast(`Verkauft für ${fmtInt(res.gold)} Gold.`, 'good');
    return true;
  }

  claimMailbox(): number {
    let moved = 0;
    this.ctx.profile.update('inventory', (p) => {
      moved = claimMailbox(p);
    });
    const left = this.ctx.profile.profile.mailbox?.length ?? 0;
    if (moved === 0) this.ctx.toast('Das Inventar ist voll. Schaffe erst Platz, dann kannst du das Postfach leeren.', 'bad');
    else if (left > 0) this.ctx.toast(`${moved} abgeholt. ${left} warten noch im Postfach – das Inventar ist voll.`, 'info');
    else this.ctx.toast(moved === 1 ? 'Gegenstand abgeholt.' : `${moved} Gegenstände abgeholt.`, 'good');
    return moved;
  }

  setPotion(potionId: string): boolean {
    const classId = this.guard();
    if (!classId) return false;
    let res!: ReturnType<typeof setPotion>;
    this.ctx.profile.update('character', (p) => {
      res = setPotion(p, classId, potionId);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.syncLoadout();
    return true;
  }

  queueElixir(elixirId: string): boolean {
    let res!: ReturnType<typeof queueElixir>;
    this.ctx.profile.update('resources', (p) => {
      res = queueElixir(p, elixirId);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    this.ctx.toast('Elixier für die nächste Expedition vorbereitet.', 'good');
    return true;
  }

  unqueueElixir(elixirId: string): boolean {
    let res!: ReturnType<typeof unqueueElixir>;
    this.ctx.profile.update('resources', (p) => {
      res = unqueueElixir(p, elixirId);
    });
    if (!res.ok) {
      this.ctx.toast(res.error, 'bad');
      return false;
    }
    return true;
  }
}
