// SPDX-License-Identifier: GPL-2.0-or-later
// SPDX-FileCopyrightText: 2026 SoundChief contributorsi
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Slider} from 'resource:///org/gnome/shell/ui/slider.js';

import {
    getAppGicon,
    setPointerCursor,
    getDisplayName,
    getVolumeIcon,
    getMaxLevel,
    getMediaLabel,
    getGroupKey,
} from './utils.js';

export class MixerRow {
    constructor(control, groupKey, stream, soundSettings, settings) {
        this._control = control;
        this.groupKey = groupKey;
        this.appKey = getGroupKey(stream);
        this.streams = new Map([[stream.get_id(), stream]]);
        this.dragging = false;
        this._soundSettings = soundSettings;
        this._showSubtitle = false;
        this._destroyed = false;
        this._settings = settings;

        this._onBuildUI();
        this._onConnectStream(stream);
        this._onUpdateLimits();
    }

    get item() {
        return this._item;
    }

    _onBuildUI() {
        this._item = new PopupMenu.PopupBaseMenuItem({
            reactive: true,
            activate: false,
            hover: false,
        });

        this._icon = new St.Icon({
            icon_size: 18,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._item.add_child(this._icon);

        this._textBox = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            y_align: Clutter.ActorAlign.CENTER,
        });

        this._name = new St.Label();
        this._name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._textBox.add_child(this._name);

        this._subtitle = new St.Label({style_class: 'sc-subtitle'});
        this._subtitle.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._subtitle.opacity = 160;
        this._textBox.add_child(this._subtitle);

        this._item.add_child(this._textBox);

        this._muteIcon = new St.Icon({
            icon_size: 18,
            icon_name: 'audio-volume-high-symbolic',
            y_align: Clutter.ActorAlign.CENTER,
        });

        const muteButton = new St.Button({
            child: this._muteIcon,
            can_focus: true,
            style_class: 'sc-mute',
            y_align: Clutter.ActorAlign.CENTER,
        });
        muteButton.connect('clicked', () => this._onToggleMute());
        setPointerCursor(muteButton);
        this._item.add_child(muteButton);

        this._slider = new Slider(0);
        this._slider.add_style_class_name('sc-slider');
        this._item.add_child(this._slider);

        this._percent = new St.Label({
            style_class: 'sc-percent',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._item.add_child(this._percent);

        this._slider.connect('drag-begin', () => {
            this.dragging = true;
        });

        this._slider.connect('drag-end', () => {
            this.dragging = false;
            this._onSync();
        });

        this._sliderHandlerId = this._slider.connect('notify::value', () =>
            this._onSliderChanged(),
        );

        this._onUpdateWidth();
    }

    _onConnectStream(stream) {
        stream.connectObject(
            'notify::volume',
            () => this._onSync(),
            'notify::is-muted',
            () => this._onSync(),
            this,
        );
    }

    _onAddStream(stream) {
        this.streams.set(stream.get_id(), stream);
        this._onConnectStream(stream);
        this._onSync();
    }

    _onRemoveStream(streamId) {
        const stream = this.streams.get(streamId);
        if (!stream) {
            return false;
        }
        stream.disconnectObject(this);
        this.streams.delete(streamId);
        return this.streams.size === 0;
    }

    _onSliderChanged() {
        const norm = this._control.get_vol_max_norm();
        const volume = Math.round(this._slider.value * norm);

        for (const stream of this.streams.values()) {
            if (volume < 1) {
                stream.set_volume(0);
                if (!stream.is_muted) {
                    stream.change_is_muted(true);
                }
            }

            if (volume >= 1) {
                stream.set_volume(volume);
                if (stream.is_muted) {
                    stream.change_is_muted(false);
                }
            }
            stream.push_volume();
        }

        this._percent.text =
            volume < 1 ? '0%' : `${Math.round(this._slider.value * 100)}%`;

        this._muteIcon.icon_name = getVolumeIcon(
            this._slider.value,
            volume < 1,
            this._settings,
        );
    }

    _onSync() {
        if (this._destroyed || this.dragging || this.streams.size === 0) {
            return;
        }

        const first = this.streams.values().next().value;
        const norm = this._control.get_vol_max_norm();
        const ratio = first.volume / norm;

        this._name.text = getDisplayName(first);
        const media = this._showSubtitle
            ? getMediaLabel(first, this._ordinal)
            : null;
        this._subtitle.text = media ?? '';
        this._subtitle.visible = !!media;

        this._percent.text = first.is_muted
            ? '0%'
            : `${Math.round(ratio * 100)}%`;

        this._slider.block_signal_handler(this._sliderHandlerId);
        this._slider.value = first.is_muted ? 0 : ratio;
        this._slider.unblock_signal_handler(this._sliderHandlerId);

        this._muteIcon.icon_name = getVolumeIcon(
            ratio,
            first.is_muted,
            this._settings,
        );

        const gicon = getAppGicon(first);

        if (gicon) {
            this._icon.gicon = gicon;
        }

        if (!gicon) {
            this._icon.icon_name = 'audio-x-generic-symbolic';
        }

        this._percent.visible = this._settings.get_boolean('show-percent');
    }

    _onUpdateLimits() {
        const maxLevel = getMaxLevel(this._control, this._soundSettings);
        this._slider.maximum_value = maxLevel;

        this._slider.clearMarks?.();

        if (maxLevel > 1) {
            this._slider.addMark?.(1);
        }

        this._onSync();
    }

    _onUpdateWidth() {
        const width = this._settings.get_int('text-width');
        this._textBox.style = `width: ${width}px`;
    }

    _onShowSubtitle(show, ordinal) {
        this._showSubtitle = show;
        this._ordinal = ordinal;
        this._onSync();
    }

    _onToggleMute() {
        if (this.streams.size === 0) {
            return;
        }

        const first = this.streams.values().next().value;
        const newMuted = !first.is_muted;
        const norm = this._control.get_vol_max_norm();
        const restore = Math.round(
            (this._settings.get_int('unmute-volume') / 100) * norm,
        );

        for (const stream of this.streams.values()) {
            if (!newMuted && stream.volume === 0) {
                stream.set_volume(restore);
                stream.push_volume();
            }
            stream.change_is_muted(newMuted);
        }
    }

    _onDestroy() {
        if (this._destroyed) {
            return;
        }

        this._destroyed = true;

        for (const stream of this.streams.values()) {
            stream.disconnectObject(this);
        }

        this.streams.clear();
        this._item.destroy();
    }
}
