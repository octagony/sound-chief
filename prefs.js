// SPDX-License-Identifier: GPL-2.0-or-later
// SPDX-FileCopyrightText: 2026 SoundChief contributors
import Gio from 'gi://Gio';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class SoundChiefPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        window._settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: _('General'),
            icon_name: 'dialog-information-symbolic',
        });
        window.add(page);

        const group = new Adw.PreferencesGroup({
            title: _('Applications'),
        });
        page.add(group);

        const row = new Adw.SwitchRow({
            title: _('Group streams by application'),
            subtitle: _('One row per app instead of one row per stream'),
        });
        group.add(row);

        const iconsGroup = new Adw.PreferencesGroup({
            title: _('Volume icons'),
            description: _('Percent thresholds for the speaker icon'),
        });
        page.add(iconsGroup);

        const lowRow = new Adw.SpinRow({
            title: _('Low'),
            subtitle: _('Below this percent the low-volume icon is shown'),
            adjustment: new Gtk.Adjustment({
                lower: 1,
                upper: 100,
                step_increment: 1,
                page_increment: 10,
            }),
        });
        iconsGroup.add(lowRow);

        const mediumRow = new Adw.SpinRow({
            title: _('Medium'),
            subtitle: _('Below this percent the medium-volume icon is shown'),
            adjustment: new Gtk.Adjustment({
                lower: 1,
                upper: 100,
                step_increment: 1,
                page_increment: 10,
            }),
        });
        iconsGroup.add(mediumRow);

        const appearanceGroup = new Adw.PreferencesGroup({
            title: _('Appearance'),
        });

        page.add(appearanceGroup);

        const widthRow = new Adw.SpinRow({
            title: _('Text width'),
            subtitle: _('Width of the name and media title column, in pixels'),
            adjustment: new Gtk.Adjustment({
                lower: 100,
                upper: 400,
                step_increment: 10,
                page_increment: 50,
            }),
        });
        appearanceGroup.add(widthRow);

        const percentRow = new Adw.SwitchRow({
            title: _('Show percentage'),
            subtitle: _('Show the numeric volume next to the slider'),
        });
        appearanceGroup.add(percentRow);

        const boxRow = new Adw.ComboRow({
            title: _('Panel box'),
            subtitle: _('Which part of the top bar holds the icon'),
            model: Gtk.StringList.new([_('Left'), _('Center'), _('Right')]),
        });
        appearanceGroup.add(boxRow);

        const positionRow = new Adw.SpinRow({
            title: _('Position in box'),
            subtitle: _('Index of the icon within the chosen part'),
            adjustment: new Gtk.Adjustment({
                lower: 0,
                upper: 20,
                step_increment: 1,
                page_increment: 5,
            }),
        });
        appearanceGroup.add(positionRow);

        const boxValues = ['left', 'center', 'right'];
        boxRow.selected = Math.max(
            0,
            boxValues.indexOf(window._settings.get_string('panel-box')),
        );
        boxRow.connect('notify::selected', () => {
            window._settings.set_string(
                'panel-box',
                boxValues[boxRow.selected],
            );
        });

        const behaviorGroup = new Adw.PreferencesGroup({
            title: _('Behavior'),
        });
        page.add(behaviorGroup);

        const unmuteRow = new Adw.SpinRow({
            title: _('Unmute volume'),
            subtitle: _('Volume restored when unmuting a silent application'),
            adjustment: new Gtk.Adjustment({
                lower: 1,
                upper: 100,
                step_increment: 1,
                page_increment: 10,
            }),
        });
        behaviorGroup.add(unmuteRow);

        window._settings.bind(
            'group-streams',
            row,
            'active',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'icon-threshold-low',
            lowRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'icon-threshold-medium',
            mediumRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'text-width',
            widthRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'panel-position',
            positionRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'show-percent',
            percentRow,
            'active',
            Gio.SettingsBindFlags.DEFAULT,
        );
        window._settings.bind(
            'unmute-volume',
            unmuteRow,
            'value',
            Gio.SettingsBindFlags.DEFAULT,
        );
    }
}
