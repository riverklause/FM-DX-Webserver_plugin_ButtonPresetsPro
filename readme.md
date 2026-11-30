# Preset Buttons Pro

FM-DX Webserver 的预设按钮插件，支持多 bank、显示全部、隐藏/显示、自定义电台名、天线保存等功能。

A preset button plugin for FM-DX Webserver. Supports multiple banks, show-all mode, hide/show, custom station names, antenna saving, and more.

![](https://raw.githubusercontent.com/riverklause/FM-DX-Webserver_plugin_ButtonPresetsPro/refs/heads/main/preset_buttons.jpg)

---

## 安装 / Installation

把 `ButtonPresetsPro.js` 文件和 `ButtonPresetsPro` 文件夹都拷贝到 `plugins` 目录。

Copy `ButtonPresetsPro.js` and the `ButtonPresetsPro` folder into the `plugins` directory.

---

## 使用方法 / Usage

### For PC / Android

| 操作                          | 说明                                         |
| --------------------------- | ------------------------------------------ |
| 使用鼠标左键 / 点击                 | 调用预设频率                                     |
| Left-click / Tap            | Recall the preset.                         |
| 右键 / 长按                     | 存储预设频率                                     |
| Right-click / Long Tap      | Store the preset.                          |
| 中键或 SHIFT+单击                | 重置某个预设频率（安卓不可用）                            |
| Middle-click or SHIFT+click | Reset a preset (not available on Android). |
| 双击 / 双点击                    | 编辑频率名称                                     |
| Double-click / Double-Tap   | Edit the station name.                     |

存储预设频率不影响服务器存储和其他浏览器的存储。

Stored presets are saved only in the current browser. They are not written to the server config and do not affect other browsers.

### For iOS

| 操作         | 说明                 |
| ---------- | ------------------ |
| 点击         | 调用预设频率             |
| Tap        | Recall the preset. |
| 长按         | 存储预设频率             |
| Long press | Store the preset.  |

存储预设频率不影响服务器存储和其他浏览器的存储。

Stored presets are saved only in the current browser. They are not written to the server config and do not affect other browsers.

---

## 重命名 bank / Rename a bank

插件菜单 → **重命名当前频道**，输入新名称后保存；留空则恢复默认字母名称（A/B/C…）。名称保存在当前浏览器（localStorage）。

“显示全部”模式下没有“当前频道”，菜单中的重命名项会隐藏；请先切回单个频道。

注意：点击“从服务器加载”会用 `presets_config.json` 里的 `bankNames` 覆盖本地名称。想长期保留，请用“导出配置文件”更新服务器上的 `presets_config.json`。

Plugin menu → **Rename Current Bank**, enter a new name and save; leave it empty to restore the default letter (A/B/C...). The name is stored in the current browser (localStorage).

The rename item is hidden while "Show all" is enabled, because there is no current bank; switch back to a single bank first.

Note: "Load from server" overwrites local bank names with `bankNames` from `presets_config.json`. To keep names permanently, export the config and replace the server-side `presets_config.json`.

---

## 语言切换 / Language

插件菜单中的 **EN / 中文** 可在英文和中文之间切换，选择保存在当前浏览器（localStorage），首次使用默认英文。

菜单、提示消息（Toast）、保存弹窗，以及设置面板中的“隐藏预设按钮”等文案都会跟随切换；预设频率和自定义电台名不受影响。

Use **EN / 中文** in the plugin menu to switch between English and Chinese. The choice is stored in the current browser (localStorage); English is the default. Menu items, toast messages, the save dialog and the "Hide Preset Buttons" option in Settings follow the selected language. Preset frequencies and custom station names are unaffected.

---

## 服务器端配置文件 / Server-side config file

`presets_config.json` 是服务器端的配置文件，示例如下：

`presets_config.json` is the server-side configuration file. Example:

插件启用后，服务器端模块会自动把 `presets_config.json` 复制到 `web/js/plugins/ButtonPresetsPro/`，因此 Linux / macOS 也能通过 HTTP 读取（Windows 使用目录 junction，无需复制）。

Once the plugin is enabled, a small server-side module copies `presets_config.json` into `web/js/plugins/ButtonPresetsPro/`, so it is also reachable over HTTP on Linux / macOS. On Windows the plugins directory is already junctioned, so no copy is needed.

修改 `presets_config.json` 后请重启服务器，让 Linux / macOS 上的复制动作重新执行（Windows 直接读取插件目录，不需要重启）。

After editing `presets_config.json`, restart the server on Linux / macOS so the copy step runs again (on Windows the file is read directly, no restart needed).

```json
{
  "version": "1.1-mod",
  "exportDate": "2026-04-27T00:00:00.000Z",
  "presetCount": 20,
  "bankQuantity": 4,
  "bankNames": ["A", "新闻", "音乐", ""],
  "bankNameKeys": ["A", "B", "C", "D"],
  "settings": {
    "displayAll": false,
    "hidden": false,
    "savedDefaultBank": "D"
  },
  "banks": {
    "A": { "values": [], "antennas": [], "ps": [], "stationNames": [] },
    "B": { "values": [], "antennas": [], "ps": [], "stationNames": [] },
    "C": { "values": [], "antennas": [], "ps": [], "stationNames": [] },
    "D": { "values": [], "antennas": [], "ps": [], "stationNames": [] }
  }
}
```

### 字段说明 / Field descriptions

| 字段                            | 说明                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `"version"`                   | 配置格式版本，通常与插件版本对应。Config format version, usually matching the plugin version.                                          |
| `"exportDate"`                | 导出时间，仅作记录。Export timestamp, for reference only.                                                                       |
| `"presetCount"`               | 每个 bank 的预设数量，范围 1–50，默认 20。Number of presets per bank, range 1–50, default 20.                                      |
| `"bankQuantity"`              | bank 总数，范围 3–8。Total number of banks, range 3–8.                                                                      |
| `"bankNameKeys"`              | bank 的内部标识，固定为 A–H，不可改。Internal bank identifiers, fixed as A–H, do not change.                                        |
| `"bankNames"`                 | bank 的显示名，空字符串表示用默认字母。Display names for each bank; empty string means use the default letter.                         |
| `"settings.displayAll"`       | 是否把预设电台不分 bank 全部显示，一般不全部显示。Whether to show all presets from all banks on screen. Usually false.                      |
| `"settings.hidden"`           | 是否隐藏预设频率功能，一般不隐藏。Whether to hide the preset buttons. Usually false.                                                   |
| `"settings.savedDefaultBank"` | 定义默认 bank，值取自 `"bankNameKeys"`，不可缺少。Default bank to load on startup. Value must be one of `"bankNameKeys"`. Required. |
| `"banks.values"`              | 频率值列表（MHz），每个未设置的预设默认频率为 87.5。Frequency values in MHz. Each unset preset defaults to 87.5.                            |
| `"banks.antennas"`            | 每个预设关联的天线编号，空字符串表示不保存天线。Antenna number associated with each preset; empty string means no antenna is stored.          |
| `"banks.ps"`                  | RDS 自动获得（如有）的电台名，默认为空。RDS PS name obtained automatically if available. Default is empty.                              |
| `"banks.stationNames"`        | 自定义电台名，默认为空。Custom station name. Default is empty.                                                                    |

### 数量字段的行为 / Preset and bank counts

加载或导入配置时，`presetCount`（1–50）和 `bankQuantity`（3–8）会真正生效：

- 每个 bank 的数组多于 `presetCount`：截断尾部；少于：用默认值补齐（频率 87.5，其余空字符串）；
- bank 多于 `bankQuantity`：按 A–H 顺序丢弃尾部；少于：自动创建空 bank；
- `bankNames` 随 `bankQuantity` 截断或补齐，`savedDefaultBank` 不合法时回退到 A；
- 如果应用配置会删除已有数据（预设数或 bank 数变少），会先弹出确认框，取消则不做任何修改。

When loading or importing a config, `presetCount` (1–50) and `bankQuantity` (3–8) are applied: longer arrays are truncated and shorter ones padded (87.5 / empty strings), extra banks are dropped and missing banks are created. A confirmation dialog appears first if existing data would be deleted.

* * *

说明 / Notes
----------

* 从旧版本升级后，插件首次运行会自动把旧的 localStorage 键（`buttonPresetsA`、`SavedDefaultBank` 等）迁移到 `bpp` 前缀，旧数据不会丢失。

* After upgrading, the plugin migrates the legacy localStorage keys (`buttonPresetsA`, `SavedDefaultBank`, ...) to the `bpp` namespace on first run; existing data is preserved.

* `presets_config.json` 仅作为初始默认配置。当浏览器 localStorage 中已有完整设置时，插件不会自动加载服务器配置。用户修改后的状态只保存在当前浏览器的 localStorage 中，不会写回服务器。

* `presets_config.json` is only used as an initial default config. When the browser's localStorage already contains a complete set of settings, the plugin will not auto-load the server config. Changes made by the user are stored only in the current browser's localStorage and are never written back to the server.

* 如需更新服务器默认配置，请使用插件菜单中的“导出配置文件”，下载后手动替换 `presets_config.json`。

* To update the server-side default config, use "Export config" in the plugin menu, download the file, and manually replace `presets_config.json`.

* 点击“从服务器加载”会强制用服务器配置覆盖当前浏览器 localStorage 中的设置。

* Clicking "Load from server" will force-overwrite the current browser's localStorage with the server config.
  
  


