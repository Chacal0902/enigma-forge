# Enigma Forge: complete guide

A module for **Foundry VTT v14 + dnd5e 6.x**, compatible with **MidiQOL 14.7**. It brings three families of features together in one module:

| Family | What it does |
|---|---|
| **Locks** | Locks doors, items, actors, tokens, journals and pages behind a puzzle. |
| **Puzzle engine** | Richer puzzles with attempts, timers, hints and automatic consequences (traps, damage, doors, tiles, sounds, macros). |
| **Reveals** | Short minigames before handing something over: break the seal, clear the dust, trace the magic circle, rune pairs, lockpicks. |
| **Technology** | Futuristic puzzles: terminal hacking, code matrix, signal tuning, power cores, packet interception. |

Any type can be used for anything: a seal can lock a door, and a keypad can hand out an item.

> **This is an original module.** It covers the same mechanic categories as other puzzle modules, but the code, names, texts and visuals were written from scratch.

The interface is available in **English** and **Portuguese**. Each user picks their own language in *Module Settings → Enigma Forge language* (Automatic follows Foundry's language).

---

## 1. Installation

1. In Foundry: **Add-on Modules → Install Module**, paste into **Manifest URL**:
   ```
   https://github.com/Chacal0902/enigma-forge/releases/latest/download/module.json
   ```
2. Enable **Enigma Forge** in your world (it only appears in dnd5e worlds).
3. Recommended: **libWrapper** (MidiQOL already requires it) and **MidiQOL** (for full traps).
4. When a GM logs in, the module creates a journal called **"Forja de Enigmas — cofre (não apagar)"** (the vault). It stores every puzzle and all progress. **Do not delete it or give players permission to it.**

**A GM must be online.** Players only send attempts; the GM's client always checks the answer. With no GM connected, the window warns and does not open.

---

## 2. Where the controls are

- **Scene controls button** (token tools): dungeon icon, opens the **Puzzle panel**.
- **Module Settings → Puzzle panel**.
- **Module Settings → Puzzle library**, or the **Library** button in the panel.
- **Module Settings → Customize interface** (every user): themes, colors, font, size, windows, notifications and sounds. There is also a palette button in the GM panel.
- **Keybindings** (no key by default, set them in *Controls*):
  - *Interact with nearby locked door*: opens the puzzle of the door closest to your token.
  - *Open the puzzle panel* (GM only).
  - *Customize Enigma Forge interface*.

### Settings

| Option | Effect |
|---|---|
| Enigma Forge language | Automatic (Portuguese for pt-BR, English for everything else), Português or English. Per user; reloads the page. |
| The GM ignores locks | The GM opens sheets and uses locked items normally. Shift + click on a locked door opens the puzzle for testing. |
| Door shortcut range | Maximum distance, in grid squares, for the shortcut to find a door. |
| Puzzles get in the way when drunk | With Alcohol system for DnD 5e active, drunk characters see the puzzle sway and blur. |
| Puzzle sound effects | Turns the sounds on or off just for you. |

### Customize interface

A window with live preview and five tabs. At the top the GM chooses whether they are editing the **table default** (everyone) or **just me**. Players edit only their own preferences, if the GM allows it.

| Tab | What you can change |
|---|---|
| Look | 11 themes (Forge, Arcane, Parchment, Elven forest, Infernal, Glacial, Abyssal, Steampunk, Neon, Terminal, Shadow), custom accent and glow colors, font, interface size (70% to 150%), corner rounding, background opacity, background texture (grid, dots, scanlines, diagonals, vignette), glows, animations and themed title bar. |
| Windows | Puzzle window width, cover image height, compact mode, panel and editor size. |
| Behavior | Which notifications show (all, important only, none), attempt counter, puzzle category, GM bar, shake on mistake, glow on solve and auto-close delay. |
| Sound | On/off, volume, sound kit (Mechanical, Arcane, Digital, Soft or the theme's), panel/editor sounds, typing sound and final countdown ticks. Each of the 21 events has a play button. The GM can replace any event with an audio file. |
| Advanced (GM only, table default) | Whether players can customize the interface and pick their own theme, extra CSS for the table, and export/import preferences. |

Sounds are synthesized by the module itself (no third-party files) and follow Foundry's interface volume.

---

## 2.1 Ready-made puzzle library

Click **Library** in the GM panel. There are **36 ready-made puzzles** covering all 27 types, in five categories: **Classic fantasy**, **Dungeons and traps**, **Magic and mystery**, **Science fiction** and **Tavern and town**. Each card shows the type, family, difficulty (Easy, Medium, Hard), the start of the text, how many hints and attempts it has, and the time limit.

- **Import** brings one puzzle into your panel. **Import all in this category** (or **Import all** with no filter) brings several at once.
- Texts are imported **in the current interface language** (English or Portuguese). Once imported, the puzzle is yours: edit it freely, lock doors with it, change the theme.
- Cards for puzzles you already imported are marked **Already imported** (the button becomes *Import again*, which creates a copy).
- Some come with ready consequences (lightning or poison damage on traps, coins in the merchant's safe, a round of drinks in the innkeeper's challenge). Those that depend on another module only work when it is active.
- Filter by category and difficulty, and search by name or type.

From the API: `EnigmaForge.library()`, `EnigmaForge.libraryList()` and `await EnigmaForge.importLibrary(["lib-echo-riddle"], "en")`.

---

## 2.3 Distribute: who sees the puzzle and how it reaches players (new in v1.4)

In the panel, each puzzle's **Distribute** button (share icon) opens a window with four parts:

1. **Who can open:** *Every player* or *Only chosen players* (check the players and click *Save who can open*). It applies to every way of opening: doors, items, objects, links and the show button. The GM enforces it: anyone not on the list gets "This puzzle isn't available to you", even from a macro. The GM can always open it. Restricted puzzles show a user-lock badge in the panel.
2. **Show now:** *Show to everyone* opens the window on every connected player's screen (only those allowed, if restricted). Or check some players and use *Show only to checked*.
3. **As an inventory item:** check the characters, set the name, image and description, and click *Give to checked*. The character receives an item (loot type). **Using the item** (or the *Interact* button at the top of the item sheet, or the *Examine* link in the description) opens the puzzle instead. Option *The item disappears from the inventory when the puzzle is solved* (with individual progress, only from the solver). If the puzzle is restricted and the character's owner can't open it, the window warns you. Given items are listed with a remove button.
4. **As a scene object:** pick an image, size (in squares) and **range** (how many squares the player's token may be from the object; 0 = any distance) and click *Place on the current scene*. A tile appears in the middle of the screen; move and resize it as you like. The player **clicks the object** with their token selected and close enough to open the puzzle (the cursor turns into a hand over it). The keybinding *Interact with nearby locked door or object* also works. Options: *Hide when solved* (shared progress) and *Start hidden*. Placed objects are listed with buttons to pan to it, hide/reveal and remove.

From the API: `EnigmaForge.distribute(id)`, `await EnigmaForge.giveItem(id, [actorUuid], { name, img, text, consumeOnSolve })` and `await EnigmaForge.placeObject(id, { img, size, range, hideOnSolve, hidden, x, y })`.

---

## 3. Puzzle panel (GM)

- **New puzzle:** pick the type from the list and click *New puzzle*. The editor opens; nothing is saved until you save.
- On each row: **Open/test**, **Show to players** (opens the window for everyone), **Distribute** (see section 2.3), **Edit**, **Reset progress**, **Duplicate** and **Delete**.
- **Details (arrow):**
  - *Lock selected doors*: select doors on the walls layer and click.
  - *Copy journal link*: copies `@Enigma[id]{Title}`.
  - *Export*: downloads the puzzle JSON (includes the solution).
  - List of what is locked, with buttons to **lock again** or **remove the lock**.
  - Progress: who tried, mistakes, and who solved it.
- **Drag and drop:** drag an item, actor, journal or page from the sidebar onto a puzzle to lock it.
- **Import/Export all:** buttons at the top. Import creates new IDs by default so nothing is overwritten.

---

## 4. Puzzle editor

Every save goes through the same validation. If something is wrong, a red list appears and **nothing is saved**. Warnings (yellow) don't block saving. **Saving resets the puzzle's progress**, so nobody is left with a state that doesn't match the new configuration.

### General tab
- **Name:** only the GM sees it.
- **Title:** shown in the players' window.
- **Intro text:** accepts HTML and Foundry links (`@UUID[...]`).
- **Header image.**
- **Visual theme** and **sounds for this puzzle**: for example, a safe with the Terminal theme and Digital sounds in a fantasy adventure. Players who chose a personal theme keep seeing theirs.

### Puzzle tab
Fields specific to each type (see section 6).

### Rules tab
| Rule | Effect |
|---|---|
| Attempts before lockout | 0 = unlimited. When the limit is reached the puzzle locks out and only the GM can reset it. |
| Wait after a mistake | Seconds before another try. |
| Time limit | Starts when a **player** first opens the puzzle. When it runs out, the puzzle locks out. |
| Shared or individual progress | Shared: everyone works on the same puzzle and sees each other's moves live. Individual: each player solves their own, and the lock opens only for whoever solved it (doors open for everyone). |
| Check automatically | For state puzzles (dials, switches, blocks, pieces, lasers, scales, pipes, square). When off, a **Check** button appears and each wrong check counts as an attempt. |
| Reshuffle after a mistake | Restarts the puzzle on every mistake. |
| Doors open by themselves | On solve, the door is opened instead of just unlocked. |
| Close the window on solve | Closes a few seconds later. |

### Hints tab (D&D 5e integration)
**Hints** appear in order for the party. Each one can be unlocked in one way:
- **Free:** anyone asks and it appears.
- **Skill** (e.g. `inv`, `arc`, `prc`), **Tool** (e.g. `thief`) or **Ability** (e.g. `int`) with a **DC**. The check is rolled **by the GM, on the player's character sheet** (selected token or the user's character) and shows in chat. Each character tries each hint once.
- **Language:** the hint appears if someone in the party knows the language (e.g. `draconic`).
- **Unlock by itself after N mistakes:** works together with any of the above. With 3, for example, the hint appears for everyone on the third mistake.

**Inscriptions** are texts tied to a language. Only players with a character who knows the language receive the text. Others see "writing no one in your party can read". The text never even reaches the computer of someone who doesn't know the language.

### Consequences tab
Three lists: **On solve**, **On mistake** and **On lockout**. Run by the GM, in order. Each can have a delay in milliseconds. If one fails, the GM gets a warning and the rest continue. In every UUID field you can **drag the document** in.

| Consequence | What it does |
|---|---|
| Chat message | Text (HTML allowed), optionally GM only. |
| Change door | Opens, closes or locks a door (wall UUID). |
| Unlock document/door | Unlocks another lock (chain puzzles). |
| Lock again | Locks a document again. |
| Show/hide tile | Also works with drawings, tokens, lights, sounds and notes. |
| Play sound | Plays for everyone. |
| Run macro | The macro receives `puzzleId`, `puzzle`, `userId`, `actor` and `actorUuid`. |
| **Trigger trap** | Uses an item (with an activity) from an actor, such as a "Traps" NPC, targeting whoever acted or the party. **With MidiQOL active**, it goes through Midi's full workflow (attack, save, damage, conditions) via `MidiQOL.completeActivityUse`. Without MidiQOL, it targets the tokens and uses the activity through dnd5e. |
| Deal damage | Rolls the formula and applies damage of the chosen type (dnd5e resistances apply). |
| Apply/remove condition | E.g. `poisoned`, `prone`, `blinded`. |
| Give item | Copies an item to the solver's character (or the party) and announces it in chat. |
| Release journal | Grants observer permission and, if checked, shows the journal to players. |
| Give or take coins | E.g. `10gp 5sp`. Uses Item Piles for change when active. |
| Item pile (Item Piles) | Unlock, lock, open or close a pile, put an item or coins in it, or open the pile window for the solver. |
| Drunkenness (Alcohol system) | Increase, decrease or reset inebriation points. |
| Sheet counter (Custom D&D 5e) | Add, subtract, set, check, uncheck or reset a counter. |
| Reset the puzzle | Useful for repeatable puzzles (with a delay). |

Locks tied to the puzzle **open by themselves** on solve. You don't need a consequence for that.

### Reward tab
Title, text and image shown in the window **only after solving**. Visual only. To actually hand over an item, use *Give item*.

### JSON tab
Advanced editing and quick copy. It shows the solution, so don't share it.

---

## 5. Locks: how players find the puzzle

| Where | What the player experiences |
|---|---|
| **Door** | The door is locked. Clicking it opens the puzzle (and plays the locked-door sound). The *Interact with nearby locked door* keybinding also works. On solve, the door unlocks (or opens, if configured). |
| **Item** | Using the item (attack, spell, consume, including through MidiQOL) is blocked and opens the puzzle. The item sheet is covered by a "Locked by a puzzle" panel. |
| **Actor / token** | The sheet is covered (great for chests and safes made as actors). |
| **Journal** | The whole journal is covered. |
| **Journal page** | Only that page is covered inside the journal. |
| **Item pile** | With Item Piles, clicking the pile opens the puzzle instead of the inventory. |
| **Text link** | `@Enigma[id]{Open the safe}` in any journal, item or message becomes a button. |
| **Puzzle item** (v1.4) | An inventory item that opens the puzzle when used. See section 2.3. |
| **Scene object** (v1.4) | A tile the player clicks, with their token nearby, to open the puzzle. See section 2.3. |
| **Region** | Use the region's native *Execute Script* behavior with: `EnigmaForge.open("PUZZLE_ID")`. |

---

## 6. The 27 puzzle types

### Locks
1. **Keypad (PIN/code):** keys with any symbols you like (numbers, letters, runes). Option to hide what was typed. In v1.4 you can type on the computer keyboard (Backspace deletes, Enter opens); it goes to the last keypad window opened or clicked.
2. **Password / riddle:** several accepted answers. Ignores case, accents and punctuation (all configurable). Ideal for riddles.
3. **Multiple choice:** one or several correct answers. Option to shuffle the order.
4. **Cipher:** you write the message and the module enciphers it: **Caesar**, **Atbash**, **Vigenère** (keyword), **random substitution** or **runes**. You can give a few letters as clues and show a helper alphabet. In v1.4 players get a **scratchpad**: they note "this letter becomes that one" and see the message partially deciphered.
5. **Dials:** three styles: **cryptex** (rollers), **concentric rings** (animated) and **rotating statues** (arrows). Option for **coupled dials**: turning one also turns the next. In v1.4 the mouse wheel turns dials and statues.
6. **Switches and levers:** free mode (match the pattern) or **lights out** (each lever also flips its neighbors). In lights out, the module only generates solvable starting positions.
7. **Symbol sequence:** plates, bells, runes in the right order. Strict mode: a wrong step fails immediately. New in v1.4: **memory mode** (like the repeat-the-lights game): the buttons light up in the right order when the player asks, a limited number of times.
8. **Color code** (new in v1.4): build the combination of colored gems. After each guess the lock shows how many are the right color in the right place (filled dot) and how many are the right color in the wrong place (hollow dot). Fixed or random combination (with or without repeats). When the round's guesses run out, it counts a mistake and a new round starts.

### Puzzle engine
9. **Sliding blocks:** 3×3 to 5×5, with numbers or an image. Always solvable. In v1.4 the *See it finished* button shows the assembled image.
10. **Arrange pieces / anagram:** shuffled letters, words or lines. The player swaps two at a time.
11. **Mirrors and lasers:** grid drawn as text:
    ```
    >..R..
    .#....
    ...L.T
    ```
    `>` `<` `^` `v` light source, `T` target crystal, `#` wall, `/` `\` fixed mirror, `R`/`L` rotating mirror. The editor **rejects unsolvable grids** (up to 16 rotating mirrors). The beam is drawn live.
12. **Scales / weight plates:** objects with weights and a target weight, which can be hidden (secret pressure plate). The editor rejects impossible targets.
13. **Arcane circuit:** rotate the pieces until the energy from the central stone reaches every rune. Always generated solvable.
14. **Rune square (sudoku):** 4×4, 6×6 or 9×9, with numbers or symbols. Generated automatically or from your own grid (the editor checks it is solvable). Any valid fill counts.
15. **Maze** (new in v1.4): take the marker from the entrance to the exit with the on-screen arrows or the keyboard (or W A S D). Each session generates a new maze (4×4 to 14×14), always with an exit. With **fog**, walls only show on squares the party has visited. Options: a step limit beyond the shortest path (going over counts a mistake and returns to the entrance) and bumping a wall counting as a mistake.
16. **Towers (discs and pillars)** (new in v1.4): move every disc (3 to 7) to the marked pillar, only the top one at a time and never a larger one on a smaller one. You can name the discs and limit moves beyond the minimum.
17. **Alchemical mixture** (new in v1.4): each ingredient changes the potion's properties (e.g. Heat, Glow, Essence). Add doses to the cauldron until you hit the exact values and pour. Values visible or only in the hints. The editor rejects targets no mixture can reach.

### Reveals
18. **Break the seal:** strikes on the seal. Option to add the character's **Strength** modifier.
19. **Clear the dust:** drag the mouse to reveal the image. Everyone clears together and sees it live.
20. **Trace the magic circle:** pentagram, hexagram, heptagram, triangle, crossed square or a custom shape. Visible guide or secret shape. A wrong stroke undoes the drawing (optionally counts as a failure).
21. **Rune pairs:** memory game. Positions stay on the GM side: the player only receives a stone's rune when flipping it. In v1.4: **peeks** (0 to 3), which show every stone for a few seconds.
22. **Lockpicks** (two versions in v1.4):
    - **Pins:** set each pin at the right moment. The hit window grows with **Dexterity** (3% per point) and with **Thieves' Tools** proficiency (6%, or 12% with expertise). A broken pick counts as an attempt (can trigger a trap). Drunk characters (Alcohol system) get a window 4% smaller per level.
    - **Turn the pick** (new): move the mouse (or the arrow keys, Shift for bigger steps) to position the pick and click (or Space) to turn the cylinder. Far from the sweet spot the cylinder barely moves; close to it, it turns almost all the way. Forcing it off the spot wears down the pick, which breaks at zero (counts as a mistake). The **spot stays on the GM side**. Difficulties Simple, Common, Reinforced and Masterwork, and 1 to 4 cylinders in a row. **Dexterity** and **Thieves' Tools** widen the spot and make the pick sturdier; **Sleight of Hand** reduces damage to the pick; drunkenness narrows the spot. The character's bonuses show in the window.

### Technology
Each type comes with a suggested theme (Terminal, Neon or Glacial), which you can change on the General tab.

23. **Terminal hack:** the screen shows several words among memory "garbage", and the terminal reports the **likeness** (how many letters are in the right position) of each attempt. Hitting the password opens it. When the round's attempts run out, the terminal locks (counts as a mistake) and restarts, with a new password if it is randomized. You can write the words and password, or let the module generate them. In v1.4 the terminal got a **command line**, with three input modes:
    - **Type and click** (default): clicking a word copies it to the command line and the player confirms with Enter; typing directly works too. Tab completes the word, ↑/↓ recall previous commands.
    - **Type only:** the words stay on screen, but the password must be written.
    - **Click only:** as in v1.2.
    Commands: `help`, `clear` and `scrub` (removes a wrong word; Portuguese `ajuda`, `limpar`, `isca` also work). Option **accept any word of the right length**: players can try words outside the list and get the likeness.
24. **Code matrix:** pick codes alternating between the highlighted **row** and **column** to build the required sequences in the buffer. The module always plants at least one solving path. A full buffer without the sequences counts as a mistake and clears it.
25. **Tune the signal:** adjust frequency, amplitude and (optionally) phase until your wave matches the target wave. Shows sync in %. Optional interference on the target wave.
26. **Power cores:** rebooting a core flips it and its neighbors. Turn them all on. Difficulty is how many cores were scrambled (always solvable).
27. **Intercept packets:** packets run along the line. Click Capture when the marked packet is inside the scanner. The scanner grows with **Intelligence** (2% per point) and with proficiency in a **tool of your choice** (including tools created in Custom D&D 5e), and shrinks with drunkenness.

## 6.1 Integrations with other modules

The GM panel shows which integrations are active. None is required: without the module, the matching option simply does nothing (and shows as "module inactive" in the editor).

**Item Piles (+ Item Piles: D&D 5e)**
- **Lock piles with a puzzle:** drag the pile (chest, corpse, shop) onto the puzzle in the panel. While locked, clicking the pile opens the puzzle instead of the inventory.
- **"Item pile" consequence:** unlock, lock, open or close the pile, put an item or coins in it, or open the pile window for the solver.
- **"Give item"** uses Item Piles when active, so identical items stack.
- **"Give or take coins"** uses Item Piles for change and custom currencies.

**Alcohol system for DnD 5e**
- **Drunkenness gets in the way** (setting, on by default): Tipsy, Drunk or Wasted characters see the board sway and blur, with a badge in the window, and get a smaller hit window on lockpicks and the packet scanner.
- **"Drunkenness" consequence:** increase, decrease or reset inebriation for the solver or the party (e.g. a mead-vapor trap).

**Custom D&D 5e**
- Skills, tools, abilities, languages, conditions, damage types and currencies created in Custom D&D 5e appear automatically in the editor lists.
- **"Sheet counter" consequence:** add, subtract, set, check, uncheck or reset a Custom D&D 5e counter (e.g. "Luck Points", "Corruption").

---

## 7. Macro API

Available as `EnigmaForge` and `game.modules.get("enigma-forge").api`.

```js
EnigmaForge.types();                       // list the types
EnigmaForge.open("ID");                    // open for the caller
// GM only:
const id = await EnigmaForge.create({ type: "keypad", name: "Baron's safe", secret: { code: "1789" } });
await EnigmaForge.lock("Scene.x.Wall.y", id);  // lock door/item/actor/journal
await EnigmaForge.show(id);                // open for every player
await EnigmaForge.reset(id);
await EnigmaForge.solve(id);               // solve and run consequences
await EnigmaForge.removeLock(uuid);
EnigmaForge.manager(); EnigmaForge.edit(id);
// Interface and sounds:
EnigmaForge.interface();                   // open "Customize interface"
EnigmaForge.prefs();                       // preferences in use for this user
EnigmaForge.sound("success");              // play a sound (see EnigmaForge.sounds())
// Library and language (v1.3):
EnigmaForge.distribute(id);                // open the Distribute window (v1.4)
await EnigmaForge.giveItem(id, [actor.uuid], { name: "Torn map", consumeOnSolve: true });
await EnigmaForge.placeObject(id, { img: "icons/svg/chest.svg", size: 1, range: 2, hideOnSolve: true });
EnigmaForge.library();                     // open the library
EnigmaForge.libraryList();                 // [{ id, type, category, difficulty, name }]
await EnigmaForge.importLibrary(["lib-three-doors"], "en"); // created ids
EnigmaForge.language();                    // "pt" or "en"
```
The `Hooks.on("enigma-forge.ready", api => ...)` hook fires when the API is ready.

---

## 8. How the module prevents errors and cheating

- **The GM is the authority.** The solution is never sent to players. They send intentions ("I turned dial 2") and the GM's client decides. The sender of each message is identified by the Foundry server, not by a field the player could forge.
- **Validation everywhere:** on save, import and load. Impossible puzzles (unsolvable lasers, unreachable weight, unsolvable sudoku, missing symbol) are rejected with a clear message.
- **Queued actions:** two people acting at once never trample each other. Each action is validated (size, indices, type) and rate-limited.
- **Fault isolation:** a failing consequence doesn't stop the others. A type with an error shows a warning instead of freezing the window.
- **Resilient persistence:** progress is saved in the vault (batched every 0.8 s) and survives a page reload. If the responsible GM drops, another connected GM takes over and reads the vault.
- **Request timeouts:** if the GM doesn't answer within 12 s, the player gets a warning instead of hanging.

### Known limits (honest)
- **Lockpicks (pins version)** and **dust** are reflex minigames: each pin or swipe result is accepted as the client sends it. The **turn the pick** version is checked by the GM.
- **Who can open** is checked by the GM on every action, but, like any world data, the puzzle definition lives in the vault journal. The restriction stops a player from opening and playing, not an experienced player from reading the database through the console.
- **Scene objects:** range is measured in squares, in a straight line, from the token's center to the tile's edge (walls are ignored).
- Foundry sends the world database to clients. A player who knows the browser console could try to read the vault journal. For tables with that risk, don't put obvious solutions in the text.
- On items the player owns, they technically have permission to edit flags and remove the lock. Prefer locking items still held by an NPC or in a chest.
- Labels that come from the dnd5e system (skill, language and condition names) show in Foundry's language, not the one chosen for the module.
- Text the GM writes in puzzles (titles, riddles, hints) is not translated. Library puzzles are imported in the current language.

---

## 9. What was and wasn't tested

**Tested:**
- 33 automated logic tests (Node): all 27 types, the 36 library puzzles in both languages, the translation dictionary, validation, ciphers, laser/pipe/sudoku generators, the engine with attempts, lockout, time limit, individual scope, hints, languages, simultaneous actions and 300 random actions per type with no unhandled error.
- The interface in a real browser (Chromium) with a **simulated** Foundry: all types open and render, the library imports and the imported puzzle solves, themes, sounds, the futuristic types and the integrations (with simulated Item Piles, Alcohol system and Custom D&D 5e). A sweep with the interface in English opens the panel, library, all 29 puzzles, every editor tab for each type and the customization window without finding leftover Portuguese. In v1.4 also: the library scrolls; the 4 new types, the turning lockpick and the terminal command line play and solve through the interface; the sequence memory mode lights up; peeks flip the stones; the physical keyboard only reaches the last keypad used; and the Distribute window saves who can open, shows only to allowed players, gives items (using the item opens the puzzle and the sheet gets an Interact button), places the scene object, answers correctly for a player with no token, far away and nearby, refuses disallowed players over the socket, and solving removes single-use items and hides the object. Every suite ran 3 times in a row with no failures. No JavaScript errors.

**Not tested (no Foundry install was available):**
- Running inside real Foundry v14 with dnd5e 6.1 and MidiQOL 14.7.
- Puzzle items on a real dnd5e 6 sheet (the activity-use hook and the sheet button) and clicking objects on the real Foundry v14 canvas.
- Clicking a locked door, traps through MidiQOL, sheet rolls, socket sync between two computers, drag and drop, the file picker and the scene control button.
- The real Item Piles, Alcohol system and Custom D&D 5e modules (tested with simulated versions built from their source code).

Suggested first test: import **Dwarven vault keypad** from the library (code 7319), lock a door with it, log in as a player in a second tab and click the door.
