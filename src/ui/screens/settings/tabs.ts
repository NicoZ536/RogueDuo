/** Settings tabs: Steuerung, Grafik, Audio, Spiel, Netzwerk. (Spielstand lives in saveTab.ts.) */
import type { AppContext } from '@/app/api';
import type { GraphicsPreset, GraphicsSettings } from '@/save/schema';
import { button, field, sectionTitle, spinner } from '../../core/components';
import { clear, h, type Child } from '../../core/dom';
import { fmtInt, fmtNum, fmtPercent } from '../../core/format';
import type { Scope } from '../../core/lifecycle';
import type { UiRoot } from '../../core/types';
import { hapticsSupported } from '@/input/haptics';
import { userHudScale } from '@/input/scale';
import { PRESET_NAMES, deviceTestReport, runDeviceTest } from '../deviceTest';
import { copyText } from '../shared';
import { SETTING_RANGES as R, SettingsBinder } from './bindings';

export interface TabContext {
  ctx: AppContext;
  ui: UiRoot;
  scope: Scope;
  bind: SettingsBinder;
}

/** The HUD agent provides '@/input/layoutEditor'; the glob resolves to nothing while that module does not exist. */
const layoutEditors = import.meta.glob<{ openLayoutEditor(ctx: AppContext): void }>('/src/input/layoutEditor.ts');
const loadLayoutEditor = Object.values(layoutEditors)[0];

export function controlsTab(t: TabContext): Child[] {
  const { bind, ctx } = t;
  const out: Child[] = [
    sectionTitle('Bewegung'),
    bind.segmented(
      'Joystick',
      'Schwebend: erscheint dort, wo dein Daumen aufsetzt. Fest: bleibt an seinem Platz.',
      [
        { value: 'floating', label: 'Schwebend' },
        { value: 'fixed', label: 'Fest' },
      ],
      (s) => s.controls.joystickMode,
      (s, v) => (s.controls.joystickMode = v),
    ),
    bind.slider('Joystick-Größe', undefined, R.joystickSize, (s) => s.controls.joystickSize, (s, v) => (s.controls.joystickSize = v)),
    bind.slider('Totzone', 'Bereich in der Mitte, in dem der Joystick nicht reagiert.', R.joystickDeadzone, (s) => s.controls.joystickDeadzone, (s, v) => (s.controls.joystickDeadzone = v)),
    bind.slider('Empfindlichkeit', undefined, R.sensitivity, (s) => s.controls.sensitivity, (s, v) => (s.controls.sensitivity = v)),
    sectionTitle('Anzeigen und Tasten'),
    bind.slider('HUD-Größe', 'Anzeigen und Tasten gemeinsam.', R.hudScale, (s) => userHudScale(s.controls), (s, v) => (s.controls.hudScale = v)),
    bind.slider('Tastengröße', undefined, R.buttonScale, (s) => s.controls.buttonScale, (s, v) => (s.controls.buttonScale = v)),
    bind.slider('Deckkraft', undefined, R.buttonOpacity, (s) => s.controls.buttonOpacity, (s, v) => (s.controls.buttonOpacity = v)),
    bind.toggle('Linkshänder-Layout', 'Tauscht Joystick und Aktionstasten.', (s) => s.controls.leftHanded, (s, v) => (s.controls.leftHanded = v)),
    bind.toggle('Trank-Taste anzeigen', undefined, (s) => s.controls.showPotionButton, (s, v) => (s.controls.showPotionButton = v)),
  ];
  if (loadLayoutEditor) {
    out.push(
      field(
        { label: 'Layout anpassen', hint: 'Verschiebe und skaliere jede Taste frei.' },
        button({
          label: 'Layout anpassen',
          icon: 'hand',
          size: 'sm',
          onClick: async () => {
            try {
              const mod = await loadLayoutEditor();
              mod.openLayoutEditor(ctx);
            } catch (err) {
              console.error('[settings] layout editor failed', err);
              ctx.toast('Der Layout-Editor konnte nicht geöffnet werden.', 'bad');
            }
          },
        }),
      ),
    );
  }
  out.push(
    sectionTitle('Kampf'),
    bind.toggle('Manuelles Zielen', 'Fähigkeitstaste ziehen, um die Richtung selbst zu bestimmen.', (s) => s.controls.manualAim, (s, v) => (s.controls.manualAim = v)),
    bind.toggle(
      'Vibration',
      'Haptisches Feedback bei Treffern und Tasten.',
      (s) => s.controls.haptics,
      (s, v) => (s.controls.haptics = v),
      hapticsSupported() ? undefined : 'Auf diesem Gerät nicht verfügbar: Der Browser gibt die Vibration nicht frei (gilt für alle iPhones und iPads).',
    ),
  );
  return out;
}

