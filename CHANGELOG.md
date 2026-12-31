# Changelog

## 0.7.2

- Works with the trap spots Lighthouse Home adds at the lighthouse. After you switched saves, those traps could show on the wrong floor with no room.

## 0.7.1

- Now in Spanish too. This is a machine translation. For Spanish you need Exiled's Toolkit 0.53.1 or later.

## 0.7.0

- The window has a new look, the same as Cooking Hub and Crafting Hub. The jobs waiting for you are on the left, your traps are in the middle grouped by room, and the trap you pick is on the right.
- The window now says when your traps can next catch something, for the whole home and for the trap you pick.
- Press a line under what needs doing to see only those traps. Press it again to see them all.
- You can turn "Refill traps you empty" on or off in the window. It is next to Check all traps and on the Settings tab.
- The picked trap has an Edit preset button that opens its bait preset.
- Check all traps and the smaller buttons under it are off when there is nothing for them to do.
- Needs Exiled's Toolkit 0.51.0 or newer.
- Made for Survival Log 1.3.25706.

## 0.6.17

- Now in Korean, Japanese, Russian and French too. These are machine translations. They need Exiled's Toolkit 0.47.0 or later.
- In English, the panel says "Hotkeys" where it said "Keys".
- Made for Survival Log 1.2.24806.

## 0.6.16

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.38.0 or newer.
- In Chinese, the trap lists under Needs you and the trap types on a bait preset use the Chinese commas.

## 0.6.15

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.38.0 or newer.
- Cleaned up how the mod keeps its text, so it can be translated. Nothing you see changes.

## 0.6.14

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.38.0 or newer.
- The window's header now reads "1 needs you" in place of "1 need you".
- In Chinese, messages no longer put spaces between sentences.

## 0.6.13

- Made for Survival Log 1.2.24510. Needs Exiled's Toolkit 0.34.0 or newer.
- Cleaned up how the mod keeps its text, so it can be translated.
- The check list now says "Set bait" in place of "Bait", and a key with nothing set says "Not set" in place of "Off". In Chinese, the name a new preset gets now matches the New preset button.

## 0.6.12

- Catch odds now count the Self-Production difficulty setting. Before, they showed too high a chance on Difficult and Barren.
- Catch odds now count Hunter's Eye and Night Trap. Night Trap counts when the trap's next catch check falls at night.
- Bait with more than one use now fills one trap per use. Before, Instant Oatmeal, which has 10 uses, went in only one trap. "Keep at least" still counts whole items.
- While `trap-hub.json` can't be read, auto re-bait waits and Check traps empties traps without baiting them. Before, they baited with a default preset instead of yours.
- Made for Survival Log 1.2.24402.

## 0.6.11

- The Check traps button and the bait lines stay on the trap list. Before, they could show up on the animal care list.
- Made for Survival Log 1.2.24311.

## 0.6.10

- When a pet is on its way to collect a catch, Trap Hub still shows the catch in that trap.
- Made for Survival Log 1.2.24311.

## 0.6.9

- Bait you locked in your bag is never used.
- Made for Survival Log 1.1.22650.

## 0.6.8

- If `trap-hub.json` can't be read, the Trap Hub window now says so. Before, it showed one "Any universal bait" preset, as if your presets were gone.
- While `trap-hub.json` can't be read, Trap Hub tries it again every 10 seconds, and right away when you open the window or press a button. Before, it tried every second or two and wrote a line to the log each time.
- A `trap-hub.json` that can't be read as presets is now replaced with a fresh one right after it's copied aside. Before, every start made another copy of it.
- Esc no longer closes the Trap Hub window while you're typing in another mod's window.
- Trap Hub does a little less work while you play.
- Made for Survival Log 1.1.21671.

## 0.6.7

- If `trap-hub.json` can't be read as presets and can't be copied aside either, Trap Hub now leaves it alone instead of saving over it.
- Made for Survival Log 1.1.21671.

## 0.6.6

- In the trap list, a long bait name no longer hides the catch odds next to it.
- "Use the food closest to spoiling first" now picks the older of two stacks of the same food. It used to treat them as the same and could pick the fresh one.
- The catches left on each trap now go up with your trapping skill right away, and loading another save uses that save's skill. Before, a trap could be shown as about to break when it wasn't, or auto re-bait could keep trying bait the game refuses.
- If trap-hub.json can't be read, for example while another program has it open, Trap Hub now changes nothing and says so. Before, the next change replaced all your presets.
- Made for Survival Log 1.1.21671.

## 0.6.5

- Clearer wording in the Trap Hub window, the messages and the settings, in English and Chinese.
- Made for Survival Log 1.1.20719.

## 0.6.4

- Clearer wording in the Trap Hub window, the Home Traps list, the settings and the mod's pages, in English and Chinese.
- A full Auto Trap Cage now shows as "Full" in the Trap Hub window, the same as in the Home Traps list.
- In the preset editor's list of traps using a preset, a trap picked for that preset by hand now shows "Custom".
- Messages and the Check traps tip now say "1 trap" and "1 floor" where they said "trap(s)" or "1 floors".
- Made for Survival Log 1.1.20719.

## 0.6.3

- Fixed the "Default for" row in the preset editor, where the trap names covered the label.
- Made for Survival Log 1.1.20719.

## 0.6.2

- Trap Hub now needs Exiled's Toolkit 0.19.0 or newer.
- Made for Survival Log 1.1.20719.

