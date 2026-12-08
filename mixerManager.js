// SPDX-License-Identifier: GPL-2.0-or-later
// SPDX-FileCopyrightText: 2026 SoundChief contributors
import Gvc from 'gi://Gvc';

import {MixerRow} from './mixerRow.js';
import {getGroupKey} from './utils.js';
import {ALLOW_AMPLIFIED_KEY} from './constants.js';

export class MixerManager {
    constructor(control, section, emptyItem, soundSettings, settings) {
        this._control = control;
        this._section = section;
        this._empty = emptyItem;
        this._rows = new Map();
        this._streamToGroup = new Map();
        this._soundSettings = soundSettings;
        this._settings = settings;

        control.connectObject(
            'state-changed',
            () => this._onRebuild(),
            'stream-added',
            (c, id) => this._onStreamAdded(c.lookup_stream_id(id)),
            'stream-removed',
            (c, id) => this._onStreamRemoved(id),
            'stream-changed',
            (c, id) => this._onStreamChanged(id),
            this,
        );

        soundSettings.connectObject(
            `changed::${ALLOW_AMPLIFIED_KEY}`,
            () => this._onLimitsChanged(),
            this,
        );

        settings.connectObject(
            'changed::group-streams',
            () => this._onRebuild(),
            'changed::icon-threshold-low',
            () => this._onRefreshRows(),
            'changed::icon-threshold-medium',
            () => this._onRefreshRows(),
            'changed::text-width',
            () => this._onUpdateWidths(),
            'changed::show-percent',
            () => this._onRefreshRows(),
            this,
        );

        this._onRebuild();
    }

    _onRebuild() {
        for (const key of [...this._rows.keys()]) {
            this._onRemoveRow(key);
        }

        if (this._control.get_state() !== Gvc.MixerControlState.READY) {
            return;
        }

        for (const stream of this._control.get_sink_inputs()) {
            this._onStreamAdded(stream);
        }

        this._onRefreshSubtitles();
    }

    _onStreamAdded(stream) {
        if (
            !stream ||
            !(stream instanceof Gvc.MixerSinkInput) ||
            stream.is_event_stream ||
            stream.is_virtual
        ) {
            return;
        }

        const streamId = stream.get_id();

        if (this._streamToGroup.has(streamId)) {
            return;
        }

        const key = this._settings.get_boolean('group-streams')
            ? getGroupKey(stream)
            : `stream:${streamId}`;

        this._streamToGroup.set(streamId, key);

        const existing = this._rows.get(key);

        if (existing) {
            existing._onAddStream(stream);
            this._onRefreshSubtitles();
            return;
        }

        const row = new MixerRow(
            this._control,
            key,
            stream,
            this._soundSettings,
            this._settings,
        );
        this._rows.set(key, row);
        this._section.addMenuItem(row.item);
        this._onUpdateEmpty();
        this._onRefreshSubtitles();
    }

    _onStreamRemoved(streamId) {
        const key = this._streamToGroup.get(streamId);

        if (!key) {
            return;
        }

        this._streamToGroup.delete(streamId);

        const row = this._rows.get(key);

        if (!row) {
            return;
        }

        const removedStream = row._onRemoveStream(streamId);

        if (removedStream) {
            this._onRemoveRow(key);
        }

        if (!removedStream) {
            row._onSync();
        }

        this._onRefreshSubtitles();
    }

    _onStreamChanged(streamId) {
        const key = this._streamToGroup.get(streamId);
        this._rows.get(key)?._onSync();
    }

    _onRemoveRow(key) {
        const row = this._rows.get(key);

        if (!row) {
            return;
        }

        for (const id of row.streams.keys()) {
            this._streamToGroup.delete(id);
        }

        this._rows.delete(key);

        row._onDestroy();

        this._onUpdateEmpty();
    }

    _onUpdateEmpty() {
        if (this._empty) {
            this._empty.visible = this._rows.size === 0;
        }
    }

    _onLimitsChanged() {
        for (const row of this._rows.values()) {
            row._onUpdateLimits();
        }
    }

    _onRefreshRows() {
        for (const row of this._rows.values()) {
            row._onSync();
        }
    }

    _onUpdateWidths() {
        for (const row of this._rows.values()) {
            row._onUpdateWidth();
        }
    }

    _onRefreshSubtitles() {
        const grouped = this._settings.get_boolean('group-streams');
        const counts = new Map();

        for (const row of this._rows.values()) {
            counts.set(row.appKey, (counts.get(row.appKey) ?? 0) + 1);
        }

        const ordinals = new Map();

        for (const row of this._rows.values()) {
            const n = (ordinals.get(row.appKey) ?? 0) + 1;
            ordinals.set(row.appKey, n);
            row._onShowSubtitle(!grouped && counts.get(row.appKey) > 1, n);
        }
    }

    destroy() {
        this._control.disconnectObject(this);
        this._soundSettings.disconnectObject(this);
        this._settings.disconnectObject(this);

        for (const row of this._rows.values()) {
            row._onDestroy();
        }

        this._rows.clear();
        this._streamToGroup.clear();
        this._section = null;
        this._empty = null;
    }
}
