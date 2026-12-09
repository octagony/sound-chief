// SPDX-License-Identifier: GPL-2.0-or-later
// SPDX-FileCopyrightText: 2026 SoundChief contributors
import Gio from 'gi://Gio';
import St from 'gi://St';

import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { getMixerControl } from 'resource:///org/gnome/shell/ui/status/volume.js';

import { MixerManager } from './mixerManager.js';
import { placeIndicator } from './utils.js';

export default class SoundChiefExtension extends Extension {
    enable() {
        this._control = getMixerControl();
        this._soundSettings = new Gio.Settings({
            schema_id: 'org.gnome.desktop.sound',
        });

        const iconFile = Gio.File.new_for_path(`${this.path}/icons/logo.svg`);

        this._indicator = new PanelMenu.Button(0.5, this.metadata.name, false);
        this._indicator.add_style_class_name('sc-panel-button');

        this._indicator.add_child(
            new St.Icon({
                gicon: Gio.FileIcon.new(iconFile),
                icon_size: 16,
                style_class: 'system-status-icon',
            }),
        );

        this._section = new PopupMenu.PopupMenuSection();

        this._indicator.menu.addMenuItem(this._section);

        this._empty = new PopupMenu.PopupMenuItem('No outputs', {
            reactive: false,
            activate: false,
            can_focus: false,
        });

        this._section.addMenuItem(this._empty);

        this._settings = this.getSettings();

        this._manager = new MixerManager(
            this._control,
            this._section,
            this._empty,
            this._soundSettings,
            this._settings,
        );

        Main.panel.addToStatusArea(this.uuid, this._indicator);

        this._indicator.menu.addMenuItem(
            new PopupMenu.PopupSeparatorMenuItem(),
        );

        this._indicator.menu.addMenuItem(
            new PopupMenu.PopupSeparatorMenuItem(),
        );
        this._indicator.menu.addSettingsAction(
            'Sound Settings',
            'gnome-sound-panel.desktop',
        );

        this._indicator.menu.addAction('Open Settings', () =>
            this.openPreferences(),
        );

        const place = () =>
            placeIndicator(
                this._indicator,
                this._settings.get_string('panel-box'),
                this._settings.get_int('panel-position'),
            );

        place();

        this._settings.connectObject(
            'changed::panel-box',
            place,
            'changed::panel-position',
            place,
            this,
        );
    }

    disable() {
        this._settings?.disconnectObject(this);
        this._manager?.destroy();
        this._manager = null;

        this._section?.destroy();
        this._empty?.destroy();
        this._indicator?.destroy();

        this._indicator = null;
        this._section = null;
        this._empty = null;
        this._control = null;
        this._soundSettings = null;
        this._settings = null;
    }
}
