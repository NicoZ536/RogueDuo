/**
 * Why the world stands still. Every cause has its own flag, so that one player closing a menu never resumes the
 * fight under the other one's, and nobody's absence is forgotten because something else changed.
 */
import type { RunState } from '../../sim/api';

export class PauseState {
  /** Pause menu of this device. */
  localMenu = false;
  /** Pause menu of the partner. */
  partnerMenu = false;
  /** This app is in the background. */
  localHidden = false;
  /** The partner's app is in the background (the link may still be up). */
  partnerHidden = false;
  /** The partner lost the link and may still come back. */
  partnerLost = false;

  /** '' = the simulation runs. */
  get reason(): RunState['pauseReason'] {
    if (this.localHidden) return 'background';
    if (this.partnerLost || this.partnerHidden) return 'partner_disconnected';
    return this.localMenu || this.partnerMenu ? 'menu' : '';
  }

  /** The partner is not part of the game (anymore): nothing of theirs holds it. */
  clearPartner(): void {
    this.partnerMenu = false;
    this.partnerHidden = false;
    this.partnerLost = false;
  }
}
