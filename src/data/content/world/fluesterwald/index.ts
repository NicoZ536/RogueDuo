/**
 * Flüsterwald (fw) — region definition with its three story expeditions, hazards and props.
 * Importing this module registers everything. Enemies and bosses: ../../enemies/fluesterwald;
 * story (beats, cutscenes, quests, narrative events): ../../story/fluesterwald.
 */
import { DB } from '../../../registry';
import { FW_HAZARDS } from './hazards';
import { FW_PROPS } from './props';
import { FW_EXPEDITIONS, FW_REGION } from './region';

DB.hazards.addAll(FW_HAZARDS);
DB.props.addAll(FW_PROPS);
DB.regions.add(FW_REGION);

export { FW_EXPEDITIONS, FW_HAZARDS, FW_PROPS, FW_REGION };
