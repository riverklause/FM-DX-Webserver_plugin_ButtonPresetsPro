/*
    Preset Buttons Pro v1.1 by riverklause
    (Hide/Show in Settings + 显示全部 + SavedDefaultBank + 方案A 已补全 + EN/CN)
*/

'use strict';

// Global variables for other plugins
const pluginButtonPresetsPro = true;

(() => {

// The admin setup page also loads enabled plugins; only the main page needs this UI.
if (/(^|\/)setup\/?$/.test(window.location.pathname)) {
  return;
}

//////////////////////////////////////////////////

const defaultBankQuantity = 4; // fallback when no config/meta is present
const defaultPresetCount = 20; // fallback when no config/meta is present
const minBankQuantity = 3;
const maxBankQuantity = 8;
const minPresetCount = 1;
const maxPresetCount = 50;

const optionHidePresetButtons = true; // true, false  <-- 设为 true 则向SETTINGS面板注入 HIDE PRESET BUTTONS 复选框
const optionHideDisplayAll = false; // true, false <-- 设为 true 则向SETTINGS面板注入 Show All 复选框
const optionSaveAntenna = (!!document.getElementById('data-ant')); // (!!document.getElementById('data-ant')), true, false
const optionAntennaDisplay = 'number'; // number, letter
const optionHighlightSelectedPreset = true; // true, false
const enableStationNameEdit = true; // enable double-click to edit station name

// Custom bank names
const defaultBankNames = ['', '', '', '', '', '', '', ''];
const bankKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const pluginVersion = '1.1';
const pluginName = 'Preset Buttons Pro';

// ===== localStorage keys =====
const DISPLAY_KEY_ButtonPresets = 'bppHidden';
const DISPLAY_ALL_KEY = 'bppDisplayAll';
const SAVED_BANK_KEY = 'bppSavedDefaultBank';
const LANG_KEY = 'bppLang';
const META_KEY = 'bppMeta';

function bankKey(bank) {
  return 'bppBank' + bank;
}

function clampInt(value, min, max, fallback) {
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

// Migrate legacy localStorage keys (buttonPresetsA, SavedDefaultBank, ...) to the bpp namespace once.
function migrateLegacyStorage() {
  const keyMap = {
    'buttonPresetsHidden': DISPLAY_KEY_ButtonPresets,
    'buttonPresetsDisplayAll': DISPLAY_ALL_KEY,
    'buttonPresetsBankNames': 'bppBankNames',
    'SavedDefaultBank': SAVED_BANK_KEY,
    'presetButtonsLang': LANG_KEY
  };
  try {
    Object.keys(keyMap).forEach(function (legacyKey) {
      const value = localStorage.getItem(legacyKey);
      if (value === null) return;
      if (localStorage.getItem(keyMap[legacyKey]) === null) {
        localStorage.setItem(keyMap[legacyKey], value);
      }
      localStorage.removeItem(legacyKey);
    });

    bankKeys.forEach(function (bank) {
      const legacyKey = 'buttonPresets' + bank;
      const value = localStorage.getItem(legacyKey);
      if (value === null) return;
      if (localStorage.getItem(bankKey(bank)) === null) {
        localStorage.setItem(bankKey(bank), value);
      }
      localStorage.removeItem(legacyKey);
    });

    if (localStorage.getItem(META_KEY) === null) {
      const raw = localStorage.getItem(bankKey('A'));
      const firstBank = raw ? JSON.parse(raw) : null;
      if (firstBank && Array.isArray(firstBank.values) && firstBank.values.length > 0) {
        let existingBanks = 0;
        bankKeys.forEach(function (bank) {
          if (localStorage.getItem(bankKey(bank)) !== null) existingBanks++;
        });
        localStorage.setItem(META_KEY, JSON.stringify({
          presetCount: clampInt(firstBank.values.length, minPresetCount, maxPresetCount, defaultPresetCount),
          bankQuantity: clampInt(Math.max(defaultBankQuantity, existingBanks), minBankQuantity, maxBankQuantity, defaultBankQuantity)
        }));
      }
    }
  } catch (e) {
    console.warn(`[${pluginName}] Legacy storage migration failed:`, e);
  }
}

function readMetaCounts() {
  try {
    const meta = JSON.parse(localStorage.getItem(META_KEY));
    if (meta && typeof meta === 'object') {
      return {
        presetCount: clampInt(meta.presetCount, minPresetCount, maxPresetCount, defaultPresetCount),
        bankQuantity: clampInt(meta.bankQuantity, minBankQuantity, maxBankQuantity, defaultBankQuantity)
      };
    }
  } catch (e) {
    console.warn(`[${pluginName}] Invalid preset meta, using defaults:`, e);
  }
  return { presetCount: defaultPresetCount, bankQuantity: defaultBankQuantity };
}

function writeMetaCounts() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({
      presetCount: presetCount,
      bankQuantity: bankQuantity
    }));
  } catch (e) {
    console.warn(`[${pluginName}] Unable to save preset meta:`, e);
  }
}

migrateLegacyStorage();

const initialCounts = readMetaCounts();
let presetCount = initialCounts.presetCount;
let bankQuantity = initialCounts.bankQuantity;

writeMetaCounts();

// ===== Server-side config storage =====
const serverConfigPath = '';
const autoLoadFromServer = true;

function _detectPluginPath() {
  let scriptPath = '';
  if (document.currentScript && document.currentScript.src) {
    scriptPath = document.currentScript.src;
  } else {
    const scripts = document.querySelectorAll('script[src*="pluginButtonPresetsPro"]');
    if (scripts.length > 0) {
      scriptPath = scripts[scripts.length - 1].src;
    }
  }
  if (scriptPath) {
    const url = new URL(scriptPath, window.location.origin);
    let pathParts = url.pathname.split('/');
    pathParts.pop();
    return pathParts.join('/') + '/';
  }
  return '';
}

let _resolvedConfigPath = serverConfigPath;

//////////////////////////////////////////////////

// ===== state =====
let bankDisplayAll = false;
let SavedDefaultBank = 'A';

let frequencyObserver;
let lastUsedPreset = null;

// ===== language =====
let currentLang = localStorage.getItem(LANG_KEY) || 'en'; // 'cn' | 'en'