export function graphicsTab(t: TabContext): Child[] {
  const { bind, ctx, scope } = t;
  const g = (): GraphicsSettings => bind.settings.graphics;

  const autoNote = h('div.rd-note');
  const paintAuto = (): void => {
    const gs = g();
    autoNote.textContent =
      gs.preset !== 'auto'
        ? `Feste Stufe: ${PRESET_NAMES[gs.preset]}.`
        : gs.autoPreset
          ? `Automatisch nutzt nach dem letzten Leistungstest die Stufe „${PRESET_NAMES[gs.autoPreset]}“.`
          : 'Automatisch: Es liegt noch kein Leistungstest vor – starte ihn einmal, damit die passende Stufe gewählt wird.';
  };

  const result = h('div.rd-bench__result');
  const details = h('div.rd-bench__details', { hidden: true });
  const paintDetails = (open: boolean): void => {
    const text = deviceTestReport();
    details.hidden = !open || text === null;
    clear(details);
    if (details.hidden || text === null) return;
    details.append(
      h('pre.rd-bench__report', { tabIndex: 0, aria: { label: 'Bericht des Leistungstests' } }, text),
      button({
        label: 'Bericht kopieren',
        icon: 'scroll',
        size: 'sm',
        onClick: async () => ((await copyText(text)) ? ctx.toast('Bericht kopiert.', 'good') : ctx.toast('Der Bericht konnte nicht kopiert werden.', 'bad')),
      }),
    );
  };
  const paintResult = (): void => {
    const gs = g();
    clear(result);
    if (gs.benchmarkScore !== null && gs.benchmarkScore !== undefined) {
      result.append(h('span.rd-chip', h('span.rd-dim', 'Ergebnis'), ' ', `${fmtInt(gs.benchmarkScore)} Punkte`));
      if (gs.autoPreset) result.append(h('span.rd-chip', h('span.rd-dim', 'Empfohlen'), ' ', PRESET_NAMES[gs.autoPreset]));
      if (deviceTestReport() !== null) {
        const more = button({
          label: 'Details',
          icon: 'info',
          variant: 'ghost',
          size: 'sm',
          onClick: () => {
            paintDetails(details.hidden === true);
            more.setAttribute('aria-expanded', String(!details.hidden));
          },
        });
        more.setAttribute('aria-expanded', 'false');
        result.append(more);
      }
    } else {
      result.append(h('span.rd-note', 'Noch nicht durchgeführt.'));
    }
  };
  let running = false;
  const benchBtn = button({
    label: 'Leistungstest starten',
    icon: 'stats',
    size: 'sm',
    class: 'rd-bench__start',
    onClick: async () => {
      if (running) return;
      running = true;
      benchBtn.disabled = true;
      paintDetails(false);
      clear(result);
      result.append(spinner(), h('span.rd-note', 'Leistungstest läuft – bitte das Gerät nicht bewegen …'));
      await runDeviceTest(ctx, () => scope.disposed);
      running = false;
      if (scope.disposed) return;
      benchBtn.disabled = false;
      paintResult();
      paintAuto();
    },
  });
  paintAuto();
  paintResult();

  return [
    sectionTitle('Qualität'),
    bind.segmented(
      'Qualitätsstufe',
      undefined,
      (['low', 'medium', 'high', 'ultra', 'auto'] as GraphicsPreset[]).map((value) => ({ value, label: PRESET_NAMES[value] })),
      (s) => s.graphics.preset,
      (s, v) => (s.graphics.preset = v),
      paintAuto,
    ),
    autoNote,
    field({ label: 'Leistungstest', hint: 'Misst dein Gerät etwa 25 Sekunden lang und wählt die passende Stufe für „Automatisch“.', stack: true }, benchBtn, result),
    details,
    sectionTitle('Bildrate'),
    bind.segmented(
      'FPS-Begrenzung',
      '120 FPS brauchen ein 120-Hz-Display; im Stromsparmodus begrenzt das Gerät selbst.',
      [
        { value: 30, label: '30' },
        { value: 60, label: '60' },
        { value: 120, label: '120' },
        { value: 0, label: 'Unbegrenzt' },
      ],
      (s) => s.graphics.fpsCap,
      (s, v) => (s.graphics.fpsCap = v),
    ),
    bind.toggle('Dynamische Auflösung', 'Senkt die Auflösung kurzzeitig, um die Bildrate zu halten.', (s) => s.graphics.dynamicResolution, (s, v) => (s.graphics.dynamicResolution = v)),
    bind.toggle('FPS anzeigen', undefined, (s) => s.graphics.showFps, (s, v) => (s.graphics.showFps = v)),
    bind.toggle('Leistungs-Overlay', 'Frametime, Draw Calls und Speicher – für Fehlersuche.', (s) => s.graphics.showPerfOverlay, (s, v) => (s.graphics.showPerfOverlay = v)),
    sectionTitle('Darstellung'),
    bind.slider('Kamera-Zoom', undefined, R.cameraZoom, (s) => s.graphics.cameraZoom, (s, v) => (s.graphics.cameraZoom = v), { format: (v) => `${fmtNum(v, 2)}×` }),
    bind.slider('Bildschirmwackeln', undefined, R.screenShake, (s) => s.graphics.screenShake, (s, v) => (s.graphics.screenShake = v)),
    bind.toggle('Schadenszahlen', undefined, (s) => s.graphics.damageNumbers, (s, v) => (s.graphics.damageNumbers = v)),
    bind.toggle('Reduzierte Effekte', 'Weniger Blitze und starke Lichtwechsel.', (s) => s.graphics.reducedEffects, (s, v) => (s.graphics.reducedEffects = v)),
  ];
}

