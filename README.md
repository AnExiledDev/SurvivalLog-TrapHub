# Trap Hub

See every trap at home in one window: what each one holds, what bait it gets next, how worn it is and what it is likely to catch. Check every trap with one press, re-bait from presets that fall back to other baits, and pick which bait the mod is allowed to use.

Press **Check traps** in the game's Home Traps list to check every trap. It collects every catch, then baits every empty trap. Press the trap button in the tool column on the left of the screen to open the window. You can also set a key for each (`CheckKey` and `PanelKey`). Both are unbound by default. The trap button shows how many traps have a catch to collect or are waiting for bait.

## Features

- **All traps at a glance**: every trap at home, grouped by room with your floor marked. Each one shows its state (armed, prey, no bait, full), its bait, the catches it has stored and how many catches it has left before it breaks.
- **Find a trap fast**: show the traps that need you, the armed ones or all of them, and search by trap, room or prey. The side panel lists what needs doing (catches to collect, traps to bait, no bait left, about to break, full). Press a line to see those traps. It also says when a trap can next catch something.
- **Check all traps**: collects every catch, starting on your floor with the nearest trap, then baits every empty trap from its preset, including the ones it just emptied. **This floor only** does the same for the floor you are on. **Collect only** and **Bait only** do just one of the two. You can also handle each trap by itself.
- **In the game's trap list**: the Home Traps list in the HUD gets three new controls. The Check traps button shows what the check will collect, bait and skip when you hover over it. The Re-bait traps button baits every trap that has no bait without collecting anything, and its tip shows the bait each room's traps get. The Re-bait box turns refilling emptied traps on or off. Each trap in the list shows its bait, its catch and the catches it has left, and a line at the top counts what needs doing, with a link to the window.
- **Bait presets**: a preset is an ordered list of baits, so when one runs out the next one is used. Each step can keep some back, for example always keep at least 3 meat. If every step has run out, the preset can fall back to any allowed universal bait.
- **Per trap or per type**: each trap type has a default preset, and any trap can have its own. A preset picked for one trap is kept per save.
- **Where bait comes from**: bag only, or bag first and then home storage. You can also use the food closest to spoiling first. Bait you locked in your bag is never used.
- **Auto re-bait**: a preset can bait its empty traps without you walking to them. Set it to Off, On my floor or Always.
- **Allowed bait**: Trap Hub only puts bait you allow in your traps. Everything starts blocked. Allow baits one at a time, or every bait the filter shows. Quick picks allow every bait in your presets, or every universal bait you own, in one press. Each bait shows what it attracts, which traps take it and which presets use it.
- **Catch odds**: each trap shows what it is likely to catch with the bait it holds or would get. The odds use the game's catch rates, including room and talent bonuses and the Self-Production difficulty setting. Night Trap counts when the trap's next catch check falls at night.
- **Catch sounds**: the sound a trap plays while it holds a catch can play normally, chime once or stay muted. You set this for each trap sound. When Quiet Traps is installed, it handles the sounds instead.
- **UI size**: Exiled's Toolkit's UI size setting (`UiScale`) makes the window bigger or smaller, up to the largest size that still fits on the screen. The HUD button and what Trap Hub adds to the game's trap list stay at the game's size. Trap Hub's `UiScale` setting under Interface sets a size for this mod alone. At 0, the default, it uses the Toolkit's size.

Presets and allowed bait are kept in `BepInEx\config\trap-hub.json`, shared by every save. Trap Hub adds nothing to your save and does not edit game files. You can remove it at any time.

Trap Hub does everything Trapline does, so install only one of them.

## Requirements