const i18n = {
  cn: {
    menu: '菜单',
    showAll: '显示/隐藏全部预设',
    import: '导入本地配置',
    export: '导出配置文件',
    cloudLoad: '从服务器加载',
    langSwitch: 'EN / 中文',
    bankLabel: '频道',
    allBanks: '全部',
    saveTitle: '保存预设 #{n} 到 {bank}',
    saveInfo: '频率: {freq} MHz',
    save: '保存',
    cancel: '取消',
    savedToast: '预设 <strong>#{n}</strong>{name} 已保存到 <b>{bank}</b>{ant}',
    savedName: ' <i>({name})</i>',
    antSuffix: ' (天线 {ant})',
    hiddenToast: '预设按钮已隐藏。',
    restoredToast: '预设按钮已恢复显示。',
    nameUpdated: '预设 #{n} 的电台名已更新为 <strong>{name}</strong>。',
    nameEditTitle: '编辑预设 #{n} 的电台名：',
    nameEmpty: '（空）',
    exported: '已导出全部 {banks} 个 bank（每个 {count} 个预设）。',
    imported: '成功导入 <strong>{n}</strong> 个 bank{format}。',
    formatConfig: '（配置格式）',
    formatLegacy: '（旧格式）',
    importError: '导入预设数据出错：{msg}',
    storageError: '保存预设失败：{msg}',
    loadProgress: '正在从服务端加载配置...',
    loadSuccess: '已从服务端加载配置（{n} 个 bank）<br><small>{path}</small>',
    loadError: '<strong>未找到配置文件</strong><br>路径：<code>{path}</code><br><br>请将 <code>presets_config.json</code> 放到插件目录：<br><code>/js/plugins/ButtonPresets/</code><br><strong>如果以上无误，那么注意是否脚本出错了！</strong>',
    hideSettingsLabel: '隐藏预设按钮',
    hideSettingsTooltip: '如果你不想使用预设按钮，请启用此项。',
    showAllSettingsLabel: '显示全部预设',
    showAllSettingsTooltip: '启用后在屏幕上显示所有 bank 的预设。',
    dataLossTitle: '确认应用配置',
    dataLossInfo: '配置会把预设数从 {oldPresets} 改为 {newPresets}，bank 数从 {oldBanks} 改为 {newBanks}。\n超出新范围的预设和 bank 会被删除，确定继续吗？',
    continue: '继续',
    renameBank: '重命名当前频道',
    renameBankTitle: '重命名频道“{bank}”',
    renameBankInfo: '留空则恢复默认字母名称。',
    bankRenamed: '频道“{bank}”已重命名为 <strong>{name}</strong>。',
    bankRenamedDefault: '频道“{bank}”已恢复默认名称。',
    renameBankDisabled: '“显示全部”模式下无法重命名，请先切回单个频道。'
  },
  en: {
    menu: 'Menu',
    showAll: 'Show/Hide All Presets',
    import: 'Import Local Config',
    export: 'Export Config',
    cloudLoad: 'Load From Server',
    langSwitch: 'EN / 中文',
    bankLabel: 'Bank',
    allBanks: 'All',
    saveTitle: 'Save preset #{n} to {bank}',
    saveInfo: 'Frequency: {freq} MHz',
    save: 'Save',
    cancel: 'Cancel',
    savedToast: 'Preset <strong>#{n}</strong>{name} saved to <b>{bank}</b>{ant}',
    savedName: ' <i>({name})</i>',
    antSuffix: ' (Ant {ant})',
    hiddenToast: 'Preset Buttons hidden.',
    restoredToast: 'Preset Buttons restored.',
    nameUpdated: 'Station name for preset #{n} updated to <strong>{name}</strong>.',
    nameEditTitle: 'Edit station name for preset #{n}:',
    nameEmpty: '(empty)',
    exported: 'All {banks} banks ({count} presets each) exported successfully.',
    imported: 'Successfully imported <strong>{n}</strong> bank(s){format}.',
    formatConfig: ' (config format)',
    formatLegacy: ' (legacy format)',
    importError: 'Error importing preset data: {msg}',
    storageError: 'Unable to save presets: {msg}',
    loadProgress: 'Loading config from server...',
    loadSuccess: 'Config loaded from server ({n} banks)<br><small>{path}</small>',
    loadError: '<strong>Config file not found</strong><br>Path: <code>{path}</code><br><br>Please put <code>presets_config.json</code> in the plugin folder:<br><code>/js/plugins/ButtonPresets/</code><br><strong>If the path is correct, check the browser console for script errors.</strong>',
    hideSettingsLabel: 'Hide Preset Buttons',
    hideSettingsTooltip: 'Enable if you do not want to use the preset buttons.',
    showAllSettingsLabel: 'Show All Presets',
    showAllSettingsTooltip: 'Enable to display all preset banks on screen.',
    dataLossTitle: 'Apply configuration?',
    dataLossInfo: 'This config changes presets from {oldPresets} to {newPresets} and banks from {oldBanks} to {newBanks}.\nPresets and banks outside the new range will be deleted. Continue?',
    continue: 'Continue',
    renameBank: 'Rename Current Bank',
    renameBankTitle: 'Rename bank "{bank}"',
    renameBankInfo: 'Leave empty to use the default letter.',
    bankRenamed: 'Bank "{bank}" renamed to <strong>{name}</strong>.',
    bankRenamedDefault: 'Bank "{bank}" restored to its default name.',
    renameBankDisabled: 'Cannot rename while "Show all" is enabled. Switch back to a single bank first.'
  }
};

function t(key) {
  return (i18n[currentLang] && i18n[currentLang][key]) || key;
}

function tf(key, vars) {
  const data = vars || {};
  return t(key).replace(/\{(\w+)\}/g, function (match, name) {
    return Object.prototype.hasOwnProperty.call(data, name) ? String(data[name]) : match;
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (chr) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[chr];
  });
}

// Additional styles
let stylePresetsLayout = document.createElement('style');
stylePresetsLayout.textContent = `
  #bpp-presets-container {
    width: 100%;
    margin-top: 20px;
    padding: 14px 10px;
    border-top: 1px solid rgba(255,255,255,0.08);
    clear: both;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .bpp-bank-title {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text);
    text-align: center;
    padding: 0 0 10px 0;
    width: 100%;
    opacity: 0.7;
  }

  .bpp-bank-title .bpp-bank-label-prefix {
    font-size: 12px;
    opacity: 0.5;
    margin-right: 6px;
    font-weight: 600;
  }

  #bpp-presets-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    width: 100%;
    margin: 0;
    min-height: 50px;
  }

  .bpp-preset-btn {
    width: 92px;
    height: 60px;
    min-width: 92px;
    background: rgba(30,30,30,0.6);
    border: 1px solid rgba(255,255,255,0.15);
    color: var(--color-text);
    border-radius: 6px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    transition: all 0.2s;
    padding: 2px 6px;
    position: relative;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.2;
    flex-shrink: 0;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
    touch-action: manipulation;
  }

  .bpp-preset-btn:hover {
    border-color: var(--color-4);
    background: rgba(59, 165, 252, 0.1);
  }

  .bpp-preset-btn.bpp-preset-active {
    border: 2px solid var(--color-4) !important;
    background: rgba(59, 165, 252, 0.3) !important;
    box-shadow: 0 0 15px rgba(59, 165, 252, 0.6);
    transform: scale(1.03);
    z-index: 20;
    padding: 1px 5px;
  }

  .bpp-preset-btn .bpp-preset-freq {
    font-size: 15px;
    font-weight: 700;
    line-height: 1.2;
  }

  .bpp-preset-btn .bpp-preset-name {
    font-size: 11px;
    opacity: 0.85;
    margin-top: 2px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
    line-height: 1.1;
  }

  .bpp-preset-btn .bpp-preset-ant {
    position: absolute;
    top: 2px;
    right: 4px;
    font-size: 9px;
    opacity: 0.5;
  }

  .bpp-control-card {
    width: 92px;
    height: 60px;
    border: 1px solid var(--color-4);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 4px;
    box-sizing: border-box;
    background: rgba(59, 165, 252, 0.12);
    flex-shrink: 0;
  }

  .bpp-bank-card select {
    width: 100%;
    background: rgba(0,0,0,0.6);
    color: var(--color-text);
    border: 1px solid rgba(59, 165, 252, 0.4);
    font-size: 11px;
    padding: 3px 4px;
    text-align: center;
    border-radius: 3px;
    outline: none;
    cursor: pointer;
    color-scheme: dark;
  }

  .bpp-bank-card select:hover {
    border-color: var(--color-4);
  }

  .bpp-bank-card .bpp-bank-card-label {
    font-size: 10px;
    opacity: 0.6;
    margin-bottom: -2px;
  }

  .bpp-menu-card {
    cursor: pointer;
    transition: all 0.2s;
    position: relative;
  }

  .bpp-menu-card.bpp-dropdown-open {
    z-index: 99999;
  }

  .bpp-menu-card:hover {
    background: rgba(59, 165, 252, 0.25);
    border-color: var(--color-4);
  }

  .bpp-menu-card .bpp-menu-icon {
    font-size: 16px;
    margin-bottom: 2px;
  }

  .bpp-menu-card .bpp-menu-label {
    font-size: 12px;
    opacity: 0.8;
    font-weight: 600;
  }

  .bpp-menu-dropdown {
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    margin-bottom: 4px;
    background: #1c1c1c;
    border: 1px solid #444;
    border-radius: 6px;
    min-width: 170px;
    z-index: 99999;
    box-shadow: 0 8px 30px rgba(0,0,0,0.6);
    overflow: hidden;
    display: none;
  }

  .bpp-menu-dropdown.show {
    display: block;
  }

  .bpp-menu-dropdown button {
    display: block;
    width: 100%;
    padding: 10px 14px;
    background: none;
    border: none;
    border-bottom: 1px solid #333;
    color: #eee;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s;
    white-space: nowrap;
    height: auto;
    line-height: 1.4;
    min-width: auto;
  }

  .bpp-menu-dropdown button:last-child {
    border-bottom: none;
  }

  .bpp-menu-dropdown button:hover {
    background: #333;
  }

  .bpp-menu-dropdown button i {
    width: 18px;
    margin-right: 6px;
    opacity: 0.7;
  }

  .bpp-prompt-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .bpp-prompt-box {
    background: #1c1c1c;
    border: 1px solid #444;
    border-radius: 8px;
    padding: 16px;
    min-width: 260px;
    max-width: 90vw;
    color: #eee;
    box-shadow: 0 8px 30px rgba(0,0,0,0.6);
  }
  .bpp-prompt-box .prompt-title {
    font-size: 14px;
    font-weight: 600;
    margin-bottom: 8px;
  }
  .bpp-prompt-box .prompt-info {
    font-size: 12px;
    opacity: 0.8;
    margin-bottom: 10px;
    white-space: pre-line;
  }
  .bpp-prompt-box input {
    width: 100%;
    box-sizing: border-box;
    padding: 8px;
    font-size: 14px;
    background: rgba(0,0,0,0.6);
    border: 1px solid #555;
    border-radius: 4px;
    color: #eee;
    margin-bottom: 12px;
  }
  .bpp-prompt-box .prompt-buttons {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }
  .bpp-prompt-box button {
    padding: 8px 16px;
    font-size: 13px;
    border-radius: 4px;
    border: 1px solid #555;
    background: #2a2a2a;
    color: #eee;
    cursor: pointer;
  }
  .bpp-prompt-box button.primary {
    background: var(--color-4, #3ba5fc);
    border-color: var(--color-4, #3ba5fc);
    color: #fff;
  }

  @media (max-width: 400px) {
    .bpp-preset-btn .bpp-preset-freq { font-size: 17px; }
    .bpp-preset-btn .bpp-preset-name { font-size: 12px; }
    .bpp-preset-btn .bpp-preset-ant  { font-size: 11px; }
    .bpp-bank-card select { font-size: 13px; padding: 4px 5px; }
    .bpp-bank-card .bpp-bank-card-label { font-size: 12px; }
    .bpp-menu-card .bpp-menu-icon { font-size: 18px; }
    .bpp-menu-card .bpp-menu-label { font-size: 12px; }
  }
`;
document.head.appendChild(stylePresetsLayout);

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;