export function audioTab(t: TabContext): Child[] {
  const { bind, ctx } = t;
  const vol = (label: string, key: 'master' | 'music' | 'sfx' | 'voice' | 'ambient', preview?: string): HTMLElement =>
    bind.slider(label, undefined, R.volume, (s) => s.audio[key], (s, v) => (s.audio[key] = v), { format: (v) => fmtPercent(v), onRelease: () => preview && ctx.audio.play(preview) });
  return [
    sectionTitle('Lautstärke'),
    vol('Gesamt', 'master', 'ui_select'),
    vol('Musik', 'music'),
    vol('Effekte', 'sfx', 'ui_confirm'),
    vol('Stimmen', 'voice'),
    vol('Umgebung', 'ambient'),
    sectionTitle('Verhalten'),
    bind.toggle('Im Hintergrund stumm', 'Schaltet den Ton ab, sobald die App nicht sichtbar ist.', (s) => s.audio.muteInBackground, (s, v) => (s.audio.muteInBackground = v)),
    bind.toggle('Platzhaltertöne', 'Spielt kurze synthetische Töne für Ereignisse, die noch keine Aufnahme haben. Musik, Stimmen und Effekte folgen in der letzten Produktionsphase.', (s) => s.audio.placeholderTones, (s, v) => (s.audio.placeholderTones = v)),
  ];
}

