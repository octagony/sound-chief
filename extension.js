/* extension.js
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-2.0-or-later
 */
import St from "gi://St";
import Clutter from 'gi://Clutter';
import Gvc from 'gi://Gvc';
import Pango from 'gi://Pango';

import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";
import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PanelMenu from "resource:///org/gnome/shell/ui/panelMenu.js";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import { getMixerControl } from 'resource:///org/gnome/shell/ui/status/volume.js';
import { Slider } from "resource:///org/gnome/shell/ui/slider.js";

export default class SoundChiefExtansion extends Extension {
  enable() {
    this._control = getMixerControl();
    this._rows = new Map();
    this._indicator = new PanelMenu.Button(0.5, this.metadata.name, false);

    const icon = new St.Icon({
      icon_name: "face-laugh-symbolic",
      style_class: "system-status-icon",
    });
    this._indicator.add_child(icon);

    this._section = new PopupMenu.PopupMenuSection();
    this._indicator.menu.addMenuItem(this._section);

    this._empty = new PopupMenu.PopupMenuItem('No outputs',
      { reactive: false, activate: false, can_focus: false });

    this._section.addMenuItem(this._empty);

    this._control.connectObject(
      'state-changed', () => this._onRebuild(),
      'stream-added', (c, id) => this._onStreamAdded(c.lookup_stream_id(id)),
      'stream-removed', (_, id) => this._onStreamRemove(id),
      'stream-changed', (_, id) => this._onStreamChanged(id),
      this);

    Main.panel.addToStatusArea(this.uuid, this._indicator);
    this._onRebuild();
  }

  disable() {
    this._control?.disconnectObject(this);
    this._control = null;
    this._indicator?.destroy();
    this._indicator = null;
    this._rows?.clear();
    this._rows = null;
    this._section = null;
    this._empty = null;
  }

  _onRebuild() {
    for (const id of [...this._rows.keys()]) {
      this._onStreamRemove(id);
    }

    if (this._control.get_state() !== Gvc.MixerControlState.READY) {
      return;
    }

    for (const stream of this._control.get_sink_inputs()) {
      this._onStreamAdded(stream);
    }
  }

  _onStreamAdded(stream) {
    if (!stream ||
      !(stream instanceof Gvc.MixerSinkInput) ||
      stream.is_event_stream ||
      stream.is_virtual ||
      this._rows.has(stream.get_id())) {
      return;
    }

    const item = new PopupMenu.PopupBaseMenuItem(
      { reactive: true, activate: false, hover: false }
    );

    const icon = new St.Icon({ icon_size: 18, y_align: Clutter.ActorAlign.CENTER });
    const gicon = stream.get_gicon();
    if (gicon) {
      icon.gicon = gicon;
    }

    if (!gicon) {
      icon.icon_name = 'audio-x-generic-symbolic';
    }
    item.add_child(icon);

    const name = new St.Label({ style_class: 'sc-name', y_align: Clutter.ActorAlign.CENTER });
    name.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    item.add_child(name);

    const muteIcon = new St.Icon({
      icon_size: 18,
      icon_name: 'audio-volume-high-symbolic',
      y_align: Clutter.ActorAlign.CENTER,
    });

    const muteButton = new St.Button({
      child: muteIcon,
      can_focus: true,
      style_class: 'sc-mute',
      y_align: Clutter.ActorAlign.CENTER,
    });
    muteButton.connect('clicked', () => {
      if (row && row.stream) {
        row.stream.change_is_muted(!row.stream.is_muted);
      }
    });
    muteButton.connect('enter-event', () => {
      global.stage.set_cursor_type(Clutter.CursorType.POINTER);
      return Clutter.EVENT_PROPAGATE;
    });
    muteButton.connect('leave-event', () => {
      global.stage.set_cursor_type(Clutter.CursorType.DEFAULT);
      return Clutter.EVENT_PROPAGATE;
    });

    item.add_child(muteButton);

    const slider = new Slider(0);
    slider.add_style_class_name('sc-slider');
    item.add_child(slider);

    const percent = new St.Label({ style_class: 'sc-percent', y_align: Clutter.ActorAlign.CENTER });
    item.add_child(percent);

    const row = {
      item,
      stream,
      name,
      percent,
      slider,
      muteIcon,
      dragging: false,
      sliderHandlerId: 0
    };

    slider.connect('drag-begin', () => {
      row.dragging = true;
    });
    slider.connect('drag-end', () => {
      row.dragging = false;
      this._syncRow(row);
    });

    row.sliderHandlerId = slider.connect('notify::value', () => this._onSliderChanged(row));

    this._rows.set(stream.get_id(), row);
    this._section.addMenuItem(item);
    this._empty.visible = false;
    this._onSync(row);
  }

  _onStreamRemove(streamId) {
    const row = this._rows.get(streamId);
    if (!row) {
      return;
    }

    this._rows.delete(streamId);

    if (row.item && !row.item.is_destroyed) {
      row.item.destroy();
    }

    if (this._empty && !this._empty.is_destroyed) {
      this._empty.visible = this._rows.size === 0;
    }
  }

  _onStreamChanged(streamId) {
    const row = this._rows.get(streamId);
    row && this._onSync(row);
  }

  _onSync(row) {
    if (!row || row.dragging || (row.item && row.item.is_destroyed) || (!row.slider || !row.percent || !row.muteIcon)) {
      return;
    }
    const norm = this._control.get_vol_max_norm();
    const ratio = row.stream.volume / norm;

    row.name.text = row.stream.get_name() || 'Application';
    row.percent.text = row.stream.is_muted ? '0%' : `${Math.round(ratio * 100)}%`;

    row.slider.block_signal_handler(row.sliderHandlerId);
    row.slider.value = row.stream.is_muted ? 0 : ratio;
    row.slider.unblock_signal_handler(row.sliderHandlerId);

    row.muteIcon.icon_name = row.stream.is_muted
      ? 'audio-volume-muted-symbolic'
      : 'audio-volume-high-symbolic';
  }

  _onSliderChanged(row) {
    const norm = this._control.get_vol_max_norm();
    const volume = Math.round(row.slider.value * norm);

    row.stream.set_volume(volume);

    if (volume > 0 && row.stream.is_muted) {
      row.stream.change_is_muted(false);
    }

    row.stream.push_volume();
    row.percent.text = `${Math.round(row.slider.value * 100)}%`;
  }
}