// ===== 自定义弹层 =====
function showPresetPrompt(title, infoText, suggestedName) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'bpp-prompt-overlay';

    const box = document.createElement('div');
    box.className = 'bpp-prompt-box';

    const titleEl = document.createElement('div');
    titleEl.className = 'prompt-title';
    titleEl.textContent = title;
    box.appendChild(titleEl);

    if (infoText) {
      const infoEl = document.createElement('div');
      infoEl.className = 'prompt-info';
      infoEl.textContent = infoText;
      box.appendChild(infoEl);
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.value = suggestedName || '';
    box.appendChild(input);

    const buttons = document.createElement('div');
    buttons.className = 'prompt-buttons';

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = t('cancel');
    cancelBtn.addEventListener('click', function() {
      cleanup();
      resolve(null);
    });

    const okBtn = document.createElement('button');
    okBtn.className = 'primary';
    okBtn.textContent = t('save');
    okBtn.addEventListener('click', function() {
      const v = input.value;
      cleanup();
      resolve(v);
    });

    buttons.appendChild(cancelBtn);
    buttons.appendChild(okBtn);
    box.appendChild(buttons);

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    setTimeout(() => input.focus({ preventScroll: true }), 50);

    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        const v = input.value;
        cleanup();
        resolve(v);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cleanup();
        resolve(null);
      }
    });

    function cleanup() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
  });
}

// ===== Confirm dialog (used before a config shrinks the preset/bank count) =====
function showConfirmPrompt(title, infoText) {
  return new Promise(function (resolve) {
    const overlay = document.createElement('div');
    overlay.className = 'bpp-prompt-overlay';

    const box = document.createElement('div');
    box.className = 'bpp-prompt-box';

    const titleEl = document.createElement('div');
    titleEl.className = 'prompt-title';
    titleEl.textContent = title;
    box.appendChild(titleEl);

    if (infoText) {
      const infoEl = document.createElement('div');
      infoEl.className = 'prompt-info';
      infoEl.textContent = infoText;
      box.appendChild(infoEl);
    }

    const buttons = document.createElement('div');
    buttons.className = 'prompt-buttons';

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = t('cancel');

    const okBtn = document.createElement('button');
    okBtn.className = 'primary';
    okBtn.textContent = t('continue');

    function finish(value) {
      document.removeEventListener('keydown', onKey);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      resolve(value);
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        finish(true);
      }
    }

    cancelBtn.addEventListener('click', function () { finish(false); });
    okBtn.addEventListener('click', function () { finish(true); });

    buttons.appendChild(cancelBtn);
    buttons.appendChild(okBtn);
    box.appendChild(buttons);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey);
    setTimeout(function () { okBtn.focus({ preventScroll: true }); }, 50);
  });
}

// ===== Layout structure =====
let buttonWrapper = document.createElement("div");
buttonWrapper.id = "bpp-presets-container";

let bankTitleEl = document.createElement("div");
bankTitleEl.className = "bpp-bank-title";
bankTitleEl.innerHTML = '<span class="bpp-bank-label-prefix">' + t('bankLabel') + ': </span><span class="bpp-bank-name-text">A</span>';

let buttonContainer = document.createElement("div");
buttonContainer.id = "bpp-presets-grid";
buttonContainer.style.display = "flex";
buttonContainer.style.flexWrap = "wrap";
buttonContainer.style.gap = "8px";
buttonContainer.style.width = "100%";
buttonContainer.style.justifyContent = "center";

buttonWrapper.appendChild(bankTitleEl);
buttonWrapper.appendChild(buttonContainer);

// ===== localStorage helpers =====
function emptyBank(count) {
  return {
    values: Array(count).fill(87.5),
    antennas: Array(count).fill(''),
    ps: Array(count).fill(''),
    stationNames: Array(count).fill('')
  };
}

// Accepts numbers/strings/null/missing entries and always returns exactly `count` items.
function normalizeBankData(source, count) {
  const data = source && typeof source === 'object' ? source : {};
  const arrays = {
    values: Array.isArray(data.values) ? data.values : [],
    antennas: Array.isArray(data.antennas) ? data.antennas : [],
    ps: Array.isArray(data.ps) ? data.ps : [],
    stationNames: Array.isArray(data.stationNames) ? data.stationNames : []
  };

  const result = emptyBank(count);
  for (let i = 0; i < count; i++) {
    const freq = parseFloat(arrays.values[i]);
    result.values[i] = Number.isFinite(freq) ? freq : 87.5;
    ['antennas', 'ps', 'stationNames'].forEach(function (key) {
      const value = arrays[key][i];
      result[key][i] = value === null || value === undefined ? '' : String(value);
    });
  }
  return result;
}

const warnedBankData = new Set();

function getStoredData(bank) {
  try {
    const raw = localStorage.getItem(bankKey(bank));
    return normalizeBankData(raw ? JSON.parse(raw) : null, presetCount);
  } catch (e) {
    if (!warnedBankData.has(bank)) {
      warnedBankData.add(bank);
      console.warn(`[${pluginName}] Invalid preset data for bank ${bank}, using defaults:`, e);
    }
    return emptyBank(presetCount);
  }
}

function saveToLocalStorage(bank, buttonValues, antennaValues, psValues, stationNameValues) {
  try {
    localStorage.setItem(bankKey(bank), JSON.stringify(normalizeBankData({
      values: buttonValues,
      antennas: antennaValues,
      ps: psValues,
      stationNames: stationNameValues
    }, presetCount)));
  } catch (e) {
    console.warn(`[${pluginName}] Unable to save presets for bank ${bank}:`, e);
    if (typeof sendToast === 'function') {
      sendToast('error', 'Preset Buttons', tf('storageError', { msg: e.message }), false, true);
    }
  }
}

let currentBank = 'A';