export function gameTab(t: TabContext): Child[] {
  const { bind, ctx } = t;
  return [
    sectionTitle('Profil'),
    bind.text('Spielername', 'So sieht dich dein Partner in der Lobby (max. 16 Zeichen).', (s) => s.gameplay.playerName, (s, v) => (s.gameplay.playerName = v.slice(0, 16)), { maxLength: 16, placeholder: 'Dein Name' }),
    sectionTitle('Dialoge'),
    bind.slider('Textgeschwindigkeit', undefined, R.textSpeed, (s) => s.gameplay.textSpeed, (s, v) => (s.gameplay.textSpeed = v), { format: (v) => `${fmtNum(v, 1)}×` }),
    bind.toggle('Dialoge automatisch fortsetzen', 'Blättert nach dem Ende einer Zeile selbst weiter.', (s) => s.gameplay.autoAdvanceDialog, (s, v) => (s.gameplay.autoAdvanceDialog = v)),
    sectionTitle('Hilfen'),
    bind.toggle('Tipps anzeigen', 'Kurze Hinweise direkt an den Bedienelementen.', (s) => s.gameplay.hintsOff !== true, (s, v) => (s.gameplay.hintsOff = !v)),
    field(
      { label: 'Tutorial-Hinweise', hint: 'Zeigt alle Einführungs- und Hilfetexte erneut an.' },
      button({
        label: 'Zurücksetzen',
        icon: 'swap',
        size: 'sm',
        onClick: async () => {
          const ok = await ctx.confirm({ title: 'Hinweise zurücksetzen?', text: 'Alle Tutorial-Hinweise werden beim nächsten Mal wieder angezeigt.', ok: 'Zurücksetzen' });
          if (!ok) return;
          bind.write((s) => {
            s.gameplay.hints = [];
            s.gameplay.tutorialDone = false;
          });
          ctx.toast('Tutorial-Hinweise wurden zurückgesetzt.', 'good');
        },
      }),
    ),
  ];
}

export function networkTab(t: TabContext): Child[] {
  const { bind } = t;
  return [
    sectionTitle('Verbindungsaufbau'),
    bind.segmented(
      'Vermittlung',
      'Automatisch nutzt die Online-Vermittlung und bietet bei Problemen den Offline-QR-Modus an. Offline-QR braucht keinen Internetdienst – nur ein gemeinsames WLAN oder einen Hotspot.',
      [
        { value: 'auto', label: 'Automatisch' },
        { value: 'mqtt', label: 'Online' },
        { value: 'manual', label: 'Offline-QR' },
      ],
      (s) => s.gameplay.network.signaling,
      (s, v) => (s.gameplay.network.signaling = v),
    ),
    sectionTitle('TURN-Relay (optional)'),
    h(
      'p.rd-text-sm.rd-dim.rd-settings__explain',
      'Im selben WLAN verbinden sich beide Geräte direkt. In getrennten Netzen (z. B. Mobilfunk) blockieren manche Router die direkte Verbindung – dann leitet ein TURN-Server die Daten weiter. Trage hier die Zugangsdaten eines eigenen oder gemieteten TURN-Servers ein; ohne Eintrag wird kein Relay verwendet. Anleitung: docs/NETWORKING.md im Projekt.',
    ),
    bind.text('TURN-Adresse', undefined, (s) => s.gameplay.network.turnUrl, (s, v) => (s.gameplay.network.turnUrl = v), { placeholder: 'turn:turn.beispiel.de:3478', type: 'url', maxLength: 200 }),
    bind.text('Benutzername', undefined, (s) => s.gameplay.network.turnUser, (s, v) => (s.gameplay.network.turnUser = v), { maxLength: 120 }),
    bind.text('Passwort', 'Wird nur auf diesem Gerät gespeichert.', (s) => s.gameplay.network.turnCredential, (s, v) => (s.gameplay.network.turnCredential = v), { type: 'password', maxLength: 200 }),
    h('p.rd-note', 'Änderungen gelten für die nächste Lobby.'),
  ];
}
