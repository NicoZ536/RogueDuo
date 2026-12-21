/**
 * Skill-tree panel ('skilltree'): talent viewer / editor for all trees, loadout bar and saved builds.
 * Importing this module registers the panel; open it with `ui.openPanel('skilltree', { classId?, tree?, node? })`.
 */
import './styles/shell.css';
import './styles/tree.css';
import './styles/sheet.css';
import './styles/split.css';
import './styles/responsive.css';
import { registerPanel } from '../../core/registry';
import { SkilltreePanel } from './panel';

registerPanel('skilltree', (ctx, params) => new SkilltreePanel(ctx, params));

export { SkilltreePanel } from './panel';
export { setSkilltreeHooks, editState, type SkilltreeHooks } from './actions';