function getBankDisplayNames() {
  const stored = localStorage.getItem('bppBankNames');
  let customNames = [];
  if (stored) {
    try { customNames = JSON.parse(stored); } catch(e) { customNames = []; }
  }
  if (!Array.isArray(customNames)) customNames = [];
  const letterNames = bankKeys.slice(0, bankQuantity);
  const result = [];
  for (let i = 0; i < bankQuantity; i++) {
    const custom = customNames[i] === null || customNames[i] === undefined ? '' : String(customNames[i]).trim();
    const fallback = defaultBankNames[i] ? String(defaultBankNames[i]).trim() : '';
    result.push(custom || fallback || letterNames[i]);
  }
  return result;
}

let bankNames = bankKeys.slice(0, bankQuantity);
let bankDisplayNames = getBankDisplayNames();

// ===== 完整性检查（无版本号）=====
function isLocalStorageComplete() {
  try {
    // 1. UI 状态必须存在
    if (localStorage.getItem(DISPLAY_ALL_KEY) === null) return false;
    if (localStorage.getItem(DISPLAY_KEY_ButtonPresets) === null) return false;
    if (localStorage.getItem(SAVED_BANK_KEY) === null) return false;

    // 2. SavedDefaultBank 必须是合法 bank
    const savedBank = localStorage.getItem(SAVED_BANK_KEY);
    if (!bankNames.includes(savedBank)) return false;

    // 3. 每个 bank 的数据必须存在且能被 JSON.parse，长度正确
    for (const bank of bankNames) {
      const raw = localStorage.getItem(`bppBank${bank}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.values)) return false;
      if (parsed.values.length !== presetCount) return false;
    }

    // 4. bank 名可选，如果存在必须是合法 JSON 数组
    const bankNamesRaw = localStorage.getItem('bppBankNames');
    if (bankNamesRaw !== null) {
      const parsedNames = JSON.parse(bankNamesRaw);
      if (!Array.isArray(parsedNames)) return false;
    }

    return true;
  } catch (e) {
    console.warn(`[${pluginName}] localStorage integrity check failed:`, e);
    return false;
  }
}

function getCurrentAntennaValue() {
  const dataAntInput = document.querySelector('.data-ant input');
  if (dataAntInput) {
    const currentAntennaText = dataAntInput.value || dataAntInput.placeholder;
    const options = document.querySelectorAll('.data-ant li.option');
    for (let option of options) {
      if (option.textContent.trim() === currentAntennaText.trim()) {
        return !optionSaveAntenna ? '0' : (option.getAttribute('data-value') || '0');
      }
    }
  }
  return '0';
}

// ===== Update buttons =====
function updateButtons() {
  buttonContainer.innerHTML = '';
  buttonContainer.classList.toggle('bpp-show-all-presets', bankDisplayAll);
  let buttonRows = 1;

  if (bankDisplayAll) {
    buttonRows = bankQuantity || 3;
  } else {
    buttonRows = 1;
  }

  for (let iAll = 0; iAll < buttonRows; iAll++) {
    // 局部变量保存本行 bank，避免污染 currentBank
    let bankForThisRow = bankDisplayAll ? bankNames[iAll] : currentBank;

    let storedData = getStoredData(bankForThisRow);
    let buttonValues = storedData.values;
    let antennaValues = storedData.antennas || [];
    let psValues = storedData.ps;
    let stationNameValues = storedData.stationNames || [];

    for (let i = 0; i < presetCount; i++) {
      (function(index, buttonBank) {
        let button = document.createElement("button");
        const buttonId = bankDisplayAll ? `bpp-setFrequencyButton${buttonBank}${index}` : `bpp-setFrequencyButton${index}`;
        button.id = buttonId;
        button.classList.add('bpp-preset-btn');

        updateButton(button, buttonValues[index], index);

        async function promptSavePreset() {
          const dataFrequencyElement = document.getElementById('data-frequency');
          const dataPsElement = document.getElementById('data-ps');
          const dataStationNameElement = document.getElementById('data-station-name');
          const dataFrequency = dataFrequencyElement ? dataFrequencyElement.textContent : '87.5';
          const dataPs = dataPsElement ? dataPsElement.textContent : '';

          const newFrequency = parseFloat(dataFrequency) || 87.5;
          const newAntenna = getCurrentAntennaValue();
          const newPs = dataPs;

          const autoStationName = (dataStationNameElement && dataStationNameElement.offsetParent !== null)
            ? dataStationNameElement.textContent.trim()
            : dataPs.trim();
          const suggestedName = stationNameValues[index] || autoStationName;

          const bankLabel = bankDisplayNames[bankNames.indexOf(buttonBank)] || buttonBank;

          const userInput = await showPresetPrompt(
            tf('saveTitle', { n: index + 1, bank: bankLabel }),
            tf('saveInfo', { freq: newFrequency }),
            suggestedName
          );

          if (userInput === null) {
            return;
          }

          buttonValues[index] = newFrequency;
          antennaValues[index] = newAntenna;
          psValues[index] = newPs;
          stationNameValues[index] = userInput.trim() || autoStationName;

          updateButton(button, buttonValues[index], index);
          saveToLocalStorage(buttonBank, buttonValues, antennaValues, psValues, stationNameValues);

          if (typeof sendToast === 'function') {
            const antennaNumber = getCurrentAntennaValue();
            const antennaText = optionSaveAntenna
              ? (optionAntennaDisplay === 'letter'
                  ? String.fromCharCode(65 + Number(antennaNumber))
                  : Number(antennaNumber) + 1)
              : '';
            const nameText = stationNameValues[index]
              ? tf('savedName', { name: escapeHtml(stationNameValues[index]) })
              : '';
            sendToast('info', 'Preset Buttons',
              tf('savedToast', {
                n: index + 1,
                name: nameText,
                bank: escapeHtml(bankLabel),
                ant: optionSaveAntenna ? tf('antSuffix', { ant: antennaText }) : ''
              }),
              false, false);
          }
          console.log(`[${pluginName}] Preset saved:`,
            buttonValues[index] + ` (${getCurrentAntennaValue()})`,
            buttonBank, (index + 1), stationNameValues[index]);
        }

        if (!isIOS) {
          button.addEventListener('click', function() {
            const presetInput = buttonValues[index];
            const antennaInput = antennaValues[index];

            if (socket.readyState === WebSocket.OPEN) {
              socket.send("T" + (Math.round((presetInput).toFixed(3) * 1000)));
              if (optionSaveAntenna && antennaInput && antennaInput !== getCurrentAntennaValue()) socket.send("Z" + antennaInput);
            }

            lastUsedPreset = {bank: buttonBank, index: index};

            setTimeout(highlightActivePreset, 200);
          });

          button.addEventListener('contextmenu', function(e) {
            e.preventDefault();
            promptSavePreset();
          });
        } else {
          let longPressTimer = null;
          let touchStartX = 0;
          let touchStartY = 0;
          let touchMoved = false;
          let touchLongPressFired = false;

          let mouseLongPressTimer = null;
          let mouseLongPressFired = false;

          const LONG_PRESS_THRESHOLD = 500;
          const MOVE_CANCEL_THRESHOLD = 10;

          button.addEventListener('touchstart', function(e) {
            const touch = e.touches[0];
            touchStartX = touch.clientX;
            touchStartY = touch.clientY;
            touchMoved = false;
            touchLongPressFired = false;

            longPressTimer = setTimeout(() => {
              if (!touchMoved) {
                touchLongPressFired = true;
                promptSavePreset();
              }
            }, LONG_PRESS_THRESHOLD);
          }, { passive: true });

          button.addEventListener('touchmove', function(e) {
            const touch = e.touches[0];
            const dx = touch.clientX - touchStartX;
            const dy = touch.clientY - touchStartY;
            if (Math.sqrt(dx * dx + dy * dy) > MOVE_CANCEL_THRESHOLD) {
              touchMoved = true;
              clearTimeout(longPressTimer);
            }
          }, { passive: true });

          button.addEventListener('touchend', function(e) {
            clearTimeout(longPressTimer);
            if (!touchMoved && !touchLongPressFired) {
              recallPreset();
            }
          });

          button.addEventListener('touchcancel', function() {
            clearTimeout(longPressTimer);
            touchMoved = true;
          });

          button.addEventListener('mousedown', function(e) {
            e.preventDefault();
            mouseLongPressFired = false;

            mouseLongPressTimer = setTimeout(() => {
              mouseLongPressFired = true;
              promptSavePreset();
            }, LONG_PRESS_THRESHOLD);
          });

          button.addEventListener('mouseup', function(e) {
            clearTimeout(mouseLongPressTimer);
            if (!mouseLongPressFired) {
              recallPreset();
            }
          });

          function recallPreset() {
            const presetInput = buttonValues[index];
            const antennaInput = antennaValues[index];

            if (socket.readyState === WebSocket.OPEN) {
              socket.send("T" + (Math.round((presetInput).toFixed(3) * 1000)));
              if (optionSaveAntenna && antennaInput && antennaInput !== getCurrentAntennaValue()) {
                socket.send("Z" + antennaInput);
              }
            }

            lastUsedPreset = { bank: buttonBank, index: index };

            setTimeout(highlightActivePreset, 10);
          }
        }

        button.addEventListener('mousedown', function(e) {
          if (e.button === 1 || e.ctrlKey || (e.shiftKey && e.button === 0)) {
            if (e.button === 1 || (e.shiftKey && e.button === 0)) {
              buttonValues[index] = 87.5;
              antennaValues[index] = '';
              psValues[index] = '';
              stationNameValues[index] = '';
            } else if (e.ctrlKey) {
              let dataFrequencyElement = document.getElementById('data-frequency');
              let dataPsElement = document.getElementById('data-ps');
              let dataStationNameElement = document.getElementById('data-station-name');
              let dataFrequency = dataFrequencyElement ? dataFrequencyElement.textContent : '87.5';
              let dataPs = dataPsElement ? dataPsElement.textContent : '';

              buttonValues[index] = parseFloat(dataFrequency) || 87.5;
              antennaValues[index] = getCurrentAntennaValue();
              psValues[index] = dataPs;
              if (!stationNameValues[index]) {
                stationNameValues[index] = (dataStationNameElement && dataStationNameElement.offsetParent !== null)
                  ? dataStationNameElement.textContent.trim()
                  : dataPs.trim();
              }
            }
            updateButton(button, buttonValues[index], index);
            saveToLocalStorage(buttonBank, buttonValues, antennaValues, psValues, stationNameValues);
          }
        });

        function updateButton(button, value, index) {
          const antennaInput = antennaValues[index];
          const psValue = psValues[index] || '';
          const stationName = stationNameValues[index] || '';
          const displayName = stationName.trim() || psValue.trim();

          button.innerHTML = '';
          button.style.position = "relative";
          button.style.padding = '';
          button.style.backgroundColor = '';

          if (antennaInput && optionSaveAntenna) {
            const antSpan = document.createElement('span');
            antSpan.className = 'bpp-preset-ant';
            antSpan.textContent = optionAntennaDisplay === 'letter'
              ? String.fromCharCode(65 + Number(antennaInput))
              : Number(antennaInput) + 1;
            button.appendChild(antSpan);
          }

          const freqSpan = document.createElement('span');
          freqSpan.className = 'bpp-preset-freq';
          freqSpan.textContent = formatValue(value).trim();
          button.appendChild(freqSpan);

          if (displayName) {
            const nameSpan = document.createElement('span');
            nameSpan.className = 'bpp-preset-name';
            nameSpan.textContent = displayName;
            button.appendChild(nameSpan);
          }
        }

        function formatValue(value) {
          value = Number(value);
          if (!Number.isFinite(value)) {
            value = 87.5;
          }

          let fixedValue;

          switch (true) {
            case (value <= 27):
              fixedValue = value.toFixed(4);
              break;
            case (value > 27 && value < 76):
              fixedValue = value.toFixed(3);
              break;
            case (value >= 76 && value <= 108):
              fixedValue = value.toFixed(2);
              break;
            default:
              fixedValue = value.toFixed(3);
          }

          return fixedValue.endsWith('0') ? fixedValue.slice(0, -1) : fixedValue;
        }

        if (enableStationNameEdit && !isIOS) {
          button.addEventListener('dblclick', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const currentName = stationNameValues[index] || psValues[index] || '';
            const newName = prompt(tf('nameEditTitle', { n: index + 1 }), currentName);
            if (newName !== null) {
              stationNameValues[index] = newName.trim();
              updateButton(button, buttonValues[index], index);
              saveToLocalStorage(buttonBank, buttonValues, antennaValues, psValues, stationNameValues);
              if (typeof sendToast === 'function') {
                sendToast('info', 'Preset Buttons', tf('nameUpdated', {
                  n: index + 1,
                  name: newName.trim() ? escapeHtml(newName.trim()) : t('nameEmpty')
                }), false, false);
              }
            }
          });
        }

        buttonContainer.appendChild(button);
      })(i, bankForThisRow);
    }
  }
  createBankSelectCard();
  createMenuCard();

  if (!lastUsedPreset || (lastUsedPreset && lastUsedPreset.bank === currentBank)) {
    setTimeout(highlightActivePreset, 200);
  }
}

// ===== Bank Selector Card =====
function createBankSelectCard() {
  const existing = document.getElementById('bpp-bank-select-card');
  if (existing) existing.remove();

  const card = document.createElement('div');
  card.id = 'bpp-bank-select-card';
  card.className = 'bpp-control-card bpp-bank-card';
  if (bankDisplayAll) card.style.display = 'none';

  const label = document.createElement('div');
  label.className = 'bpp-bank-card-label';
  label.textContent = t('bankLabel');
  card.appendChild(label);

  const select = document.createElement('select');
  bankDisplayNames.forEach((displayName, i) => {
    const opt = document.createElement('option');
    opt.value = bankNames[i];
    opt.textContent = displayName;
    if (bankNames[i] === currentBank) opt.selected = true;
    select.appendChild(opt);
  });

  select.addEventListener('change', function(e) {
    currentBank = e.target.value;
    SavedDefaultBank = currentBank;
    localStorage.setItem(SAVED_BANK_KEY, SavedDefaultBank);
    updateBankTitle();
    updateButtons();
    setTimeout(highlightActivePreset, 100);
  });

  card.appendChild(select);
  const menuEl = document.getElementById('bpp-menu-card');
  if (menuEl) {
    buttonContainer.insertBefore(card, menuEl);
  } else {
    buttonContainer.appendChild(card);
  }
}

// 全局只注册一次：点击页面其它位置时关闭已打开的菜单
document.addEventListener('click', function () {
  document.querySelectorAll('.bpp-menu-dropdown.show').forEach(function (el) {
    el.classList.remove('show');
  });
  document.querySelectorAll('.bpp-menu-card.bpp-dropdown-open').forEach(function (el) {
    el.classList.remove('bpp-dropdown-open');
  });
});

// ===== Menu Card =====
function createMenuCard() {
  const existing = document.getElementById('bpp-menu-card');
  if (existing) existing.remove();

  const card = document.createElement('div');
  card.id = 'bpp-menu-card';
  card.className = 'bpp-control-card bpp-menu-card';
  card.style.position = 'relative';

  const icon = document.createElement('div');
  icon.className = 'bpp-menu-icon';
  icon.innerHTML = '<i class="fa-solid fa-bars"></i>';
  card.appendChild(icon);

  const label = document.createElement('div');
  label.className = 'bpp-menu-label';
  label.textContent = t('menu');
  card.appendChild(label);

  const dropdown = document.createElement('div');
  dropdown.className = 'bpp-menu-dropdown';
  dropdown.innerHTML = `
    <button id="menu-toggle-display-all"><i class="fa-solid fa-table-cells"></i>${t('showAll')}</button>
    <button id="menu-rename-bank"><i class="fa-solid fa-pen"></i>${t('renameBank')}</button>
    <button id="menu-import"><i class="fa-solid fa-file-import"></i>${t('import')}</button>
    <button id="menu-export"><i class="fa-solid fa-file-export"></i>${t('export')}</button>
    <button id="menu-cloud-load"><i class="fa-solid fa-cloud-arrow-down"></i>${t('cloudLoad')}</button>
    <button id="menu-lang-switch"><i class="fa-solid fa-language"></i>${t('langSwitch')}</button>
  `;
  card.appendChild(dropdown);

  if (bankDisplayAll) {
    dropdown.querySelector('#menu-rename-bank').style.display = 'none';
  }

  card.addEventListener('click', function(e) {
    e.stopPropagation();
    const isOpen = dropdown.classList.toggle('show');
    card.classList.toggle('bpp-dropdown-open', isOpen);
  });

  dropdown.querySelector('#menu-toggle-display-all').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');
    setDisplayAll(!bankDisplayAll);
  });
  dropdown.querySelector('#menu-rename-bank').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');
    renameCurrentBank();
  });
  dropdown.querySelector('#menu-import').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');
    createFileInputAndImport();
  });
  dropdown.querySelector('#menu-export').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');
    exportLocalStorageToFile();
  });
  dropdown.querySelector('#menu-cloud-load').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');
    manualLoadFromServer();
  });

  // ===== EN/CN 切换 =====
  dropdown.querySelector('#menu-lang-switch').addEventListener('click', function(e) {
    e.stopPropagation();
    dropdown.classList.remove('show');
    card.classList.remove('bpp-dropdown-open');

    currentLang = currentLang === 'cn' ? 'en' : 'cn';
    localStorage.setItem(LANG_KEY, currentLang);

    applyLanguage();
  });

  buttonContainer.appendChild(card);
}

// ===== Rename current bank =====
async function renameCurrentBank() {
  if (bankDisplayAll) {
    if (typeof sendToast === 'function') {
      sendToast('info', 'Preset Buttons', t('renameBankDisabled'), false, false);
    }
    return;
  }

  const bank = currentBank;
  const index = bankNames.indexOf(bank);
  if (index === -1) return;

  const oldDisplayName = bankDisplayNames[index] || bank;

  const input = await showPresetPrompt(
    tf('renameBankTitle', { bank: oldDisplayName }),
    t('renameBankInfo'),
    oldDisplayName
  );
  if (input === null) return;

  let names = [];
  try {
    const stored = JSON.parse(localStorage.getItem('bppBankNames'));
    if (Array.isArray(stored)) {
      names = stored.map(function (value) {
        return value === null || value === undefined ? '' : String(value);
      });
    }
  } catch (e) {
    names = [];
  }
  while (names.length < bankQuantity) names.push('');
  names[index] = input.trim();
  try {
    localStorage.setItem('bppBankNames', JSON.stringify(names));
  } catch (e) {
    if (typeof sendToast === 'function') {
      sendToast('error', 'Preset Buttons', tf('storageError', { msg: e.message }), false, true);
    }
    return;
  }

  bankDisplayNames = getBankDisplayNames();
  updateButtons();
  updateBankTitle();

  if (typeof sendToast === 'function') {
    const newDisplayName = bankDisplayNames[index] || bank;
    if (input.trim()) {
      sendToast('info', 'Preset Buttons', tf('bankRenamed', {
        bank: escapeHtml(oldDisplayName),
        name: escapeHtml(newDisplayName)
      }), false, false);
    } else {
      sendToast('info', 'Preset Buttons', tf('bankRenamedDefault', {
        bank: escapeHtml(oldDisplayName)
      }), false, false);
    }
  }
}

// ===== 切换语言后刷新所有动态文案 =====
function applyLanguage() {
  refreshSettingsLabels();
  updateButtons();
  updateBankTitle();
}

// ===== 显示全部 切换 =====
function setDisplayAll(enabled) {
  if (enabled) {
    SavedDefaultBank = currentBank;
    localStorage.setItem(SAVED_BANK_KEY, SavedDefaultBank);
    bankDisplayAll = true;
  } else {
    bankDisplayAll = false;
    currentBank = SavedDefaultBank || 'A';
  }

  localStorage.setItem(DISPLAY_ALL_KEY, bankDisplayAll);

  const bankCard = document.getElementById('bpp-bank-select-card');
  if (bankCard) bankCard.style.display = bankDisplayAll ? 'none' : '';

  updateButtons();
  updateBankTitle();
  setTimeout(highlightActivePreset, 200);
}

// ===== Init =====
// 从 localStorage 恢复状态
bankDisplayAll = localStorage.getItem(DISPLAY_ALL_KEY) === 'true';
SavedDefaultBank = localStorage.getItem(SAVED_BANK_KEY) || 'A';

if (!bankNames.includes(SavedDefaultBank)) {
  SavedDefaultBank = 'A';
  localStorage.setItem(SAVED_BANK_KEY, 'A');
}

currentBank = SavedDefaultBank;

updateButtons();
updateBankTitle();

startFrequencyMonitoring();

function highlightActivePreset() {
  const dataFrequencyElement = document.getElementById('data-frequency');
  if (!optionHighlightSelectedPreset || !dataFrequencyElement) return;

  const currentFrequency = parseFloat(dataFrequencyElement.textContent) || 0;

  const allButtons = document.querySelectorAll('#bpp-presets-grid .bpp-preset-btn');
  allButtons.forEach(btn => btn.classList.remove('bpp-preset-active'));

  if (lastUsedPreset) {
    const lastPresetData = getStoredData(lastUsedPreset.bank);
    if (lastPresetData.values && lastPresetData.values[lastUsedPreset.index] !== undefined) {
      const lastPresetFreq = parseFloat(lastPresetData.values[lastUsedPreset.index]) || 0;

      if (Math.abs(currentFrequency - lastPresetFreq) < 0.001) {
        const buttonId = bankDisplayAll ?
          `bpp-setFrequencyButton${lastUsedPreset.bank}${lastUsedPreset.index}` :
          `bpp-setFrequencyButton${lastUsedPreset.index}`;
        const button = document.getElementById(buttonId);
        if (button) {
          button.classList.add('bpp-preset-active');
        }
        return;
      }
    }
  }

  if (bankDisplayAll) {
    for (let bankIndex = 0; bankIndex < bankQuantity; bankIndex++) {
      const bank = bankNames[bankIndex];
      const storedData = getStoredData(bank);
      const buttonValues = storedData.values || [];

      for (let i = 0; i < buttonValues.length && i < presetCount; i++) {
        const presetFreq = parseFloat(buttonValues[i]) || 0;

        if (Math.abs(currentFrequency - presetFreq) < 0.001) {
          const button = document.getElementById(`bpp-setFrequencyButton${bank}${i}`);
          if (button) {
            button.classList.add('bpp-preset-active');
          }
        }
      }
    }
  } else {
    const storedData = getStoredData(currentBank);
    const buttonValues = storedData.values || [];

    for (let i = 0; i < buttonValues.length && i < presetCount; i++) {
      const presetFreq = parseFloat(buttonValues[i]) || 0;

      if (Math.abs(currentFrequency - presetFreq) < 0.001) {
        const button = document.getElementById(`bpp-setFrequencyButton${i}`);
        if (button) {
          button.classList.add('bpp-preset-active');
        }
      }
    }
  }
}

function startFrequencyMonitoring() {
  if (frequencyObserver) {
    frequencyObserver.disconnect();
  }

  const dataFrequencyElement = document.getElementById('data-frequency');
  if (!dataFrequencyElement) {
    setTimeout(startFrequencyMonitoring, 1000);
    return;
  }

  frequencyObserver = new MutationObserver(function(mutations) {
    mutations.forEach(function(mutation) {
      if (mutation.type === 'childList' || mutation.type === 'characterData') {
        setTimeout(() => {
          highlightActivePreset();
        }, 0);
      }
    });
  });

  frequencyObserver.observe(dataFrequencyElement, {
    childList: true,
    subtree: true,
    characterData: true
  });

  highlightActivePreset();
}

// Insert the preset grid after the main controls, with a fallback to the end of #wrapper.
(function insertPresetContainer() {
  const wrapperEl = document.getElementById('wrapper');
  if (!wrapperEl) {
    console.warn(`[${pluginName}] #wrapper not found; preset buttons were not inserted.`);
    return;
  }
  const anchor = wrapperEl.querySelector('.flex-container');
  if (anchor && anchor.parentNode) {
    anchor.parentNode.insertBefore(buttonWrapper, anchor.nextSibling);
  } else {
    wrapperEl.appendChild(buttonWrapper);
  }
})();

// ============================================================
// 显示/隐藏 核心逻辑
// ============================================================
function toggleButtonContainer(statusToast) {
  const isHidden = JSON.parse(localStorage.getItem(DISPLAY_KEY_ButtonPresets)) == true;
  if (isHidden) {
    if (typeof sendToast === 'function' && statusToast) {
      sendToast('info', 'Preset Buttons', t('hiddenToast'), false, false);
      console.log(`[${pluginName}] Button Preset plugin hidden`);
    }
    let wrapper = document.getElementById('bpp-presets-container');
    if (wrapper) {
      wrapper.style.setProperty('display', 'none');
      wrapper.style.setProperty('margin', '0');
      wrapper.style.setProperty('padding', '0');
      wrapper.style.setProperty('border', 'none');
    }
  } else {
    if (typeof sendToast === 'function' && statusToast) {
      sendToast('info', 'Preset Buttons', t('restoredToast'), false, false);
      console.log(`[${pluginName}] Button Preset plugin restored`);
    }
    let wrapper = document.getElementById('bpp-presets-container');
    if (wrapper && window.location.pathname !== '/setup') {
      wrapper.style.setProperty('display', 'flex');
      wrapper.style.setProperty('margin-top', '20px');
      wrapper.style.setProperty('padding', '14px 10px');
      wrapper.style.setProperty('border-top', '1px solid rgba(255,255,255,0.08)');
    }
  }
}

toggleButtonContainer();

// ============================================================
// Settings 界面注入：Hide Preset Buttons 复选框
// ============================================================
function AdditionalCheckboxesButtonPresets() {
  function insertHtmlAfterLastCheckbox() {
    const checkboxes = document.querySelectorAll('.modal-panel-content .form-group');
    if (checkboxes.length === 0) {
      return false;
    }

    if (document.getElementById('bpp-hide-preset-buttons')) {
      return true;
    }

    const newDiv = document.createElement('div');
    newDiv.className = 'form-group';
    newDiv.innerHTML = `
      <div class="switch flex-container flex-phone flex-phone-column flex-phone-center">
        <input type="checkbox" tabindex="0" id="bpp-hide-preset-buttons"
               aria-label="${t('hideSettingsLabel')}">
        <label for="bpp-hide-preset-buttons" class="tooltip"
               data-tooltip="${t('hideSettingsTooltip')}"></label>
        <span class="text-smaller text-uppercase text-bold color-4 p-10">${t('hideSettingsLabel')}</span>
      </div>
    `;

    const lastCheckbox = checkboxes[checkboxes.length - 1];
    lastCheckbox.insertAdjacentElement('afterend', newDiv);
    return true;
  }

  function tryInject() {
    if (!insertHtmlAfterLastCheckbox()) return false;

    const cb = document.getElementById('bpp-hide-preset-buttons');
    if (!cb) return false;

    const isHidden = localStorage.getItem(DISPLAY_KEY_ButtonPresets) === 'true';
    cb.checked = isHidden;

    if (!cb.dataset.bound) {
      cb.dataset.bound = '1';
      cb.addEventListener('change', function () {
        localStorage.setItem(DISPLAY_KEY_ButtonPresets, this.checked);
        toggleButtonContainer(true);
      });
    }
    return true;
  }

  if (tryInject()) return;

  const observer = new MutationObserver(() => {
    if (tryInject()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  setTimeout(() => observer.disconnect(), 10000);
}

if (optionHidePresetButtons) {
  AdditionalCheckboxesButtonPresets();
}

// ============================================================
// Settings 界面注入：Show All Presets 复选框（可选）
// ============================================================
function AdditionalCheckboxesDisplayAll() {
  function insertHtml() {
    const checkboxes = document.querySelectorAll('.modal-panel-content .form-group');
    if (checkboxes.length === 0) return false;
    if (document.getElementById('bpp-show-all-preset-buttons')) return true;

    const newDiv = document.createElement('div');
    newDiv.className = 'form-group';
    newDiv.innerHTML = `
      <div class="switch flex-container flex-phone flex-phone-column flex-phone-center">
        <input type="checkbox" tabindex="0" id="bpp-show-all-preset-buttons"
               aria-label="${t('showAllSettingsLabel')}">
        <label for="bpp-show-all-preset-buttons" class="tooltip"
               data-tooltip="${t('showAllSettingsTooltip')}"></label>
        <span class="text-smaller text-uppercase text-bold color-4 p-10">${t('showAllSettingsLabel')}</span>
      </div>
    `;

    const lastCheckbox = checkboxes[checkboxes.length - 1];
    lastCheckbox.insertAdjacentElement('afterend', newDiv);
    return true;
  }

  function tryInject() {
    if (!insertHtml()) return false;
    const cb = document.getElementById('bpp-show-all-preset-buttons');
    if (!cb) return false;

    cb.checked = localStorage.getItem(DISPLAY_ALL_KEY) === 'true';

    if (!cb.dataset.bound) {
      cb.dataset.bound = '1';
      cb.addEventListener('change', function () {
        setDisplayAll(this.checked);
      });
    }
    return true;
  }

  if (tryInject()) return;

  const observer = new MutationObserver(() => {
    if (tryInject()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => observer.disconnect(), 10000);
}

function refreshSettingsLabels() {
  const settings = [
    ['bpp-hide-preset-buttons', 'hideSettingsLabel', 'hideSettingsTooltip'],
    ['bpp-show-all-preset-buttons', 'showAllSettingsLabel', 'showAllSettingsTooltip']
  ];
  settings.forEach(function (entry) {
    const input = document.getElementById(entry[0]);
    if (!input) return;
    const group = input.closest('.form-group');
    if (!group) return;
    const label = group.querySelector('label');
    const textEl = group.querySelector('span');
    if (label) label.setAttribute('data-tooltip', t(entry[2]));
    if (textEl) textEl.textContent = t(entry[1]);
    input.setAttribute('aria-label', t(entry[1]));
  });
}

// 暂时不向settings面板注入"SHOW ALL PRESETS"
if (optionHideDisplayAll) {
  AdditionalCheckboxesDisplayAll();
}


// ============================================================
// 导出/导入/服务器配置
// ============================================================
function exportLocalStorageToFile() {
  const config = {
    version: pluginVersion + '-mod',
    exportDate: new Date().toISOString(),
    presetCount: presetCount,
    bankQuantity: bankQuantity,
    bankNames: bankDisplayNames,
    bankNameKeys: bankNames,
    settings: {
      displayAll: localStorage.getItem(DISPLAY_ALL_KEY) === 'true',
      hidden: localStorage.getItem(DISPLAY_KEY_ButtonPresets) === 'true',
      savedDefaultBank: localStorage.getItem(SAVED_BANK_KEY) || 'A'
    },
    banks: {}
  };

  bankNames.forEach(bank => {
    const storedData = getStoredData(bank);
    config.banks[bank] = {
      values: storedData.values,
      antennas: storedData.antennas,
      ps: storedData.ps,
      stationNames: storedData.stationNames
    };
  });

  const jsonData = JSON.stringify(config, null, 2);
  const blob = new Blob([jsonData], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const tunerNameEl = document.querySelector(
    ".wrapper-outer.dashboard-panel .panel-100-real #tuner-name.text-left"
  );

  let tunerName = Date.now();

  if (tunerNameEl) {
    tunerName = tunerNameEl.textContent.trim();
    tunerName = tunerName.replace(/\s+/g, "_");
    tunerName = tunerName.replace(/[^a-zA-Z0-9]/g, "_");
    tunerName = tunerName.replace(/_+/g, "_");
    tunerName = tunerName.replace(/^_+|_+$/g, "");
    tunerName = tunerName.slice(0, 32);
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = 'Presets_Config_' + tunerName + '.json';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);

  if (typeof sendToast === 'function') {
    sendToast('success', 'Preset Buttons Export',
      tf('exported', { banks: bankQuantity, count: presetCount }), false, false);
  }
}

function createFileInputAndImport() {
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json';
  fileInput.style.display = 'none';

  document.body.appendChild(fileInput);

  fileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    if (file) {
      importLocalStorageFromFile(file);
    }
  });

  fileInput.click();
  fileInput.remove();
}

function importLocalStorageFromFile(file) {
  const reader = new FileReader();

  reader.onload = async function(event) {
    try {
      const data = JSON.parse(event.target.result);
      let importedCount = 0;
      let isNewFormat = false;

      if (data && data.banks && typeof data.banks === 'object' && !Array.isArray(data.banks)) {
        isNewFormat = true;
        const result = await applyConfigData(data);
        if (result === null) return; // canceled by the user
        importedCount = result;
      } else {
        // Legacy flat format: { "buttonPresetsA": {...}, ... }
        bankNames.forEach(function (bank) {
          const raw = (data && (data['buttonPresets' + bank] || data[bankKey(bank)])) || null;
          if (!raw) return;
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          localStorage.setItem(bankKey(bank), JSON.stringify(normalizeBankData(parsed, presetCount)));
          importedCount++;
        });
        if (!bankDisplayAll) {
          currentBank = SavedDefaultBank || 'A';
        }
        updateButtons();
        updateBankTitle();
        toggleButtonContainer();
      }

      if (typeof sendToast === 'function') {
        const formatText = isNewFormat ? t('formatConfig') : t('formatLegacy');
        sendToast('success', 'Preset Buttons Import',
          tf('imported', { n: importedCount, format: formatText }), false, false);
      }
      console.log(`[${pluginName}] Button Preset config imported successfully (${importedCount} banks)`);
    } catch (e) {
      if (typeof sendToast === 'function') {
        sendToast('error', 'Preset Buttons Import',
          tf('importError', { msg: e.message }), false, false);
      }
      console.error('Unable to import preset config', e);
    }
  };

  reader.onerror = function(event) {
    console.error('Error reading file:', event);
  };

  reader.readAsText(file);
}

function updateBankTitle() {
  if (!bankTitleEl) return;
  const prefixEl = bankTitleEl.querySelector('.bpp-bank-label-prefix');
  const nameEl = bankTitleEl.querySelector('.bpp-bank-name-text');
  if (!nameEl) return;

  if (prefixEl) prefixEl.textContent = t('bankLabel') + ': ';

  if (bankDisplayAll) {
    nameEl.textContent = t('allBanks');
  } else {
    const idx = bankNames.indexOf(currentBank);
    const displayName = idx >= 0 ? (bankDisplayNames[idx] || currentBank) : currentBank;
    nameEl.textContent = displayName;
  }
}

// ============================================================
// Server-side presets_config.json storage
// ============================================================
(function initConfigPath() {
  if (_resolvedConfigPath) return;
  const pluginDir = _detectPluginPath();
  if (pluginDir) {
    _resolvedConfigPath = pluginDir + 'presets_config.json';
  } else {
    _resolvedConfigPath = 'presets_config.json';
  }
  console.log(`[${pluginName}] Config path:`, _resolvedConfigPath);
})();

function hasExistingUserData() {
  if (localStorage.getItem('bppBankNames') !== null) return true;
  return bankKeys.some(function (bank) {
    return localStorage.getItem(bankKey(bank)) !== null;
  });
}

function hasPotentialDataLoss(targetPresetCount, targetBankQuantity) {
  if (targetPresetCount < presetCount) return true;
  if (targetBankQuantity < bankQuantity) return true;
  for (let i = targetBankQuantity; i < bankKeys.length; i++) {
    if (localStorage.getItem(bankKey(bankKeys[i])) !== null) return true;
  }
  return false;
}

async function applyConfigData(data) {
  if (!data || typeof data !== 'object' || !data.banks || typeof data.banks !== 'object') {
    throw new Error('Invalid config format');
  }

  const targetPresetCount = data.presetCount === undefined
    ? presetCount
    : clampInt(data.presetCount, minPresetCount, maxPresetCount, presetCount);
  const targetBankQuantity = data.bankQuantity === undefined
    ? bankQuantity
    : clampInt(data.bankQuantity, minBankQuantity, maxBankQuantity, bankQuantity);

  if (hasExistingUserData() && hasPotentialDataLoss(targetPresetCount, targetBankQuantity)) {
    const proceed = await showConfirmPrompt(
      t('dataLossTitle'),
      tf('dataLossInfo', {
        oldPresets: presetCount,
        newPresets: targetPresetCount,
        oldBanks: bankQuantity,
        newBanks: targetBankQuantity
      })
    );
    if (!proceed) return null;
  }

  presetCount = targetPresetCount;
  bankQuantity = targetBankQuantity;
  bankNames = bankKeys.slice(0, bankQuantity);

  const customNames = [];
  for (let i = 0; i < bankQuantity; i++) {
    const rawName = Array.isArray(data.bankNames) ? data.bankNames[i] : '';
    customNames.push(rawName === null || rawName === undefined ? '' : String(rawName));
  }
  localStorage.setItem('bppBankNames', JSON.stringify(customNames));
  bankDisplayNames = getBankDisplayNames();

  if (data.settings && typeof data.settings === 'object') {
    if (data.settings.displayAll !== undefined) {
      bankDisplayAll = data.settings.displayAll === true || data.settings.displayAll === 'true';
      localStorage.setItem(DISPLAY_ALL_KEY, bankDisplayAll);
    }
    if (data.settings.hidden !== undefined) {
      const hidden = data.settings.hidden === true || data.settings.hidden === 'true';
      localStorage.setItem(DISPLAY_KEY_ButtonPresets, hidden);
    }
    if (data.settings.savedDefaultBank !== undefined) {
      const requestedBank = String(data.settings.savedDefaultBank);
      SavedDefaultBank = bankNames.includes(requestedBank) ? requestedBank : 'A';
      localStorage.setItem(SAVED_BANK_KEY, SavedDefaultBank);
    }
  }
  if (!bankNames.includes(SavedDefaultBank)) {
    SavedDefaultBank = 'A';
    localStorage.setItem(SAVED_BANK_KEY, 'A');
  }

  let importedBanks = 0;
  bankNames.forEach(function (bank) {
    const normalized = normalizeBankData(data.banks[bank], presetCount);
    localStorage.setItem(bankKey(bank), JSON.stringify(normalized));
    importedBanks++;
  });

  // Drop banks outside the new range so they cannot reappear later.
  bankKeys.forEach(function (bank) {
    if (!bankNames.includes(bank)) localStorage.removeItem(bankKey(bank));
  });

  writeMetaCounts();

  lastUsedPreset = null;
  if (!bankDisplayAll) {
    currentBank = SavedDefaultBank || 'A';
  }

  updateButtons();
  updateBankTitle();
  toggleButtonContainer();

  return importedBanks;
}

function loadConfigFromServer(showToast) {
  const path = _resolvedConfigPath || 'presets_config.json';
  return fetch(path + '?t=' + Date.now(), { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} at ${path}`);
      }
      return response.json();
    })
    .then(function (data) {
      if (!data) throw new Error('Empty response');
      return applyConfigData(data);
    })
    .then(function (count) {
      if (count === null) return 0;
      console.log(`[${pluginName}] Config loaded from ${path} (${count} banks)`);
      if (showToast && typeof sendToast === 'function') {
        sendToast('success', 'Preset Buttons',
          tf('loadSuccess', { n: count, path: path }), false, false);
      }
      return count;
    });
}

function manualLoadFromServer() {
  if (typeof sendToast === 'function') {
    sendToast('info', 'Preset Buttons', t('loadProgress'), false, false);
  }

  loadConfigFromServer(true)
    .catch(() => {
      if (typeof sendToast === 'function') {
        sendToast('error', 'Preset Buttons',
          tf('loadError', { path: _resolvedConfigPath }),
          false, true);
      }
    });
}

function initServerConfig() {
  if (!autoLoadFromServer) return;

  // 本地有完整设置 → 不加载服务器配置
  if (isLocalStorageComplete()) {
    console.log(`[${pluginName}] localStorage complete, skip server config`);
    return;
  }

  // 本地不完整 → 从服务器加载作为初始默认值
  setTimeout(() => {
    loadConfigFromServer()
      .then((count) => {
        console.log(`[${pluginName}] Auto-loaded ${count} banks from server`);
      })
      .catch((err) => {
        console.log(`[${pluginName}] Server config not found:`, err.message);
      });
  }, 800);
}

// 初始化：先渲染 localStorage，再决定是否加载服务器配置
initServerConfig();

})();
