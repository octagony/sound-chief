import Gio from 'gi://Gio';
import Adw from 'gi://Adw';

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

		window._settings = this.getSettings();
		window._settings.bind('group-streams', row, 'active',
			Gio.SettingsBindFlags.DEFAULT);
	}
}