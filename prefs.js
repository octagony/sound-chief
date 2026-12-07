import Gio from 'gi://Gio';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class SoundChiefPreferences extends ExtensionPreferences {
	fillPreferencesWindow(window) {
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
				lower: 1, upper: 100,
				step_increment: 1, page_increment: 10,
			}),
		});
		iconsGroup.add(lowRow);

		const mediumRow = new Adw.SpinRow({
			title: _('Medium'),
			subtitle: _('Below this percent the medium-volume icon is shown'),
			adjustment: new Gtk.Adjustment({
				lower: 1, upper: 100,
				step_increment: 1, page_increment: 10,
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
				lower: 100, upper: 400,
				step_increment: 10, page_increment: 50,
			}),
		});
		appearanceGroup.add(widthRow);

		window._settings = this.getSettings();
		window._settings.bind('group-streams', row, 'active',
			Gio.SettingsBindFlags.DEFAULT);
		window._settings.bind('icon-threshold-low', lowRow, 'value', Gio.SettingsBindFlags.DEFAULT);
		window._settings.bind('icon-threshold-medium', mediumRow, 'value', Gio.SettingsBindFlags.DEFAULT);
		window._settings.bind('text-width', widthRow, 'value', Gio.SettingsBindFlags.DEFAULT);
	}
}