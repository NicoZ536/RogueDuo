/**
 * Content manifest (lead-owned). Each area has its own index file that imports the area's modules.
 * Order matters only for readability; registries resolve references lazily.
 */
import './core';
import './classes';
import './coop';
import './enemies';
import './world';
import './items';
import './hub';
import './story';
import './progression';
import './audio';
