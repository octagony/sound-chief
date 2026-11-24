import St from "gi://St";
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import Gvc from 'gi://Gvc';
import Pango from 'gi://Pango';
import Gio from 'gi://Gio';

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
    this._streamToGroup = new Map();

    const iconFile = Gio.File.new_for_path(`${this.path}/icons/logo.svg`);
    const iconGicon = Gio.FileIcon.new(iconFile);

    this._indicator = new PanelMenu.Button(0.5, this.metadata.name, false);

    this._indicator.add_child(new St.Icon({
      gicon: iconGicon,
      icon_size: 20,
    }));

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
    this._streamToGroup?.clear();
    this._streamToGroup = null;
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

    const streamId = stream.get_id();
    const groupKey = this._groupKey(stream);

    if (this._streamToGroup.has(streamId)) {
      return;
    }

    this._streamToGroup.set(streamId, groupKey);

    const existingRow = this._rows.get(groupKey);

    if (existingRow) {
      existingRow.streams.set(streamId, stream);
      stream.connectObject(
        'notify::volume', () => this._onSyncGroup(groupKey),
        'notify::is-muted', () => this._onSyncGroup(groupKey),
        this);
      this._onSyncGroup(groupKey);
      return;
    }
    const item = new PopupMenu.PopupBaseMenuItem(
      { reactive: true, activate: false, hover: false }
    );

    const icon = new St.Icon({ icon_size: 18, y_align: Clutter.ActorAlign.CENTER });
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
    muteButton.connect('clicked', () => this._toggleGroupMute(groupKey));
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

    stream.connectObject(
      'notify::volume', () => this._onSyncGroup(groupKey),
      'notify::is-muted', () => this._onSyncGroup(groupKey),
      this);

    const row = {
      item,
      icon,
      name,
      percent,
      slider,
      muteIcon,
      dragging: false,
      sliderHandlerId: 0,
      streams: new Map([[streamId, stream]]),
    };

    slider.connect('drag-begin', () => { row.dragging = true; });
    slider.connect('drag-end', () => {
      row.dragging = false;
      this._onSyncGroup(groupKey);
    });
    row.sliderHandlerId = slider.connect('notify::value', () => this._onSliderChanged(groupKey));

    slider.connect('enter-event', () => {
      global.stage.set_cursor_type(Clutter.CursorType.POINTER);
      return Clutter.EVENT_PROPAGATE;
    });
    slider.connect('leave-event', () => {
      global.stage.set_cursor_type(Clutter.CursorType.DEFAULT);
      return Clutter.EVENT_PROPAGATE;
    });

    this._rows.set(groupKey, row);
    this._section.addMenuItem(item);
    if (this._empty && !this._empty.is_destroyed) {
      this._empty.visible = false;
    }

    this._onSyncGroup(groupKey);
  }

  _onStreamRemove(streamId) {
    const groupKey = this._streamToGroup.get(streamId);
    if (!groupKey) {
      return;
    }

    const row = this._rows.get(groupKey);
    if (!row) {
      return;
    }

    row.streams.delete(streamId);

    if (row.streams.size === 0) {
      this._onRemoveGroup(groupKey);
    }

    if (row.streams.size !== 0) {
      this._onSyncGroup(groupKey);
    }
  }

  _onRemoveGroup(groupKey) {
    const row = this._rows.get(groupKey);
    if (!row) {
      return;
    }

    for (const streamId of row.streams.keys()) {
      this._streamToGroup.delete(streamId);
    }

    this._rows.delete(groupKey);

    if (row.item && !row.item.is_destroyed) {
      row.item.destroy();
    }

    if (this._empty && !this._empty.is_destroyed) {
      this._empty.visible = this._rows.size === 0;
    }
  }

  _onStreamChanged(streamId) {
    const groupKey = this._streamToGroup.get(streamId);
    groupKey && this._onSyncGroup(groupKey);
  }

  _onSliderChanged(groupKey) {
    const row = this._rows.get(groupKey);
    if (!row) {
      return;
    }

    const norm = this._control.get_vol_max_norm();
    const volume = Math.round(row.slider.value * norm);

    for (const stream of row.streams.values()) {
      stream.set_volume(volume);
      if (volume > 0 && stream.is_muted) {
        stream.change_is_muted(false);
      }
      stream.push_volume();
    }

    row.percent.text = `${Math.round(row.slider.value * 100)}%`;
  }

  _groupKey(stream) {
    return stream.get_application_id() || stream.get_name() || 'Default';
  }

  _updateGroupIcon(icon, stream) {
    const appId = stream.get_application_id();
    let gicon = null;

    if (appId) {
      const app = Shell.AppSystem.get_default().lookup_app(appId);
      if (app) {
        gicon = app.get_icon();
      }
    }

    if (!gicon) {
      gicon = stream.get_gicon();
    }

    if (gicon) {
      icon.gicon = gicon;
    }
  }

  _toggleGroupMute(groupKey) {
    const row = this._rows.get(groupKey);
    if (!row || row.streams.size === 0) {
      return;
    }

    for (const stream of row.streams.values()) {
      stream.change_is_muted(!row.streams.values().next().value.is_muted);
    }
  }

  _onSyncGroup(groupKey) {
    const row = this._rows.get(groupKey);
    if (!row || row.dragging || (row.item && row.item.is_destroyed) || (row.streams.size === 0)) {
      return;
    }

    const firstStream = row.streams.values().next().value;
    const norm = this._control.get_vol_max_norm();
    const ratio = firstStream.volume / norm;

    const appId = firstStream.get_application_id();
    let displayName;
    if (appId) {
      const app = Shell.AppSystem.get_default().lookup_app(appId);
      displayName = app ? app.get_name() : appId;
    }
    if (!displayName) {
      displayName = firstStream.get_name() || 'Application';
    }

    row.name.text = displayName;
    row.percent.text = firstStream.is_muted ? 'muted' : `${Math.round(ratio * 100)}%`;

    row.slider.block_signal_handler(row.sliderHandlerId);
    row.slider.value = firstStream.is_muted ? 0 : ratio;
    row.slider.unblock_signal_handler(row.sliderHandlerId);

    row.muteIcon.icon_name = firstStream.is_muted
      ? 'audio-volume-muted-symbolic'
      : 'audio-volume-high-symbolic';

    this._updateGroupIcon(row.icon, firstStream);
  }
}