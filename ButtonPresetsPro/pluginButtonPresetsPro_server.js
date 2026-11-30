// Exposes presets_config.json to the browser on Linux/macOS.
//
// server/plugins.js only symlinks the single frontEndPath file into
// web/js/plugins/<dir>/ on non-Windows hosts, so sibling files such as
// presets_config.json are not served there. On Windows the whole plugins
// directory is junctioned, so source and destination are the same file and
// the copy is skipped.
//
// This file is loaded by server/index.js only while the plugin is enabled
// (looked up as plugins/ButtonPresetsPro/pluginButtonPresetsPro_server.js).

const fs = require('fs');
const path = require('path');

// On Windows server/plugins.js junctions web/js/plugins to the plugins folder,
// so presets_config.json is already reachable over HTTP.
if (process.platform !== 'win32') {
  const source = path.join(__dirname, 'presets_config.json');
  const destinationDir = path.join(__dirname, '..', '..', 'web', 'js', 'plugins', 'ButtonPresetsPro');
  const destination = path.join(destinationDir, 'presets_config.json');

  try {
    if (!fs.existsSync(source)) {
      console.warn('[ButtonPresetsPro] presets_config.json not found, skipping copy.');
    } else {
      fs.mkdirSync(destinationDir, { recursive: true });

      const realSourceDir = fs.realpathSync(__dirname);
      const realDestinationDir = fs.realpathSync(destinationDir);

      if (realSourceDir !== realDestinationDir) {
        fs.copyFileSync(source, destination);
        console.log('[ButtonPresetsPro] presets_config.json is available at /js/plugins/ButtonPresetsPro/presets_config.json');
      }
    }
  } catch (err) {
    console.error('[ButtonPresetsPro] Failed to expose presets_config.json:', err.message);
  }
}
