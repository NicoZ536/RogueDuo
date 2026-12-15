/**
 * Druidin — three reference builds (node id → rank), each exactly 70 class points (level-60 budget).
 * Used by docs/classes/druidin.md, validated by the class self-check; the UI may offer them as build templates.
 */
export interface DruidinExampleBuild {
  id: string;
  name: string;
  spec: string;
  weapon: string;
  desc: string;
  talents: Record<string, number>;
}

export const DRUIDIN_EXAMPLE_BUILDS: DruidinExampleBuild[] = [
  {
    id: 'dr_build_dornendickicht',
    name: 'Dornendickicht',
    spec: 'dr_natur',
    weapon: 'dornenzepter',
    desc: 'Flächenkontrolle und Schaden über Zeit: Gegner stecken in Wurzeln, Dornen, Gift und Wind fest und verbluten.',
    talents: {
      // class tree (19)
      drc_dornensaat: 3, drc_essenzernte: 3, drc_wilder_wuchs: 1, drc_stechende_ranken: 2, drc_blutdornen: 1,
      drc_nesselgift: 1, drc_fotosynthese: 1, drc_borkenpanzer: 3, drc_pfad_der_dornen: 1, drc_seelengarten: 1,
      drc_tiefer_einklang: 1, drc_ueberfluss: 1,
      // dr_natur (27)
      drn_wildwuchs: 3, drn_dornen_im_fleisch: 1, drn_naehrboden: 3, drn_wurzelgefaengnis: 1, drn_wuergegriff: 3,
      drn_saatbett: 1, drn_wandernde_wurzeln: 1, drn_sturmboee: 1, drn_resonanzwurzeln: 1, drn_orkanauge: 2,
      drn_pollensturm: 1, drn_dornenherz: 1, drn_gemeinsamer_garten: 1, drn_zorn_des_waldes: 1, drn_uralter_hain: 2,
      drn_herrin_des_dickichts: 1, drn_meisterin_des_dickichts: 3,
      // mods (8)
      drm_hk_tiefe_wurzeln: 2, drm_hk_dornenring: 1, drm_dw_wucherung: 3, drm_dw_giftsporen: 1, drm_br_leitwolf: 1,
      // passives (16)
      drp_essenzfluss: 5, drp_wachsamer_geist: 3, drp_langer_atem: 1, drp_scharfe_sinne: 3, drp_lebenskraft: 3,
      drp_zweite_bluete: 1,
    },
  },
  {
    id: 'dr_build_rudelmutter',
    name: 'Rudelmutter',
    spec: 'dr_bestien',
    weapon: 'sichel',
    desc: 'Ein ganzes Rudel erledigt die Arbeit: viele Bestien, ständiger Nachschub, die Druidin kämpft mit der Sichel mittendrin.',
    talents: {
      // class tree (22)
      drc_instinkt: 3, drc_tauperlen: 1, drc_essenzernte: 3, drc_rudelfuehrer: 2, drc_windlaeufer: 2, drc_borkenpanzer: 3,
      drc_dornenspur: 1, drc_pfad_des_rudels: 1, drc_gemeinsame_wurzeln: 1, drc_tiefer_einklang: 1, drc_gezeiten: 2,
      drc_zaehe_wurzeln: 1, drc_nachhall: 1,
      // dr_bestien (27)
      drb_rudelstaerke: 3, drb_ruf_der_gefallenen: 1, drb_zaehes_fell: 3, drb_naturgeist: 1, drb_geisterband: 2,
      drb_schwarm: 1, drb_jagdbefehl: 1, drb_seelenjagd: 1, drb_reisszaehne: 2, drb_meutenrausch: 1, drb_opferbund: 1,
      drb_treuer_waechter: 1, drb_wilde_jagd: 1, drb_ewige_jagd: 2, drb_eins_mit_dem_rudel: 1, drb_herrin_der_meute: 5,
      // mods (8)
      drm_br_leitwolf: 3, drm_br_rudel: 1, drm_dw_wucherung: 1, drm_dw_dornenranke: 1, drm_hk_tiefe_wurzeln: 1,
      drm_hk_wanderhain: 1,
      // passives (13)
      drp_lebenskraft: 5, drp_dickes_fell: 3, drp_saat_des_lebens: 1, drp_essenzfluss: 3, drp_zweite_bluete: 1,
    },
  },
  {
    id: 'dr_build_lebensquell',
    name: 'Lebensquell',
    spec: 'dr_heilung',
    weapon: 'naturstab',
    desc: 'Reine Unterstützung: Der Partner ist dauerhaft geheilt, geschützt und gestärkt – der eigene Schaden ist Nebensache.',
    talents: {
      // class tree (23)
      drc_tauperlen: 3, drc_instinkt: 1, drc_quell_des_lebens: 3, drc_essenzernte: 2, drc_schuetzender_hain: 1,
      drc_windlaeufer: 2, drc_bluetenspur: 1, drc_fotosynthese: 1, drc_borkenpanzer: 1, drc_pfad_der_bluete: 1,
      drc_seelengarten: 1, drc_gemeinsame_wurzeln: 1, drc_tiefer_einklang: 1, drc_gezeiten: 2, drc_wiedergeburt: 1,
      drc_nachhall: 1,
      // dr_heilung (26)
      drh_sanfte_hand: 3, drh_morgentau: 1, drh_weite_krone: 3, drh_lebensbluete: 1, drh_doppelbluete: 1,
      drh_ewige_bluete: 1, drh_rindenhaut: 1, drh_seelenpflege: 1, drh_eisenrinde: 3, drh_lebensspenderin: 1,
      drh_letzter_fruehling: 1, drh_weltenbaum: 1, drh_ewiger_fruehling: 2, drh_hueterin_des_lebens: 1,
      drh_quell_der_ewigkeit: 5,
      // mods (8)
      drm_hk_tiefe_wurzeln: 3, drm_hk_bluetenregen: 1, drm_br_leitwolf: 1, drm_br_baer: 1, drm_dw_wucherung: 1,
      drm_dw_dornenwall: 1,
      // passives (13)
      drp_essenzfluss: 5, drp_wachsamer_geist: 3, drp_langer_atem: 1, drp_lebenskraft: 3, drp_seelenwurzeln: 1,
    },
  },
];
