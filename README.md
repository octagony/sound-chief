<div align="center">
<img src="icons/logo.svg" alt="SoundChief logo" width="256" />

# SoundChief

Per-application volume control for GNOME Shell

![GNOME Shell](https://img.shields.io/badge/GNOME%20Shell-50%20%7C%2051-blueviolet)
![License](https://img.shields.io/badge/license-GPL--2.0--or--later-orange)
</div>

## Overview

SoundChief is a GNOME extension that allows for quick control of sound from various applications. A panel indicator lists everything that currently plays audio, each with its own slider and mute button.

## Why SoundChief?

- **Everything in the panel:** The system menu offers only the output volume. SoundChief lists every playing application right where your cursor already is.
- **One row per app, or per tab:** Streams are grouped by application by default, but a single toggle splits them, and each row shows its media title.
- **Highly customizable:** Panel position, icon size, menu width, volume-icon thresholds and unmute level are all adjustable in the extension settings.

## Installation

### From Source

```bash
# Clone repository
git clone https://github.com/octagony/sound-chief.git
cd sound-chief

# For development: Create a symlink
ln -s "$(pwd)" ~/.local/share/gnome-shell/extensions/soundchief@octagony.github.io

# Compile the settings schema
glib-compile-schemas schemas/

# For production use: copy extension
mkdir -p ~/.local/share/gnome-shell/extensions/soundchief@octagony.github.io

cp -r *.js *.css metadata.json schemas/ icons/ ~/.local/share/gnome-shell/extensions/soundchief@octagony.github.io/
```

### From a Release ZIP

1. Download the latest `soundchief@octagony.github.io.shell-extension.zip` from the [Releases page](https://github.com/octagony/sound-chief/releases).

2. Install the extension:

```bash
gnome-extensions install soundchief@octagony.github.io.shell-extension.zip
```
After install, restart GNOME Shell.

## Screenshots

![SoundChief panel](https://github.com/user-attachments/assets/41c0783d-6e29-4c74-839b-d5c8f469a1bd)

![Settings panel](https://github.com/user-attachments/assets/3558fdd5-6ca9-4a11-a5ee-c8b8148379ca)

