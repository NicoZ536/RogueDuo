/**
 * Codex panels: 'library' (Bibliothek), 'trophy' (Trophäenhalle) and 'training' (Trainingshalle).
 * Importing this module registers the three panels; the app opens them with ui.openPanel(id, { tab }).
 */
import './codex.css';
import './trophy/collection.css';
import './training/affixes.css';
import { registerPanel } from '../../core/registry';
import { LibraryPanel } from './library/panel';
import { TrainingPanel } from './training/panel';
import { TrophyPanel } from './trophy/panel';

registerPanel('library', (ctx, params) => new LibraryPanel(ctx, params));
registerPanel('trophy', (ctx, params) => new TrophyPanel(ctx, params));
registerPanel('training', (ctx, params) => new TrainingPanel(ctx, params));

export { LibraryPanel, TrophyPanel, TrainingPanel };
export { setCutsceneReplayHook, type CutsceneReplayHook } from './hooks';
export { equipCosmetic, unequipCosmetic, cosmeticSlot, type CosmeticSlot } from './trophy/model';
