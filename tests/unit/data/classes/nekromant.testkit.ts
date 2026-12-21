/** Documented example builds of the Nekromant (70 class points each). */
import { NE_TREES } from '../../../../src/data/content/classes/nekromant';

// Example builds from docs/classes/nekromant.md (section 2). Shared by the data self-test and the simulation tests.
const treeById = new Map(NE_TREES.map((t) => [t.id, t]));
const allOf = (treeId: string, except: string[]): Record<string, number> =>
  Object.fromEntries((treeById.get(treeId)?.nodes ?? []).filter((n) => !except.includes(n.id)).map((n) => [n.id, n.maxRank]));
export const EXAMPLE_BUILDS: Record<string, Record<string, number>> = {
  knochenfuerst: {
    ...allOf('ne_skelette', ['nesk_elitegarde', 'nesk_knochensturm']),
    nec_knochenmark: 3, nec_knochenpanzer: 1, nec_totenwache: 3, nec_knochensplitter: 1, nec_splitterpanzer: 2,
    nec_totenpakt: 1, nec_meister_des_grabes: 1, nec_seelenhunger: 3, nec_nachhall: 1, nec_bund_knochen: 1,
    nec_opferritual: 1, nec_blutzoll: 2, nec_wandel_gebein: 1,
    nem_sk_verstaerkung: 3, nem_sk_schuetzen: 1, nem_sr_tiefer_zug: 1, nem_sr_seelenkette: 1,
    nep_zaehigkeit: 5, nep_knochenhaut: 3, nep_seelenwaechter: 1, nep_totenruhe: 1, nep_dunkle_macht: 3,
  },
  seelenbrenner: {
    ...allOf('ne_seelen', ['nese_seelenbrand', 'nese_rachegeister']),
    nec_seelenhunger: 3, nec_nachhall: 1, nec_seelenfluss: 3, nec_bund_seele: 1, nec_splitterseele: 1,
    nec_gemeinsame_ernte: 1, nec_grabeskaelte: 3, nec_fluchzunge: 1, nec_lebensentzug: 3, nec_opferritual: 1,
    nec_blutzoll: 2, nec_wandel_seelenriss: 1, nec_seelenresonanz: 1, nec_seelenueberladung: 1,
    nem_sr_tiefer_zug: 3, nem_sr_seelenfessel: 1, nem_sk_verstaerkung: 1, nem_sk_seelengebunden: 1,
    nep_dunkle_macht: 5, nep_todesnaehe: 1, nep_ernteglueck: 1, nep_seelenfokus: 4,
  },
  seuchenprediger: {
    ...allOf('ne_flueche', ['nef_lehre_ohnmacht', 'nef_vollstreckung']),
    nec_grabeskaelte: 3, nec_fluchzunge: 1, nec_schwaechende_praesenz: 1, nec_lebensentzug: 3, nec_dunkle_vitalitaet: 3,
    nec_fluchsynergie: 1, nec_seelenhunger: 3, nec_nachhall: 1, nec_seelenfluss: 1, nec_bund_fluch: 1,
    nec_wandel_schrecken: 1, nec_seelenresonanz: 1,
    nem_tf_langes_leiden: 3, nem_tf_seuche: 1, nem_sr_tiefer_zug: 1, nem_sr_lebensraub: 1,
    nep_zaehigkeit: 5, nep_knochenhaut: 3, nep_seelenfokus: 5, nep_grabesstille: 1,
  },
};