## 0.6.1

- The window key and the Check traps key are now unbound by default. Use the trap button and the Check traps button in the HUD, or set keys in the settings.
- The window key and the Check traps key no longer do anything while you type in a text box in any mod's window.
- Exiled's Toolkit 0.12.0 or newer is now required.
- Made for Survival Log 1.1.20151.

## 0.6.0

- New: a Re-bait traps button beside the Check traps button in the HUD's Home Traps list. It puts bait in every trap that has none, without collecting any catches. Hover over it to see which bait goes into which room's traps.
- Fixed: the Check traps tip and the open Home Traps list are no longer hidden behind the tool buttons on the left of the screen.
- Made for Survival Log 1.1.20151.

## 0.5.2

- Fixed: on Survival Log 1.1.20151, typing Trap Hub's keys in the item search no longer opens the Trap Hub window or checks your traps.
- Made for Survival Log 1.1.20151.

## 0.5.1

- With the window closed, Trap Hub's messages now show as Exiled's Toolkit toasts. Those toasts also go to the Notifications history.
- Exiled's Toolkit 0.11.0 or newer is now required.
- Made for Survival Log 1.1.19611.

## 0.5.0

- New setting: `UiScale` under Interface sets the size of Trap Hub's windows from 75% to 200%, separate from Exiled's Toolkit's UI size. At 0, the default, they use the Toolkit's size. Needs Exiled's Toolkit 0.11.0 or newer.
- Made for Survival Log 1.1.19611.

## 0.4.3

- The Trap Hub window and its pop-up messages can be made bigger or smaller with the UI size setting of Exiled's Toolkit 0.10.0 or newer. Changes show right away, and the window only grows as far as it still fits on the screen.
- The HUD button and what Trap Hub adds to the game's trap list stay at the game's size, like the buttons and text around them.
- Made for Survival Log 1.1.19611.

## 0.4.2

- Fixed: the search boxes and text boxes in Trap Hub now accept Chinese and other typing that needs an input method.
- Made for Survival Log 1.1.19611.

## 0.4.1

- Fixed a short freeze the first time Trap Hub read your traps after a save loaded. The trap list now loads a little at a time over the first few moments of play.
- While the trap list is still loading, the Trap Hub window says so.
- The game runs more smoothly with Trap Hub installed. The Trap Hub window and the HUD's trap list are now redrawn only when something in them has changed, and only the lines that changed.
- With every catch sound set to Normal, Trap Hub no longer adds any work to the sounds the game plays.

## 0.4.0

- The game's Home Traps list in the HUD gets a **Check traps** button and a **Re-bait** box next to the list's title, like the Tend Garden button and Replant box on the plants list.
- Hover over the Check traps button to see what it will do: what it collects and where, what it baits with, how many traps on how many floors, and which traps it skips and why.
- Each trap in the list gets a second line with its bait or the bait it gets next, its catch, and how many catches it has left with a wear bar. The list opens wider to fit them. A line at the top counts the catches to collect, the traps to bait and the traps about to break, with a link to the Trap Hub window.
- A full Auto Trap Cage now reads "full, collect to restart", and the English status "Deploying Defenses" now reads "Armed".
- After a check, the game's popup shows how many traps it handled ("Check x5").
- New setting `RebaitOnCheck`, on by default, sets whether Check traps also baits the traps it empties. The Re-bait box changes it too. With it off, Check traps baits only traps that were already empty.

## 0.3.0

- A new window with three tabs (Traps, Bait, Settings). Traps are grouped by room with your floor marked, and you can switch between Needs you, Armed and All or search.
- **Check all traps** collects every catch, then baits every empty trap from its bait preset, including the traps it just emptied. **This floor only**, **Collect only** and **Bait only** are next to it.
- J now checks every trap, and Shift+J opens the window (new settings `CheckKey` and `PanelKeyShift`).
- Picking a trap shows its catch odds, its bait preset, the next bait, its wear, and the Take, Re-bait and Dismantle buttons.
- The Bait tab shows the preset list, the preset editor and the allowed bait list side by side.
- Removed: picking several traps to give them a preset together, the filter and group-by side panel, and the separate Take this floor button (use This floor only).
- Updated for Survival Log 1.1.19611.

## 0.2.0

- The window has a new look, with trap cards that show catch chance and wear bars, and a side panel to filter by state, trap type and room.
- You can group the trap list by floor, room, type or state. Your floor is marked.
- With no trap picked, the window lists the traps that need you. Press one to open it.
- A trap's details show its bait preset, the bait order, the catch odds and its wear in one place.
- The allowed bait tab shows the bait you own first, quick picks (every bait in your presets, every universal bait you own) and, for each bait, what it attracts, which traps take it and which presets use it.
- The window responds faster, since picking a trap or a bait no longer redraws the whole window.
- After a game update, Mod Manager can tell you if this mod may need an update.

## 0.1.1

- With Exiled's Toolkit 0.6.0 or later, the HUD button lines up neatly with other mods' buttons.

## 0.1.0

- First release.
- A window lists every trap at home with its state, bait, wear and catch odds.
- Take all collects every catch, and Re-bait all baits every empty trap.
- Bait presets give each trap a list of baits to fall back on, and can re-bait a trap by themselves.
- An allowed bait list sets which bait the mod may use.
- Each catch sound has its own setting.