- Survival Log 1.3.25706. The mod is built for this version, and a game update can break it until the mod is updated.
- The [BepInEx Pack for Survival Log](https://www.nexusmods.com/survivallog/mods/12), the BepInEx 6 (IL2CPP) build for the game.
- [Exiled's Toolkit](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit) 0.51.0 or newer. Trap Hub does not load without it. The Toolkit does several things for Trap Hub:
  - It turns off Trap Hub's keys while you type.
  - It shows Trap Hub's messages as toasts while the window is closed.
  - It applies settings you change on the Mod Manager's Mods screen without a restart.
  - It stacks the HUD's tool buttons in columns of four when there are more than four.
  - Its UI size setting sets the size of the window.
- Optional: [Mod Manager](https://www.nexusmods.com/survivallog/mods/73). With it, you can change every setting in game on its Mods screen and see what each one does, without opening the config file.

## Install

1. Install the [BepInEx Pack for Survival Log](https://www.nexusmods.com/survivallog/mods/12) (if no other mods were installed before, start the game once so BepInEx finishes setup, then quit).
2. If Trapline is installed, delete `Trapline.dll` from the `BepInEx\plugins` folder.
3. Install Exiled's Toolkit. Download `ExiledToolkit-x.y.z.zip` from [its latest release](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/61), and extract it into the game folder (the folder with `SurvivalLog.exe`).
4. Download `TrapHub-x.y.z.zip` from the [latest release](https://github.com/AnExiledDev/SurvivalLog-TrapHub/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/142).
5. Extract the zip into the game folder. It holds a `BepInEx` folder, so the DLL lands in the right place. When asked, merge the folders. The result should be:
   `C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\TrapHub.dll`

## Uninstall

Delete `TrapHub.dll` from the `BepInEx\plugins` folder. For a clean slate, also delete `BepInEx\config\com.dev.survivallog.traphub.cfg`, `BepInEx\config\trap-hub.json` and, if it exists, `BepInEx\trap-hub.log`.

## Configuration

Settings live in `BepInEx\config\com.dev.survivallog.traphub.cfg`, created the first time the game starts with the mod. The keys are `CheckKey` and `PanelKey` with `PanelKeyShift`. Both keys are unbound by default, since the HUD buttons do the same. Set them if you want to use the keyboard. They do nothing while you type in a text box. `RebaitOnCheck` sets whether Check traps puts new bait in the traps it empties. The catch sounds can also be set in the window's Settings tab. See [CONFIG.md](CONFIG.md) for every setting.

## Troubleshooting

Built against BepInEx `6.0.0-be.788`.

Check `BepInEx\LogOutput.log` for `===== Trap Hub 0.7.2 started`, followed by lines starting with `hooked`. A line starting with `could not hook` means part of the mod does not work on this game version.

The mod's text follows the game's language: English, Chinese, Korean, Japanese, Russian, French or Spanish. Korean, Japanese, Russian, French and Spanish are machine translations. The game has no French pack, so to get French, pick it in the Toolkit's `Language` setting.

## Known issues

None known.

## Feedback and bug reports

Found a bug, have an idea, or something feels off? Come say hi in the [unofficial modding Discord for Survival Log](https://discord.gg/pDrQtqbZgb). When reporting a bug, attach `BepInEx\LogOutput.log` and, if you turned on `LogToFile`, `BepInEx\trap-hub.log`.

To reach me directly, message `exiled.dev` on Discord. You can find me in the [unofficial modding Discord](https://discord.gg/pDrQtqbZgb) and the [official Survival Log Discord](https://discord.gg/MZGg4gQAUe). I'm also on X as [@AnExiledDev](https://x.com/AnExiledDev).

## Build

This is a BepInEx 6 IL2CPP plugin. It compiles against BepInEx, the game's IL2CPP interop assemblies and Exiled's Toolkit, so a game install with BepInEx set up and started once is required. Those assemblies are not part of this repo. The .NET 8 SDK is required.

```
dotnet build src/TrapHub -c Release -p:GameDir="C:\path\to\Survival Log" -p:ToolkitDll="C:\path\to\ExiledToolkit.dll"
```

`GameDir` is the game folder and `ToolkitDll` is a built `ExiledToolkit.dll`. The defaults in the project file are local paths you will almost certainly need to override. The output DLL is at `src\TrapHub\bin\Release\TrapHub.dll`.

The unit tests cover the bait, preset, route, odds and window rules and need nothing from the game:

```
dotnet test tests/TrapHub.Tests
```

## License

MIT. Copyright (c) 2026 AnExiledDev. See [LICENSE](LICENSE).
