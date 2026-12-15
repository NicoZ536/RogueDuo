/**
 * Content area: story (npcs, dialogs, cutscenes, lore, story beats, quests, event rooms, achievements, cosmetics).
 *
 * Structure and ownership are fixed in docs/STORY_BIBLE.md (§0.1, §16). `npcs.ts` declares the cast; each story
 * package below registers its own definitions through its index file. Writers only touch their own folder.
 */
import './npcs';

import './global';
import './fluesterwald';
import './aschelande';
import './versunkenes_reich';
import './frostkrone';
import './vergessene_wueste';
import './abgrund';
import './finsternis';
