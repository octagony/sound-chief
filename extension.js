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
      { reactive: false, activate: false, can_focus: false });

    const icon = new St.Icon({ icon_size: 16, y_align: Clutter.ActorAlign.CENTER });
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

    const percent = new St.Label({ style_class: 'sc-percent', y_align: Clutter.ActorAlign.CENTER });
    item.add_child(percent);

    const row = {
      item,
      stream,
      name,
      percent
    };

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
    row.item.destroy();
    this._empty.visible = this._rows.size === 0;
  }

  _onStreamChanged(streamId) {
    const row = this._rows.get(streamId);
    row && this._onSync(row);
  }

  _onSync(row) {
    const norm = this._control.get_vol_max_norm();
    const ratio = row.stream.volume / norm;
    row.name.text = row.stream.get_name() || row.stream.get_description() || 'Application';
    row.percent.text = row.stream.is_muted ? 'muted' : `${Math.round(ratio * 100)}%`;
  }
}
