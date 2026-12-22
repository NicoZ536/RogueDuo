/**
 * Content area: enemies, bosses, elite affixes. Import this area's modules here.
 *
 * Registered here: the elite affixes (with their helper zones and the totem) and the Flüsterwald roster.
 * The enemy packages of the other six regions (./aschelande … ./finsternis) register themselves when imported;
 * they are wired by whoever integrates their region scripts.
 */
import './affixes';
import './fluesterwald';
import './versunkenes_reich';
import './aschelande';
import './vergessene_wueste';
import './frostkrone';
import './abgrund';
import './finsternis';
