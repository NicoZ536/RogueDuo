/**
 * Which props of the current room still stand. Both sides keep this list from the same events: the host sends it
 * along when the guest comes back in the middle of a room, the guest predicts its own movement with it.
 */
import { DB } from '../../data/registry';
import { EntKind, type PropInst, type RoomLayout, type SimEvent, type Snapshot } from '../../sim/api';

export class RoomProps {
  /** Entity ids of destroyed props (RoomLayout.props[].ent). */
  readonly dead = new Set<number>();
  /** Entity ids that belong to a place in the layout. */
  private readonly known = new Set<number>();
  private layout: RoomLayout | null = null;

  setLayout(layout: RoomLayout, dead?: readonly number[]): void {
    this.layout = layout;
    this.dead.clear();
    this.known.clear();
    for (const p of layout.props) if (p.ent !== 0) this.known.add(p.ent);
    if (dead) for (const id of dead) this.dead.add(id);
  }

  handle(e: SimEvent): void {
    if (e.t !== 'death' || e.kind !== EntKind.Prop) return;
    this.dead.add(e.ent);
    if (!this.layout || this.known.has(e.ent)) return;
    // scenery that became an entity only to leave the room: it never showed up in a snapshot
    this.known.add(e.ent);
    const def = DB.props.byIndex(e.def);
    const inst = def ? this.find(this.layout, def.id, e.x, e.y) : null;
    if (inst && inst.ent === 0) inst.ent = e.ent;
  }

  /**
   * Guest: the host turns props into entities or puts new ones up in the middle of a room (rails, ice pillars, urns
   * that grow back). They only show up in the snapshots; without a place in the layout nothing would block there.
   */
  adopt(snap: Snapshot): void {
    if (!this.layout) return;
    for (let i = 0; i < snap.count; i++) {
      const e = snap.ents[i]!;
      if (e.kind !== EntKind.Prop || this.known.has(e.id)) continue;
      this.known.add(e.id);
      const def = DB.props.byIndex(e.def);
      if (!def) continue;
      const inst = this.place(this.layout, def.id, e.x, e.y);
      if (inst.ent !== 0) this.dead.delete(inst.ent);
      inst.x = e.x;
      inst.y = e.y;
      inst.rot = e.facing;
      inst.ent = e.id;
    }
  }

  /** The static prop on this spot, else a fallen one of the kind. */
  private find(layout: RoomLayout, def: string, x: number, y: number): PropInst | null {
    let fallen: PropInst | null = null;
    for (const p of layout.props) {
      if (p.def !== def) continue;
      if (p.ent === 0 && Math.abs(p.x - x) + Math.abs(p.y - y) < 0.5) return p;
      if (!fallen && p.ent !== 0 && this.dead.has(p.ent)) fallen = p;
    }
    return fallen;
  }

  /** Same choice as on the host, or a new place. */
  private place(layout: RoomLayout, def: string, x: number, y: number): PropInst {
    const at = this.find(layout, def, x, y);
    if (at) return at;
    const inst: PropInst = { def, x, y, rot: 0, scale: 1, variant: 0, ent: 0 };
    layout.props.push(inst);
    return inst;
  }
}
