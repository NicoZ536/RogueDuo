/**
 * Audio module entry point.
 *
 *   const bus = createAudioBus();                 // implements AudioBus (src/audio/api.ts)
 *   void bus.init(import.meta.env.BASE_URL);      // loads public/audio/manifest.json (404 tolerant)
 *   const director = createAudioDirector(bus);    // SimEvent / RunState -> audio event ids
 *   uiSound('confirm');                           // UI helper
 *   collectAudioEvents();                         // asset plan derived from the registries
 *
 * See docs/AUDIO_SYSTEM.md.
 */
export type { AudioBus, PlayOptions } from './api';
export { createAudioBus } from './bus';
export type { AudioBusOptions, AudioBusStats, AudioDocumentLike, WebAudioBus } from './bus';
export { createAudioDirector } from './director';
export type { AudioDirector, AudioDirectorOptions, DirectorSnapshot } from './director';
export { planMusic } from './director_music';
export type { MusicPlan, MusicState } from './director_music';
export { bindUiSounds, uiSound, uiSoundId } from './ui';
export type { UiSoundName } from './ui';
export { catalogCoverage, collectAudioCatalog, collectAudioEvents } from './catalog';
export type { AudioCatalogEntry, CatalogCoverage } from './catalog';
export { parseManifest, resolveAudioLocation } from './manifest';
export type { ManifestEvent } from './manifest';
export { categoryOf, DIRECTOR_CUES, UI_SOUND_IDS } from './conventions';
export type { AudioCategory, DirectorCue, UiSoundId } from './conventions';
