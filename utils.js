// SPDX-License-Identifier: GPL-2.0-or-later
// SPDX-FileCopyrightText: 2026 SoundChief contributors
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import GioUnix from 'gi://GioUnix';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {ALLOW_AMPLIFIED_KEY, GENERIC_MEDIA_NAMES} from './constants.js';

export function getGroupKey(stream) {
    return stream.get_application_id() || stream.get_name() || 'Default';
}

export function lookupApp(stream) {
    const appId = stream.get_application_id();

    if (!appId) {
        return undefined;
    }

    return Shell.AppSystem.get_default().lookup_app(appId);
}

export function getAppGicon(stream) {
    const app = lookupApp(stream);

    if (app) {
        return app.get_icon();
    }

    const name = stream.get_name();

    if (name) {
        const groups = GioUnix.DesktopAppInfo.search(name);

        if (groups.length > 0 && groups[0].length > 0) {
            const info = GioUnix.DesktopAppInfo.new(groups[0][0]);

            if (info) {
                return info.get_icon();
            }
        }
    }

    return stream.get_gicon();
}

export function getDisplayName(stream) {
    const app = lookupApp(stream);
    return app ? app.get_name() : stream.get_name() || 'Application';
}

export function setPointerCursor(actor) {
    actor.connect('enter-event', () => {
        global.stage.set_cursor_type(Clutter.CursorType.POINTER);
        return Clutter.EVENT_PROPAGATE;
    });
    actor.connect('leave-event', () => {
        global.stage.set_cursor_type(Clutter.CursorType.DEFAULT);
        return Clutter.EVENT_PROPAGATE;
    });
}

export function getVolumeIcon(ratio, isMuted, settings) {
    if (isMuted || ratio <= 0) {
        return 'audio-volume-muted-symbolic';
    }

    const percent = Math.round(ratio * 100);

    if (percent > 100) {
        return 'audio-volume-overamplified-symbolic';
    }

    const low = settings.get_int('icon-threshold-low');
    const medium = settings.get_int('icon-threshold-medium');

    if (percent <= Math.min(low, medium)) {
        return 'audio-volume-low-symbolic';
    }

    if (percent <= Math.max(low, medium)) {
        return 'audio-volume-medium-symbolic';
    }

    return 'audio-volume-high-symbolic';
}

export function getMaxLevel(control, soundSettings) {
    const norm = control.get_vol_max_norm();
    const max = soundSettings.get_boolean(ALLOW_AMPLIFIED_KEY)
        ? control.get_vol_max_amplified()
        : norm;

    return max / norm;
}

export function getMediaLabel(stream, ordinal) {
    const media = stream.get_description();
    const app = getDisplayName(stream);

    if (media && media !== app && !GENERIC_MEDIA_NAMES.includes(media)) {
        return media;
    }

    return `#${ordinal}`;
}

export function placeIndicator(indicator, boxName, position) {
    const boxes = {
        left: Main.panel._leftBox,
        center: Main.panel._centerBox,
        right: Main.panel._rightBox,
    };

    const box = boxes[boxName] ?? Main.panel._rightBox;
    const container = indicator.container ?? indicator;
    const parent = container.get_parent();

    if (parent) {
        parent.remove_child(container);
    }

    box.insert_child_at_index(container, position);
}
