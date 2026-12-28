// Trap Hub's web half. Runs in Root.html, the document every game page iframe sits in. Draws the Trap Hub window over
// all of them, styled like the game's panels, and puts a trap button with a count badge in the HUD's tool column
// (bottom left, above the phone and bag buttons), built like the game's buttons there. Talks to the plugin through
// Exiled's Toolkit's page API ("slmod|traphub|<verb>" over vuplex) and is driven by window.__sltraphub.
(function () {
  if (window.__sltraphub) return;

  var PREFIX = 'slmod|traphub|';
  var HUD_CLASS = 'th-hud-btn';
  // Trap Hub's place in the HUD's tool column when Exiled's Toolkit lays it out in columns of four.
  var DOCK_ORDER = '10';
  var HUD_PAGE = /CoreUI1\.html/;
  // The name the plugin's own UI size setting draws Trap Hub's panels at (Interface > UiScale).
  var UI_SIZE_NAME = 'TrapHub';
  var BUSY_TIMEOUT_MS = 5000;
  // Cards and rows drawn at first, and added each time the player scrolls near the end.
  var TRAP_STEP = 24;
  var BAIT_STEP = 30;
  var MAX_ADD = 30;
  var MAX_KEEP = 99;
  var MAX_NAMES = 3;
  var TOP_ODDS = 3;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // A cage: a top bar, three bars and a floor, on the 24-unit grid the game's HUD icons use.
  var CAGE_PATH = 'M3 3h18v3H3V3zm2 4h2v10H5V7zm5 0h2v10h-2V7zm5 0h2v10h-2V7zm4 0h2v10h-2V7zM3 18h18v3H3v-3z';
  var TABS = ['traps', 'bait', 'settings'];
  var TAB_WORD = { traps: 'tabTraps', bait: 'tabBait', settings: 'tabSettings' };
  var STATE_WORD = { armed: 'stArmed', prey: 'stPrey', nobait: 'stNoBait', halted: 'stHalted' };
  var SHOWS = [['needs', 'needsYou'], ['armed', 'stArmed'], ['all', 'fAll']];
  var STATE_TONE = { armed: 'good', prey: 'warn', nobait: 'bad', halted: 'warn' };
  // The jobs on the left: the filter each one turns on, its name and the colour of its count.
  var TODOS = [['collect', 'tCollect', 'ex-good'], ['bait', 'tBait', 'ex-warn'], ['nobait', 'tNoBaitLeft', 'ex-bad'], ['worn', 'tBreaks', 'ex-warn'], ['halted', 'stHalted', 'ex-soft']];
  var BAIT_SHOWS = [['owned', 'fOwned'], ['allowed', 'fAllowed'], ['blocked', 'fBlocked'], ['inpreset', 'fInPreset'], ['all', 'fAll']];
  var KINDS = ['universal', 'preference', 'specialized', 'balanced', 'other'];
  var KIND_WORD = { universal: 'kUniversal', preference: 'kPreference', specialized: 'kSpecialized', balanced: 'kBalanced', other: 'kOther' };
  var SOUNDS = [['cage', 'sCage'], ['net', 'sNet'], ['other', 'sOther']];
  var MODES = [['Normal', 'mNormal'], ['Once', 'mOnce'], ['Muted', 'mMuted']];
  var AUTOS = [['off', 'autoOff'], ['nearby', 'autoNearby'], ['always', 'autoAlways']];
  // Presses the page answers itself; everything else goes to the plugin.
  var LOCAL = {
    tab: pickTab, pick: pickTrap, 'goto': gotoTrap, show: toggleShow,
    bait: pickBait, baitback: function () { pickBait(state.baitSel); },
    filter: function (v) { showBaits(function () { state.baitShow = v; }); }, allowshown: allowShown,
    kind: function (v) { showBaits(function () { state.kind = state.kind === v ? '' : v; }); },
    preset: pickPreset, presetgo: function (v) { state.tab = 'bait'; pickPreset(v); }, newpreset: newPreset,
    stepup: function (i) { moveStep(+i, -1); }, stepdown: function (i) { moveStep(+i, 1); }, stepdel: removeStep,
    keepless: function (i) { changeKeep(+i, -1); }, keepmore: function (i) { changeKeep(+i, 1); }, stepadd: addStep,
    lastresort: function () { editDraft(function (d) { d.lastResort = !d.lastResort; }); },
    spoil: function () { editDraft(function (d) { d.spoilFirst = !d.spoilFirst; }); },
    source: function (v) { editDraft(function (d) { d.source = v; }); },
    autoset: function (v) { editDraft(function (d) { d.auto = v; }); },
    deftype: toggleDefaultType
  };
  // Presses that ask before they act: the first press arms the button, the second sends it.
  var CONFIRMED = { dismantle: true, deletepreset: true };
  // The plugin hands over the words in the game's language before every call (Texts.cs); English stands in until then.
  var ENGLISH = {
    tabTraps: 'Traps', tabBait: 'Bait', tabSettings: 'Settings', 'nTraps.one': '{0} trap', nTraps: '{0} traps', 'sumNeed.one': '{0} needs you', sumNeed: '{0} need you',
    floor: 'Floor {0}', here: 'You are here', stArmed: 'Armed', stPrey: 'Prey', stNoBait: 'No bait', stHalted: 'Full', caught: 'Caught: {0}',
    nextShort: 'Empty, will use {0}', nextNone: 'No allowed bait left for its preset', 'catches.one': '{0} catch left', catches: '{0} catches left',
    breaks: 'Breaks on its next catch', store: 'Catches stored: {0}', queued: 'Queued', take: 'Take', rebait: 'Re-bait', dismantle: 'Dismantle',
    confirm: 'Sure?', preset: 'Bait preset', typeDefault: 'Default ({0})', useDefault: 'Default', ownPick: 'Custom', none: 'None',
    empty: 'No traps placed at home yet.', noMatch: 'No traps match.', keepN: 'keep {0}', notTaken: 'This trap can\'t use this bait',
    oddsNow: 'Catch odds now', otherPrey: 'Other prey', nothing: 'Nothing', wear: 'Wear', needsYou: 'Needs you', fAll: 'All',
    allFine: 'All your traps are armed and baited.', findTrap: 'Find a trap, room or prey',
    checkAll: 'Check all traps ({0})', checkNote: 'Traps to collect from: {0}. Traps to bait: {1}.', checkFloor: 'This floor only ({0})',
    takeOnly: 'Collect only ({0})', baitOnly: 'Bait only ({0})', tCollect: 'Collect', tBait: 'Set bait', tNoBaitLeft: 'No bait left',
    tNoBaitLeftSub: 'Allow more bait, or add some to its preset', tBreaks: 'Breaks soon', back: 'Back',
    nextBait: 'Next bait', inTrap: 'In the trap', noSaveYet: 'Save the game once to pick presets per trap.', tabPresets: 'Bait presets',
    typeUses: 'Each trap type uses', newPreset: 'New preset', name: 'Name', steps: 'Bait order',
    stepsNote: 'Trap Hub uses the first bait in this list that you have more of than its Keep number.', noSteps: 'No baits yet. Add some below.', keep: 'Keep',
    own: 'You have {0}', notAllowed: 'Not allowed, skipped', lastResort: 'Then any allowed universal bait', rules: 'Rules', source: 'Take bait from',
    srcBag: 'Bag only', srcHome: 'Bag, then home storage', spoilFirst: 'Use the food closest to spoiling first', auto: 'Auto re-bait',
    autoOff: 'Off', autoNearby: 'On my floor', autoAlways: 'Always', autoNote: 'Baits empty traps from this preset without you walking over to them.',
    defaultFor: 'Default for', defaultForList: 'Default for {0}', listComma: ', ', clause: '{0}, {1}', save: 'Save', delete: 'Delete', addBait: 'Add a bait', search: 'Search', usedBy: 'Traps using it',
    usedNone: 'No trap uses this preset yet.', more: '{0} more. Search to narrow the list.', unsaved: 'Unsaved changes', tabAllowed: 'Allowed bait',
    allowedNote: 'Trap Hub only puts bait you allow here in your traps. Everything starts blocked.', fOwned: 'I own', fAllowed: 'Allowed',
    fBlocked: 'Blocked', fInPreset: 'In a preset', kUniversal: 'Universal', kPreference: 'Preference', kSpecialized: 'Specialized',
    kBalanced: 'Balanced', kOther: 'Other', allowPresets: 'Allow everything in my presets', allowUniversal: 'Allow universal bait I own',
    allowShown: 'Allow all shown', blockShown: 'Block all shown', allowed: 'Allowed', blocked: 'Blocked', allow: 'Allow', block: 'Block',
    noBaitMatch: 'No bait matches these filters.', inPresets: 'In your presets', presetStep: '{0}, step {1}', skipped: 'Skipped while blocked',
    notInPresets: 'Not in any preset.', drawsIn: 'Attracts', takenByHead: 'Traps that take it', sounds: 'Catch sounds',
    soundsNote: 'The sound a trap plays while it holds a catch. Chime once plays it for 3 seconds, then stops.', sCage: 'Live Capture Cage',
    sNet: 'Simple Bird Net', sOther: 'Mousetrap, Iron Animal Trap, Auto Trap Cage', mNormal: 'Normal', mOnce: 'Chime once', mMuted: 'Muted',
    quietTraps: 'Quiet Traps is installed, so it handles catch sounds.', keys: 'Hotkeys', keyCheck: 'Check traps',
    keyCheckNote: 'Collects every catch, then baits every empty trap from its bait preset.', keyWindow: 'Open Trap Hub',
    keyWindowNote: 'Change the keys in the mod config: PanelKey, PanelKeyShift and CheckKey.', keyOff: 'Not set', footWindow: 'this window',
    keyNone: 'No key is set. Use the trap button on the left of the screen.',
    presetFile: 'Presets and allowed bait are kept in BepInEx/config/trap-hub.json, shared by every save.', escClose: 'Esc to close',
    tip: 'Your traps: catches, bait and wear', rollHead: 'Next chance to catch', rollSoon: 'Within the hour', 'rollIn.one': 'In {0} hour', rollIn: 'In {0} hours', editPreset: 'Edit preset',
    hEmpty: 'empty, will use', hNoBait: 'empty, no bait left', hWornOut: 'worn out, repair or replace', hFull: 'full, collect to restart', hLeft: '{0} left', hStored: 'Stored catch', hNextCheck: 'Next check:', hPrey: '{0} prey', hToBait: '{0} to bait', hWorn: '{0} about to break', hCollect: 'Collect {0}', hBaitWith: 'Bait with {0}', hRebaitOn: 'RE-BAIT IS ON', hRefill: 'Refill traps you empty', hRefillWith: 'refill with', 'hFoot.one': '{0} trap on {1} floors, starting with this floor', hFoot: '{0} traps on {1} floors, starting with this floor', 'hFootOneFloor.one': '{0} trap on 1 floor', hFootOneFloor: '{0} traps on 1 floor', hIdle: 'Nothing to check: every trap is armed and baited.', hSkipBreaks: '{0} in {1} breaks on its next catch, so it is emptied but not re-baited.', hSkipNoBait: '{0} in {1} has no bait left, so it is skipped.', hSkipMore: '{0} more skipped.',
    hRebaitAll: 'Re-bait traps', hFillFoot: 'Traps getting bait now: {0}. Catches stay in the traps.',
    hFillIdle: 'Nothing to re-bait: every trap that takes bait has some.', hFillNone: 'Traps with no bait left to use: {0}.'
  };

  var state = {
    data: { ready: false, note: '' }, isOpen: false, isLive: false, key: '', badge: 0, tab: 'traps', sel: '', show: 'all', trapSearch: '',
    baitSel: 0, baitShow: 'owned', kind: '', search: '', presetId: '', draft: null, draftOf: '', pendingNewFrom: null, addSearch: '',
    armed: '', typing: null, trapRows: TRAP_STEP, baitRows: BAIT_STEP, useRows: TRAP_STEP
  };
  var cat = { types: {}, baits: {}, prey: {}, baitList: [], typeList: [] };
  // Looked up for every row on every refresh, so they are maps built once per view rather than list scans.
  var allowedSet = new Set();
  var presetUses = {};
  var ui = null;
  var isBusy = false;
  var busyTimer = 0;
  // Bumped with each new catalog, so lines drawn from its names are redrawn when the names change.
  var catalogSeq = 0;
  var hasReportedHudPlaced = false;

  function words() {
    return window.__sltraphubWords || ENGLISH;
  }

  function say(key) {
    var text = words()[key] || ENGLISH[key] || key;

    for (var i = 1; i < arguments.length; i++) text = text.split('{' + (i - 1) + '}').join(String(arguments[i]));

    return text;
  }

  // A count by name, worded for that number: "1 trap", "2 traps", or a translation's form for it.
  function sayN(key, count) {
    return window.ExiledText.countNamed(words(), key, count);
  }

  // A count with its number picked out, as in "3 need you": the number is bold, the rest is plain.
  // Through the Toolkit's bridge. Nothing goes before its page API is there; the page says it is ready once it is.
  function send(message) {
    if (etk) etk.send(PREFIX, message);
  }

  // One press at a time: a double click would otherwise ask twice. Every press is answered by a status line, which
  // frees the buttons; the timer frees them anyway if that answer never comes.
  function sendAction(message) {
    if (isBusy) return;

    isBusy = true;
    clearTimeout(busyTimer);
    busyTimer = setTimeout(clearBusy, BUSY_TIMEOUT_MS);
    send(message);
  }

  function clearBusy() {
    isBusy = false;
    clearTimeout(busyTimer);
  }

  // ---------- pieces ----------

  // The shared look, which the plugin sends ahead of this script.
  function look() {
    return window.ExiledLook;
  }

  function el(tag, className, content) {
    return look().el(document, tag, className, content);
  }

  function put(parent) {
    for (var i = 1; i < arguments.length; i++) {
      if (arguments[i]) parent.appendChild(arguments[i]);
    }

    return parent;
  }

  function write(node, content) {
    look().text(node, content);

    return node;
  }

  // Words that stay the same until the game's language changes. drawWords writes them.
  function word(node, key) {
    ui.words.push([node, key]);

    return node;
  }

  function drawWords() {
    ui.words.forEach(function (pair) {
      if (pair[0].tagName === 'INPUT') look().attr(pair[0], 'placeholder', say(pair[1]));
      else write(pair[0], say(pair[1]));
    });
  }

  function act(node, action, args) {
    look().attr(node, 'data-act', action);
    look().attr(node, 'data-args', args);

    return node;
  }

  // A button that comes and goes. While hidden it has no action either.
  function offer(node, isShown, action, args, isOn) {
    look().show(node, isShown);
    look().off(node, isOn === false);
    act(node, isShown ? action : null, isShown ? args : null);

    return node;
  }

  function textBox(field, key) {
    var input = el('input');

    input.setAttribute('data-field', field);

    return word(input, key);
  }

  function searchBox(field, key) {
    return put(el('div', 'ex-find'), textBox(field, key));
  }

  // The box the player is typing in keeps what they typed.
  function fill(input, value) {
    if (state.typing !== input && input.value !== value) input.value = value;
  }

  function heading(key) {
    var node = el('div', 'ex-h');

    node.thCount = el('em');

    return put(node, word(el('span'), key), node.thCount);
  }

  // An icon in a box of a fixed size. Without a picture, or with a broken one, the box shows the name's first letter.
  function pic(size) {
    var node = el('span', 'th-pic ' + size);

    node.thSize = size;
    node.thImg = node.appendChild(el('img'));

    return node;
  }

  function drawPic(node, item) {
    var src = item && item.icon || '';
    var letter = item ? String(item.name || '?').charAt(0).toUpperCase() : '';

    if (node.thSrc === src && node.thLetter === letter) return node;

    node.thSrc = src;
    node.thLetter = letter;
    look().cls(node, 'th-pic ' + node.thSize + (src ? '' : ' none'));
    look().attr(node, 'data-letter', letter);
    look().img(node.thImg, src);

    return node;
  }

  function onBrokenPicture(e) {
    var box = e.target && e.target.tagName === 'IMG' && e.target.parentNode;

    if (box && box.thSize) look().cls(box, 'th-pic ' + box.thSize + ' none');
  }

  // A row of small icons.
  function drawPics(parent, items, size) {
    look().list(parent, items, function (item) { return item.id; }, function () { return pic(size); }, drawPic);
  }

  // Buttons where one or more can be on: {args, label, count, isOn, item}.
  function drawChoices(parent, action, choices, isEnabled) {
    look().list(parent, choices, function (c) { return c.args; }, function (c) {
      var node = el('button', 'ex-chip');

      node.thPic = c.item ? node.appendChild(pic('p18')) : null;
      node.thSay = node.appendChild(el('span'));
      node.thCount = c.count != null ? node.appendChild(el('b')) : null;

      return node;
    }, function (node, c) {
      look().cls(node, 'ex-chip' + (c.isOn ? ' on' : ''));
      look().off(node, isEnabled === false);
      act(node, action, c.args);
      write(node.thSay, c.label);

      if (node.thPic) drawPic(node.thPic, c.item);
      if (node.thCount) write(node.thCount, c.count);
    });
  }

  function drawPill(node, content, tone) {
    look().show(node, !!content);
    look().cls(node, 'ex-pill' + (tone ? ' ' + tone : ''));
    write(node, content);
  }

  function drawSwitch(node, isOn) {
    look().cls(node, 'ex-sw' + (isOn ? ' on' : ''));
  }

  // Puts one node in a place that shows one at a time. The others stay built, out of the page.
  function swap(place, node) {
    if (node.parentNode === place) return;

    place.textContent = '';
    place.appendChild(node);
  }

  function svg(path) {
    var node = document.createElementNS(SVG_NS, 'svg');
    var shape = document.createElementNS(SVG_NS, 'path');

    node.setAttribute('viewBox', '0 0 24 24');
    shape.setAttribute('d', path);
    shape.setAttribute('fill', 'currentColor');
    node.appendChild(shape);

    return node;
  }

  function idOf(thing) {
    return thing.id;
  }

  var CSS = [
    '#th-root{z-index:2147483000}',
    '.th-win{width:min(1400px,96vw);height:min(800px,92vh)}',
    '.th-tabs{gap:4px;margin:0 6px 0 4px;border-radius:9px;overflow:hidden}',
    '.th-tabs .ex-tab{min-width:104px;padding:0 14px}',
    '.th-need b{color:#ffb02e}',
    '.th-away{display:flex;flex:1}',
    '.th-page{display:flex;flex:1;min-width:0;min-height:0}',
    '.th-pic{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;color:#a9a196;font-weight:700}',
    '.th-pic img{width:100%;height:100%;object-fit:contain}',
    '.th-pic.none img{display:none}',
    '.th-pic.none::after{content:attr(data-letter)}',
    '.p18{width:18px;height:18px;font-size:11px}.p22{width:22px;height:22px;font-size:12px}.p32{width:32px;height:32px}.p46{width:46px;height:46px;font-size:20px}.p60{width:60px;height:60px;font-size:26px}',
    '.th-pics{display:flex;flex:none;gap:4px}.th-pics:empty{display:none}',
    '.ex-chip .th-pic{margin:-2px 6px -2px -4px;vertical-align:middle}',
    '.th-wrap{display:flex;flex-wrap:wrap;gap:6px}',
    '.th-pad{display:flex;flex-direction:column;flex:none;gap:8px;padding:10px 12px;border-top:1px solid #ffffff1c}',
    '.th-pad .th-wrap>*{flex:1 1 auto}',
    // Traps
    '.th-left{width:300px}',
    '.th-left .ex-chip{padding:0 10px}',
    '.th-todo{min-height:52px;margin-bottom:4px;border:2px solid transparent}',
    '.th-todo.on{border-color:#ffc933}',
    '.th-todo small{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}',
    '.th-todo>b{min-width:26px;font-size:18px;text-align:center}',
    '.th-left .th-pad{margin:0 -4px -10px -12px}',
    '.th-refill{display:flex;align-items:center;gap:8px}.th-refill span{flex:1;min-width:0}',
    '.th-grp{margin-bottom:12px}',
    '.th-grp .ex-h{margin-bottom:6px}',
    '.th-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(268px,1fr));gap:8px}',
    '.th-trap{display:flex;flex-direction:column;gap:7px}',
    '.th-top{display:flex;align-items:center;gap:10px}',
    '.th-top .ex-two{display:flex;flex-direction:column;gap:2px}',
    '.th-in{display:flex!important;align-items:center;gap:5px;min-height:18px;color:#d9cfc0;font-size:12px}',
    '.th-in>span:last-child,.th-low>span{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}',
    '.th-pills{display:flex;flex-direction:column;align-items:flex-end;gap:3px}',
    '.th-low{display:flex;align-items:center;gap:8px;min-height:18px;color:#a9a196;font-size:12px}',
    '.th-low .ex-bar{width:44px;flex:none}',
    '.th-low>span{flex:1;min-width:0}',
    '.th-odds{display:flex;flex:none;gap:7px}',
    '.th-odd{display:flex;align-items:center;gap:3px;color:#d9cfc0}',
    '.th-right{width:372px}',
    '.th-body{display:flex;flex-direction:column;gap:8px;padding:12px 8px 12px 12px}',
    '.th-body>*{flex:none}',
    '.th-body>.ex-h{margin-top:6px}',
    '.th-body .ex-plate{width:68px;height:68px;display:flex;align-items:center;justify-content:center}',
    '.th-body .ex-plate .th-pic{position:static}.th-body .ex-plate img{position:static;width:100%;height:100%}',
    '.th-who{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0}',
    '.th-kv{display:flex;align-items:center;gap:8px;min-height:24px}',
    '.th-kv>span:first-child{flex:1;min-width:0;color:#a9a196}',
    '.th-kv>b{text-align:right}',
    '.th-kv .ex-bar{width:70px;flex:none}',
    '.th-chance{display:flex;align-items:center;gap:8px;min-height:24px}',
    '.th-chance>span:nth-child(2){flex:1;min-width:0}',
    '.th-chance .ex-bar{width:96px;flex:none}',
    '.th-chance b{width:40px;text-align:right}',
    '.th-chance.nil{color:#a9a196}.th-chance.nil .ex-bar i{background:#7f858d}',
    '.th-order .ex-row{min-height:34px;margin-bottom:3px}',
    '.th-order .ex-row>span:nth-child(3){flex:1;min-width:0}',
    '.th-order .ex-row.out>*{opacity:.55}',
    '.th-order .ex-row.next{background:#51442f}',
    '.th-num{width:18px;flex:none;color:#a9a196;text-align:center}',
    '.th-order small{color:#a9a196;font-size:12px;text-align:right}',
    '.th-pad .ex-go{width:100%}',
    // Bait
    '.th-presets{width:290px}',
    '.th-presets .ex-card{display:flex;flex-direction:column;gap:4px;margin-bottom:6px}',
    '.th-presets .ex-row{min-height:36px;margin-bottom:3px}',
    '.th-presets .ex-row small{color:#a9a196;font-size:12px;text-align:right}',
    '.th-presets .ex-row>span:nth-child(2){flex:1;min-width:0}',
    '.th-presets .ex-h{margin:4px 0 8px}.th-presets .ex-btn{margin-bottom:10px}',
    '.th-edit{display:flex;flex-direction:column;gap:8px;padding-bottom:12px}.th-edit>*{flex:none}',
    '.th-edit>.ex-h{margin-top:8px}',
    '.th-named{display:flex;align-items:center;gap:8px;padding-right:8px}',
    '.th-named .ex-in{flex:1;height:38px;font-size:16px;font-weight:700}',
    '.th-stack{display:flex;flex-direction:column;gap:4px}',
    '.th-stack:empty{display:none}',
    '.th-stack .ex-row{border:2px solid transparent;min-height:48px}',
    '.th-stack .ex-row.next{border-color:#4f8e43}.th-stack .ex-row.no{border-color:#8f4337}',
    '.th-step .ex-two{min-width:128px}.th-step .ex-two small,.th-bait .ex-two b{white-space:normal}',
    '.th-step .th-pics{flex:0 1 auto;min-width:0;height:18px;flex-wrap:wrap;justify-content:flex-end;overflow:hidden}',
    '.th-move{padding:0;width:28px}',
    '.th-stack.th-thin .ex-row{min-height:38px}',
    '.th-setrow{display:flex;align-items:center;gap:12px;min-height:44px;padding:6px 10px;border-radius:8px;background:#211b16}',
    '.th-setrow .th-lbl{flex:1;min-width:0}',
    '.th-setrow .th-lbl b,.th-setrow .th-lbl small{display:block}',
    '.th-setrow .th-lbl small{color:#a9a196;font-size:12px}.th-setrow .th-lbl small:empty{display:none}',
    '.th-setrow.th-chiprow .th-lbl{flex:none}',
    '.th-setrow.th-chiprow .th-lbl b{white-space:nowrap}',
    '.th-setrow.th-chiprow .ex-chips{flex:1;min-width:0;justify-content:flex-end}',
    '.th-setrow .ex-chips{padding:0}',
    '.th-col{flex-direction:column}',
    '.th-allow{display:flex;flex-direction:column;flex:1;gap:8px;min-height:0;padding:10px 4px 0 12px}',
    '.th-allow .ex-scroll .ex-row{min-height:44px;margin-bottom:4px}',
    '.th-allow .ex-chip{height:26px;padding:0 10px;font-size:12px}',
    '.th-allow .th-pad{margin:0 -4px 0 -12px}',
    '.th-bait .ex-btn{min-width:78px;color:#74d162}.th-bait.off .ex-btn{color:#ff8a78}',
    '.th-bait.off .ex-two,.th-bait.off .th-pic{opacity:.6}',
    // Settings
    '.th-set{display:flex;flex-direction:column;gap:8px;width:100%;max-width:900px;margin:0 auto;padding-bottom:12px}',
    '.th-set>*{flex:none}.th-set>.ex-h{margin-top:10px}',
    '.th-key{padding:4px 10px;border-radius:7px;background:#40372d;font-weight:700;white-space:nowrap}',
    '.th-foot b{padding:1px 7px;border-radius:5px;background:#40372d;color:#f4efe6}'
  ].join('\n');

  function build() {
    if (ui && document.body.contains(ui.root)) return;

    var root = el('div', 'ex-ui ex-mask');

    root.id = 'th-root';
    root.style.display = 'none';
    ui = {
      root: root, win: el('div', 'ex-win th-win unity-interactive'), sub: el('div', 'ex-sub'), need: el('div', 'ex-fig th-need'),
      tabs: el('div', 'ex-tabs th-tabs'), body: el('div', 'ex-cols'), status: el('div', 'ex-say'), checkKey: el('b'), checkSay: el('span'),
      openKey: el('b'), openSay: el('span'), words: [], seenWords: null, pages: {}, cards: {}
    };
    ui.needSay = el('span');
    ui.away = put(el('div', 'th-away'), ui.awaySay = el('div', 'ex-note'));
    put(ui.need, ui.needSay);

    put(ui.win,
      put(el('div', 'ex-head'), put(el('div', 'ex-logo'), svg(CAGE_PATH)), put(el('div'), el('div', 'ex-title', 'Trap Hub'), ui.sub), el('div', 'ex-gap'), ui.need, ui.tabs, act(el('button', 'ex-x', 'X'), 'close')),
      ui.body,
      put(el('div', 'ex-foot th-foot'), ui.status, ui.checkKey, ui.checkSay, ui.openKey, ui.openSay, word(el('span'), 'escClose')));
    root.appendChild(ui.win);
    document.body.appendChild(root);

    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('focusin', onFocus);
    root.addEventListener('focusout', onBlur);
    root.addEventListener('keydown', onKey);
    // Clicks inside the window must not reach the game pages underneath; the mask itself closes nothing on purpose.
    root.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    // Error events do not bubble, so they are caught on the way down.
    root.addEventListener('error', onBrokenPicture, true);

    if (etk) dressWindow();
  }

  // Drawn at the player's UI size, once per window. The full-screen mask always fills the screen, so the window on it
  // is what must fit. A window made before the Toolkit's page API is there is dressed when the API arrives.
  function dressWindow() {
    look().dress(document);
    etk.addStyle(document, 'th-style', CSS);
    etk.size(ui.root, { mod: UI_SIZE_NAME, fit: ui.win });
  }

  function onClick(e) {
    var target = e.target.closest('[data-act]');

    if (!target) return;

    e.stopPropagation();

    if (target.disabled) return;

    var action = target.getAttribute('data-act');
    var args = target.getAttribute('data-args');
    var armKey = action + '|' + (args || '');

    if (CONFIRMED[action] && state.armed !== armKey) {
      state.armed = armKey;
      render();

      return;
    }

    var wasArmed = state.armed !== '';

    state.armed = '';

    if (LOCAL[action]) {
      LOCAL[action](args);

      return;
    }

    if (wasArmed) render();

    // Opening or shutting the window gets no status line back, and neither does the refill switch, so they must not
    // hold the buttons busy.
    if (action === 'close' || action === 'toggle' || action === 'checkrebait') {
      send(args ? action + '|' + args : action);

      return;
    }

    if (action === 'savepreset') {
      savePreset();

      return;
    }

    sendAction(args ? action + '|' + args : action);
  }

  // Text boxes: typing pauses the game's keys.
  function onFocus(e) {
    if (!isTextBox(e.target)) return;

    state.typing = e.target;
    send('focus|1');
  }

  function onBlur(e) {
    if (!isTextBox(e.target)) return;

    state.typing = null;
    send('focus|0');
  }

  function onKey(e) {
    if (e.key === 'Escape' && isTextBox(e.target) && e.target.blur) e.target.blur();
  }

  function onInput(e) {
    var field = e.target.getAttribute && e.target.getAttribute('data-field');

    if (field === 'name' && state.draft) {
      state.draft.name = e.target.value;
      drawDirty();
    } else if (field === 'search') {
      state.search = e.target.value;
      state.baitRows = BAIT_STEP;
      drawBaitList();
    } else if (field === 'addsearch') {
      state.addSearch = e.target.value;
      drawAddList();
    } else if (field === 'trapsearch') {
      state.trapSearch = e.target.value;
      showTraps(state.show);
    }
  }

  function isTextBox(node) {
    return !!node && node.tagName === 'INPUT';
  }

  // ---------- data ----------

  function catalog(data) {
    cat = { types: {}, baits: {}, prey: {}, baitList: [], typeList: [] };
    catalogSeq++;

    ((data && data.types) || []).forEach(function (t) { cat.types[t.id] = t; cat.typeList.push(t); });
    ((data && data.baits) || []).forEach(function (b) { cat.baits[b.id] = b; cat.baitList.push(b); });
    ((data && data.prey) || []).forEach(function (p) { cat.prey[p.id] = p; });
    // In name order once, so no list of baits has to be sorted again.
    cat.baitList.sort(byName);
    cat.baitList.forEach(function (b) { b.low = b.name.toLowerCase(); });

    if (state.isOpen) render();
  }

  function useData(data) {
    state.data = data || state.data;
    allowedSet = new Set(state.data.allowed || []);
    presetUses = {};

    presets().forEach(function (p) {
      p.steps.forEach(function (s, i) { (presetUses[s.item] = presetUses[s.item] || []).push({ preset: p, step: i + 1, keep: s.keep }); });
    });
  }

  function typeOf(id) { return cat.types[id] || { id: id, name: '#' + id, accepts: [], catches: [] }; }

  function baitOf(id) { return cat.baits[id] || { id: id, name: '#' + id, kind: 'other', draws: [] }; }

  function preyOf(id) { return cat.prey[id] || { id: id, name: '#' + id }; }

  function presets() { return state.data.presets || []; }

  function presetById(id) { return find(presets(), function (p) { return p.id === id; }); }

  function defaultPresetFor(typeId) { return find(presets(), function (p) { return (p.types || []).indexOf(typeId) >= 0; }); }

  function owned(itemId) { return (state.data.owned || {})[itemId] || 0; }

  function isAllowed(itemId) { return allowedSet.has(itemId); }

  function traps() { return state.data.traps || []; }

  function trapById(id) { return find(traps(), function (t) { return t.id === id; }); }

  function find(list, test) {
    for (var i = 0; i < list.length; i++) {
      if (test(list[i])) return list[i];
    }

    return null;
  }

  function byName(a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; }

  function roomTitle(trap) {
    return (trap.room || '?') + ' \u00b7 ' + say('floor', trap.floor);
  }

  function kindName(bait) {
    return say(KIND_WORD[bait.kind] || 'kOther');
  }

  // Up to a few distinct names, then how many more.
  function names(list) {
    var seen = [];

    list.forEach(function (n) {
      if (n && seen.indexOf(n) < 0) seen.push(n);
    });

    return seen.slice(0, MAX_NAMES).join(say('listComma')) + (seen.length > MAX_NAMES ? ' +' + (seen.length - MAX_NAMES) : '');
  }

  // What Check traps does to a trap: line up a walk to collect its catch, put bait in it, or both.
  function isToCollect(trap) { return !!trap.canTake && !trap.queued; }

  function isToBait(trap) { return !!trap.canBait && !!trap.next; }

  // An empty trap needs the player whatever state the game gives it: it catches nothing until it has bait.
  function needsYou(trap) {
    return trap.state !== 'armed' || !!trap.worn || !!trap.canBait || !!trap.canTake;
  }

  function needRank(trap) {
    return trap.canTake ? 0 : trap.canBait ? 1 : trap.worn ? 2 : trap.state === 'halted' ? 3 : 4;
  }

  // ---------- frame ----------

  // Every part writes only what changed, so a refresh never loses the cursor, a scroll position or a half-typed word.
  function render() {
    if (!ui || !state.isOpen) return;

    if (ui.seenWords !== words()) {
      ui.seenWords = words();
      drawWords();
    }

    var name = state.tab === 'settings' ? 'settings' : !state.data.ready ? 'away' : state.tab;

    drawHead();
    drawTabs();
    drawKeys();

    if (name === 'away') {
      write(ui.awaySay, state.data.note);
      swap(ui.body, ui.away);

      return;
    }

    if (!ui.pages[name]) {
      ui.pages[name] = PAGES[name].build();
      drawWords();
    }

    swap(ui.body, ui.pages[name]);
    PAGES[name].draw();
  }

  function drawHead() {
    var isReady = !!state.data.ready;
    var need = isReady ? traps().filter(needsYou).length : 0;

    write(ui.sub, isReady ? sayN('nTraps', traps().length) : '');
    look().show(ui.need, need > 0);
    write(ui.needSay, sayN('sumNeed', need));
  }

  function drawTabs() {
    look().list(ui.tabs, TABS, function (tab) { return tab; }, function (tab) {
      var node = act(el('button'), 'tab', tab);

      node.thSay = node.appendChild(el('span'));
      node.thCount = node.appendChild(el('b', 'bad'));

      return node;
    }, function (node, tab) {
      look().cls(node, 'ex-tab' + (state.tab === tab ? ' on' : ''));
      write(node.thSay, say(TAB_WORD[tab]));
      write(node.thCount, tab === 'traps' && state.badge > 0 ? state.badge : '');
    });
  }

  // The footer names both keys: Check traps on its own, and the one for this window.
  function drawKeys() {
    drawKey(ui.checkKey, ui.checkSay, state.data.checkKey, 'keyCheck');
    drawKey(ui.openKey, ui.openSay, state.key, 'footWindow');
  }

  function drawKey(key, label, name, does) {
    look().show(key, !!name);
    look().show(label, !!name);
    write(key, name);
    write(label, say(does));
  }

  function pickTab(tab) {
    if (TABS.indexOf(tab) < 0) return;

    state.tab = tab;
    render();
  }

  // ---------- Traps tab ----------

  function buildTraps() {
    var left = el('div', 'ex-side th-left');
    var main = el('div', 'ex-main');
    var right = el('div', 'ex-det th-right');

    ui.shows = el('div', 'ex-chips');
    ui.todos = el('div', 'ex-scroll');
    ui.fine = el('div', 'ex-note');
    ui.roll = put(el('div', 'th-kv'), word(el('span'), 'rollHead'), ui.rollSay = el('b'));
    ui.checkAll = act(el('button', 'ex-go'), 'checkall');
    ui.checkNote = el('div', 'ex-soft');
    ui.checkFloor = act(el('button', 'ex-btn'), 'checkfloor');
    ui.takeOnly = act(el('button', 'ex-btn'), 'takeall');
    ui.baitOnly = act(el('button', 'ex-btn'), 'rebaitall');
    ui.refill = el('button', 'ex-sw');

    // The buttons stay pressable with nothing to do: a press then says so.
    put(left, ui.shows, ui.fine, ui.todos,
      put(el('div', 'th-pad'), ui.roll, put(el('div', 'th-refill'), word(el('span'), 'hRefill'), ui.refill), ui.checkAll, ui.checkNote,
        put(el('div', 'th-wrap'), ui.checkFloor, ui.takeOnly, ui.baitOnly)));

    ui.trapNote = el('div', 'ex-note');
    ui.trapList = el('div', 'ex-scroll');
    put(main, searchBox('trapsearch', 'findTrap'), ui.trapNote, ui.trapList);
    ui.trapSearch = main.querySelector('input');
    ui.moreTraps = look().grow(ui.trapList, function () {
      if (!state.isOpen || state.trapRows >= ui.trapCount) return;

      state.trapRows += TRAP_STEP;
      drawTrapList();
    });

    ui.detail = buildDetail(right);

    return put(el('div', 'th-page'), left, main, right);
  }

  function drawTraps() {
    var all = traps();
    var counts = state.data.counts || {};
    var takeCount = counts.take || 0;
    var baitCount = counts.rebait || 0;
    var floorJobs = 0;
    var soonest = 0;
    var needs = 0;
    var buckets = { collect: [], bait: [], nobait: [], worn: [], halted: [] };

    all.forEach(function (t) {
      if (needsYou(t)) needs++;
      if (t.roll && (!soonest || t.roll < soonest)) soonest = t.roll;

      TODOS.forEach(function (todo) {
        if (!shows(t, todo[0])) return;

        buckets[todo[0]].push(t);

        if (t.floor === state.data.floor && (todo[0] === 'collect' || todo[0] === 'bait')) floorJobs++;
      });
    });

    // A line that is done leaves the list, and its filter goes with it.
    if (buckets[state.show] && !buckets[state.show].length) state.show = needs ? 'needs' : 'all';

    drawChoices(ui.shows, 'show', SHOWS.map(function (s) {
      return { args: s[0], label: say(s[1]), count: s[0] === 'needs' ? needs : s[0] === 'armed' ? all.length - needs : all.length, isOn: state.show === s[0] };
    }));
    look().show(ui.fine, !needs && all.length > 0);
    write(ui.fine, say('allFine'));
    look().show(ui.todos, needs > 0);
    look().list(ui.todos, TODOS.filter(function (todo) { return buckets[todo[0]].length; }), function (todo) { return todo[0]; }, makeTodo, function (row, todo) {
      drawTodo(row, todo, buckets[todo[0]]);
    });
    look().show(ui.roll, soonest > 0);
    write(ui.rollSay, soonest ? rollWords(soonest) : '');
    drawRefill(ui.refill);
    write(ui.checkAll, say('checkAll', takeCount + baitCount));
    write(ui.checkNote, say('checkNote', takeCount, baitCount));
    write(ui.checkFloor, say('checkFloor', floorJobs));
    write(ui.takeOnly, say('takeOnly', takeCount));
    write(ui.baitOnly, say('baitOnly', baitCount));
    look().off(ui.checkAll, !(takeCount + baitCount));
    look().off(ui.checkFloor, !floorJobs);
    look().off(ui.takeOnly, !takeCount);
    look().off(ui.baitOnly, !baitCount);
    drawTrapList();
    drawDetail();
  }

  function makeTodo(todo) {
    var row = act(el('div'), 'show', todo[0]);
    var bits = row.thBits = { count: el('b', todo[2]), title: el('b'), sub: el('small'), pics: el('span', 'th-pics') };

    return put(row, bits.count, put(el('div', 'ex-two'), bits.title, bits.sub), bits.pics);
  }

  function drawTodo(row, todo, list) {
    var bits = row.thBits;
    var isCatch = todo[0] === 'collect';
    var items = todo[0] === 'bait' ? list.map(function (t) { return baitOf(t.next); }) : isCatch ? list.filter(function (t) { return t.prey; }).map(function (t) { return preyOf(t.prey); }) : [];
    var sub = todo[0] === 'nobait' ? say('tNoBaitLeftSub')
      : isCatch ? names(items.map(function (p) { return p.name; }))
      : names(list.map(function (t) { return say('clause', typeOf(t.type).name, t.room || '?'); }));

    look().cls(row, 'ex-row act th-todo' + (state.show === todo[0] ? ' on' : ''));
    write(bits.count, list.length);
    write(bits.title, say(todo[1]));
    write(bits.sub, sub);
    drawPics(bits.pics, distinct(items).slice(0, MAX_NAMES), 'p22');
  }

  function distinct(items) {
    var seen = {};

    return items.filter(function (item) { return seen[item.id] ? false : seen[item.id] = true; });
  }

  function shows(trap, show) {
    switch (show) {
      case 'needs':
        return needsYou(trap);
      case 'armed':
        return !needsYou(trap);
      case 'collect':
        return isToCollect(trap);
      case 'bait':
        return isToBait(trap);
      case 'nobait':
        return !!trap.canBait && !trap.next;
      case 'worn':
        return !!trap.worn;
      case 'halted':
        return trap.state === 'halted';
      default:
        return true;
    }
  }

  // A press on a filter that is on already turns it off.
  function toggleShow(show) {
    showTraps(state.show === show ? 'all' : show);
  }

  function showTraps(show) {
    state.show = show;
    state.trapRows = TRAP_STEP;

    if (ui.trapList) ui.trapList.scrollTop = 0;

    render();
  }

  function rollWords(hours) {
    return hours <= 1 ? say('rollSoon') : sayN('rollIn', hours);
  }

  function roomKey(trap) {
    return trap.floor + '|' + trap.room;
  }

  function matchesSearch(trap, query) {
    if (!query) return true;

    var found = [typeOf(trap.type).name, trap.room || ''];

    if (trap.prey) found.push(preyOf(trap.prey).name);
    if (trap.bait) found.push(baitOf(trap.bait).name);

    (trap.odds || []).forEach(function (o) { found.push(preyOf(o.prey).name); });

    return found.some(function (w) { return String(w).toLowerCase().indexOf(query) >= 0; });
  }

  // Rooms keep the order the plugin sends (floor, then room), so they read as the house does. Inside a room the traps
  // that need the player come first.
  function trapGroups() {
    var query = state.trapSearch.trim().toLowerCase();
    var byKey = {};
    var groups = [];

    ui.trapCount = 0;
    traps().forEach(function (trap, i) {
      if (!shows(trap, state.show) || !matchesSearch(trap, query)) return;

      var key = roomKey(trap);
      var group = byKey[key];

      if (!group) groups.push(group = byKey[key] = { key: key, first: trap, traps: [] });

      group.traps.push({ id: trap.id, trap: trap, rank: needRank(trap), i: i });
      ui.trapCount++;
    });
    groups.forEach(function (group) { group.traps.sort(function (a, b) { return a.rank - b.rank || a.i - b.i; }); });

    return groups;
  }

  function drawTrapList() {
    var groups = trapGroups();
    var left = state.trapRows;
    var shown = [];

    groups.forEach(function (group) {
      if (left <= 0) return;

      shown.push({ key: group.key, first: group.first, count: group.traps.length, traps: group.traps.slice(0, left) });
      left -= group.traps.length;
    });

    ui.firstShown = groups.length ? groups[0].traps[0].id : '';
    ui.picked = pickedId();
    ui.cards = {};
    fill(ui.trapSearch, state.trapSearch);
    look().show(ui.trapNote, !ui.trapCount);
    write(ui.trapNote, ui.trapCount ? '' : say(!traps().length ? 'empty' : state.show === 'needs' && !state.trapSearch.trim() ? 'allFine' : 'noMatch'));
    look().show(ui.trapList, ui.trapCount > 0);
    look().list(ui.trapList, shown, function (group) { return group.key; }, makeGroup, drawGroup);

    if (state.trapRows < ui.trapCount) ui.moreTraps.again();
  }

  function makeGroup() {
    var node = el('div', 'th-grp');
    var bits = node.thBits = { room: el('b'), floor: el('em'), here: el('span', 'ex-pill warn'), grid: el('div', 'th-grid') };

    return put(node, put(el('div', 'ex-h'), bits.room, bits.floor, bits.here), bits.grid);
  }

  function drawGroup(node, group) {
    var bits = node.thBits;
    var isHere = group.first.floor === state.data.floor;

    write(bits.room, group.first.room || '?');
    write(bits.floor, say('floor', group.first.floor) + ' \u00b7 ' + sayN('nTraps', group.count));
    look().show(bits.here, isHere);
    write(bits.here, isHere ? say('here') : '');
    look().list(bits.grid, group.traps, idOf, makeCard, function (card, row) { drawCard(card, row.trap); });
  }

  function makeCard() {
    var card = el('div');
    var bits = card.thBits = {
      type: pic('p46'), name: el('b'), item: pic('p18'), says: el('span'), state: el('span'), worn: el('span'), queued: el('span'),
      bar: put(el('div'), el('i')), wear: el('span'), odds: el('div', 'th-odds')
    };

    return put(card,
      put(el('div', 'th-top'), bits.type, put(el('div', 'ex-two'), bits.name, put(el('div', 'th-in'), bits.item, bits.says)), put(el('div', 'th-pills'), bits.state, bits.queued)),
      put(el('div', 'th-low'), bits.bar, bits.wear, bits.odds));
  }

  // A card is drawn from its trap and the names it uses, so one whose trap did not change is left alone.
  function drawCard(card, trap) {
    var key = JSON.stringify(trap) + lookSeq();

    ui.cards[trap.id] = card;
    look().cls(card, 'ex-card act th-trap' + (trap.id === ui.picked ? ' on' : ''));

    if (card.thKey === key) return;

    card.thKey = key;
    act(card, 'pick', trap.id);

    var bits = card.thBits;
    var type = typeOf(trap.type);
    var inside = insideOf(trap);

    drawPic(bits.type, type);
    write(bits.name, type.name);
    look().show(bits.item, !!inside.item);

    if (inside.item) drawPic(bits.item, inside.item);

    write(bits.says, inside.says);
    look().cls(bits.says, inside.tone);
    drawStatePill(bits.state, trap);
    drawPill(bits.queued, trap.queued ? say('queued') : '', 'good');
    drawWearBar(bits.bar, trap);
    write(bits.wear, trap.catches == null ? trap.dur + ' / ' + trap.max : wearWords(trap));
    look().cls(bits.wear, trap.worn ? 'ex-warn' : '');
    look().list(bits.odds, trap.prey ? [] : (trap.odds || []).slice(0, trap.worn ? 1 : TOP_ODDS), function (o) { return o.prey; }, function () {
      var node = el('span', 'th-odd');

      node.thPic = node.appendChild(pic('p18'));
      node.thSay = node.appendChild(el('span'));

      return node;
    }, function (node, o) {
      drawPic(node.thPic, preyOf(o.prey));
      write(node.thSay, o.pct + '%');
    });
  }

  // What is in the trap, or what a re-bait would put there.
  function insideOf(trap) {
    if (trap.prey) return { item: preyOf(trap.prey), says: say('caught', preyOf(trap.prey).name), tone: 'ex-good' };
    if (trap.bait) return { item: baitOf(trap.bait), says: baitOf(trap.bait).name, tone: '' };
    if (trap.state === 'halted' || !trap.canBait) return { item: null, says: '', tone: '' };
    if (!trap.next) return { item: null, says: say('nextNone'), tone: 'ex-bad' };

    return { item: baitOf(trap.next), says: say('nextShort', baitOf(trap.next).name), tone: 'ex-warn' };
  }

  function drawStatePill(node, trap) {
    drawPill(node, say(STATE_WORD[trap.state] || 'stArmed'), STATE_TONE[trap.state] || '');
  }

  function wearWords(trap) {
    return trap.worn ? say('breaks') : sayN('catches', trap.catches);
  }

  function drawWearBar(node, trap) {
    look().cls(node, 'ex-bar' + (trap.worn ? ' bad' : trap.dur * 2 < trap.max ? ' warn' : ''));
    look().bar(node, trap.max > 0 ? trap.dur / trap.max : 0);
  }

  // ----- The picked trap -----

  // The trap the player clicked while it still stands, else the first one in the list.
  function pickedId() {
    return trapById(state.sel) ? state.sel : ui.firstShown || '';
  }

  function buildDetail(right) {
    var d = {
      scroll: el('div', 'ex-scroll'), icon: pic('p60'), name: el('div', 'ex-name'), room: el('div', 'ex-soft'), state: el('span'), queued: el('span'),
      inPic: pic('p22'), inside: el('b'), nextRow: el('div', 'th-kv'), nextPic: pic('p22'), next: el('b'), own: el('span', 'ex-soft'),
      rollRow: el('div', 'th-kv'), roll: el('b'), bar: put(el('div'), el('i')), wear: el('b'), dur: el('span', 'ex-soft'), store: el('div', 'ex-soft'),
      odds: el('div'), oddsHead: heading('oddsNow'), presets: el('div', 'ex-chips'), noSave: el('div', 'ex-soft'),
      orderHead: el('div', 'ex-h'), orderName: el('span'), order: el('div', 'th-order'), last: el('div', 'ex-soft'), toPreset: el('button', 'ex-btn'),
      main: el('button', 'ex-go'), rebait: el('button', 'ex-btn'), dismantle: el('button')
    };

    word(d.noSave, 'noSaveYet');
    word(d.last, 'lastResort');
    word(d.toPreset, 'editPreset');
    put(d.nextRow, word(el('span'), 'nextBait'), d.nextPic, d.next, d.own);
    put(d.rollRow, word(el('span'), 'rollHead'), d.roll);
    put(d.orderHead, d.orderName, el('span', 'ex-gap'), d.toPreset);
    d.body = put(el('div', 'th-body'),
      put(el('div', 'ex-dtop'), put(el('div', 'ex-plate'), d.icon), put(el('div', 'th-who'), d.name, d.room, put(el('div', 'th-wrap'), d.state, d.queued))),
      put(el('div', 'th-kv'), word(el('span'), 'inTrap'), d.inPic, d.inside), d.nextRow, d.rollRow,
      put(el('div', 'th-kv'), word(el('span'), 'wear'), d.bar, d.wear, d.dur), d.store,
      d.oddsHead, d.odds, heading('preset'), d.presets, d.noSave, d.orderHead, d.order, d.last);
    d.foot = put(el('div', 'th-pad'), d.main, put(el('div', 'th-wrap'), d.rebait, d.dismantle));
    d.scroll.appendChild(d.body);
    put(right, d.scroll, d.foot);
    d.right = right;

    return d;
  }

  function drawDetail() {
    var trap = trapById(ui.picked);
    var d = ui.detail;

    look().show(d.right, !!trap);

    if (!trap) return;

    if (d.shownFor !== trap.id) {
      d.shownFor = trap.id;
      d.scroll.scrollTop = 0;
    }

    var type = typeOf(trap.type);
    var inside = trap.prey ? preyOf(trap.prey) : trap.bait ? baitOf(trap.bait) : null;
    var next = trap.canBait && trap.next ? baitOf(trap.next) : null;
    var isSure = state.armed === 'dismantle|' + trap.id;

    drawPic(d.icon, type);
    write(d.name, type.name);
    write(d.room, roomTitle(trap));
    drawStatePill(d.state, trap);
    drawPill(d.queued, trap.queued ? say('queued') : '', 'good');
    look().show(d.inPic, !!inside);

    if (inside) drawPic(d.inPic, inside);

    write(d.inside, inside ? inside.name : say('none'));
    look().cls(d.inside, trap.prey ? 'ex-good' : '');
    look().show(d.nextRow, !!trap.canBait);
    look().show(d.nextPic, !!next);

    if (next) drawPic(d.nextPic, next);

    write(d.next, next ? next.name : say('nextNone'));
    look().cls(d.next, next ? '' : 'ex-bad');
    write(d.own, next ? say('own', owned(trap.next)) : '');
    look().show(d.rollRow, !!trap.roll);
    write(d.roll, trap.roll ? rollWords(trap.roll) : '');
    drawWearBar(d.bar, trap);
    write(d.wear, trap.catches == null ? '' : wearWords(trap));
    look().cls(d.wear, trap.worn ? 'ex-warn' : '');
    write(d.dur, trap.dur + ' / ' + trap.max);
    look().show(d.store, !!trap.store);
    write(d.store, trap.store ? say('store', trap.store) : '');
    drawOdds(d, trap);
    drawTrapPreset(d, trap);

    write(d.main, say(trap.canTake ? 'take' : 'rebait'));
    look().off(d.main, trap.canTake ? !!trap.queued : !trap.canBait);
    act(d.main, trap.canTake ? 'take' : 'rebait', trap.id);
    offer(write(d.rebait, say('rebait')), !!trap.canTake, 'rebait', trap.id, !!trap.canBait);
    write(d.dismantle, say(isSure ? 'confirm' : 'dismantle'));
    look().cls(d.dismantle, 'ex-btn danger' + (isSure ? ' on' : ''));
    act(d.dismantle, 'dismantle', trap.id);
  }

  // The chance of a catch, split by prey. What is left of it is shown as nothing.
  function drawOdds(d, trap) {
    var listed = 0;
    var lines = (trap.odds || []).map(function (o) {
      var prey = preyOf(o.prey);

      listed += o.pct;

      return { id: o.prey, item: prey, name: prey.name + (prey.rare ? ' \u2605' : ''), pct: o.pct };
    });

    if (trap.chance - listed > 0) lines.push({ id: 'other', name: say('otherPrey'), pct: trap.chance - listed });

    lines.push({ id: 'nil', name: say('nothing'), pct: Math.max(0, 100 - trap.chance) });
    write(d.oddsHead.thCount, trap.chance + '%');
    look().list(d.odds, lines, idOf, function (line) {
      var node = el('div', 'th-chance' + (line.id === 'nil' ? ' nil' : ''));

      node.thBits = { pic: pic('p22'), name: el('span'), bar: put(el('div', 'ex-bar'), el('i')), pct: el('b') };

      return put(node, node.thBits.pic, node.thBits.name, node.thBits.bar, node.thBits.pct);
    }, function (node, line) {
      drawPic(node.thBits.pic, line.item);
      write(node.thBits.name, line.name);
      look().bar(node.thBits.bar, line.pct / 100);
      write(node.thBits.pct, line.pct + '%');
    });
  }

  // The trap's preset: its type's default or one of its own, and the bait it goes through.
  function drawTrapPreset(d, trap) {
    var fallback = defaultPresetFor(trap.type);
    var preset = presetById(trap.preset);
    var accepts = typeOf(trap.type).accepts || [];
    var lit = trap.bait || trap.next || 0;

    drawChoices(d.presets, 'assign', [{ args: '|' + trap.id, label: say('typeDefault', fallback ? fallback.name : say('none')), isOn: !trap.own }].concat(presets().map(function (p) {
      return { args: p.id + '|' + trap.id, label: p.name, isOn: trap.own && p.id === trap.preset };
    })), !!state.data.saved);
    look().show(d.noSave, !state.data.saved);
    look().show(d.orderHead, !!preset);
    look().show(d.last, !!preset && preset.lastResort);
    write(d.orderName, preset ? preset.name : '');
    offer(d.toPreset, !!preset, 'presetgo', preset ? preset.id : null);
    look().list(d.order, preset ? preset.steps : [], function (step) { return step.item; }, function () {
      var row = el('div');

      row.thBits = { n: el('span', 'th-num'), pic: pic('p22'), name: el('span'), why: el('small') };

      return put(row, row.thBits.n, row.thBits.pic, row.thBits.name, row.thBits.why);
    }, function (row, step, i) {
      var bits = row.thBits;
      var isTaken = accepts.indexOf(step.item) >= 0;
      var isUsable = isAllowed(step.item) && isTaken && owned(step.item) > step.keep;

      look().cls(row, 'ex-row' + (step.item === lit ? ' next' : isUsable ? '' : ' out'));
      write(bits.n, i + 1);
      drawPic(bits.pic, baitOf(step.item));
      write(bits.name, baitOf(step.item).name);
      write(bits.why, !isAllowed(step.item) ? say('notAllowed') : !isTaken ? say('notTaken') : say('own', owned(step.item)) + (step.keep ? ' \u00b7 ' + say('keepN', step.keep) : ''));
      look().cls(bits.why, isAllowed(step.item) ? '' : 'ex-bad');
    });
  }

  // Picking touches the two cards involved and the detail; the list is left alone.
  function pickTrap(id) {
    state.sel = id;
    state.armed = '';

    if (state.tab !== 'traps' || !ui.detail) {
      render();

      return;
    }

    [ui.picked, id].forEach(function (cardId) {
      if (ui.cards[cardId]) look().cls(ui.cards[cardId], 'ex-card act th-trap' + (cardId === id ? ' on' : ''));
    });
    ui.picked = id;
    drawDetail();
  }

  // From another tab: picks the trap and brings its card into view, clearing a filter that hides it.
  function gotoTrap(id) {
    var trap = trapById(id);

    if (!trap) return;

    state.sel = id;
    state.tab = 'traps';

    if (!shows(trap, state.show) || !matchesSearch(trap, state.trapSearch.trim().toLowerCase())) {
      state.show = 'all';
      state.trapSearch = '';
    }

    render();

    while (!ui.cards[id] && state.trapRows < ui.trapCount) {
      state.trapRows += TRAP_STEP * 4;
      drawTrapList();
    }

    if (ui.cards[id] && ui.cards[id].scrollIntoView) ui.cards[id].scrollIntoView({ block: 'nearest' });
  }

  // ---------- Bait tab ----------

  function buildBait() {
    var left = el('div', 'ex-side th-presets');
    var main = el('div', 'ex-main');
    var list = el('div', 'ex-scroll');

    ui.presetCards = el('div');
    ui.newPreset = act(el('button', 'ex-btn'), 'newpreset');
    ui.typeRows = el('div');
    put(list, heading('tabPresets'), ui.presetCards, ui.newPreset, heading('typeUses'), ui.typeRows);
    left.appendChild(list);

    ui.editor = buildEditor(main);
    ui.allow = buildAllowed();
    ui.bait = buildBaitDetail();
    ui.baitSide = el('div', 'ex-det th-right');

    return put(el('div', 'th-page'), left, main, ui.baitSide);
  }

  function drawBait() {
    var used = {};

    syncDraft();
    traps().forEach(function (t) { used[t.preset] = (used[t.preset] || 0) + 1; });
    write(ui.newPreset, '+ ' + say('newPreset'));
    look().list(ui.presetCards, presets(), idOf, function () {
      var card = el('div');

      card.thBits = { name: el('b'), note: el('div', 'ex-soft'), count: el('div', 'ex-soft'), pics: el('div', 'th-pics') };

      return put(card, card.thBits.name, card.thBits.note, card.thBits.count, card.thBits.pics);
    }, function (card, p) {
      var bits = card.thBits;
      var types = p.types || [];

      look().cls(card, 'ex-card act' + (p.id === state.presetId ? ' on' : ''));
      act(card, 'preset', p.id);
      write(bits.name, p.name);
      look().show(bits.note, types.length > 0);
      write(bits.note, types.length ? say('defaultForList', types.map(function (t) { return typeOf(t).name; }).join(say('listComma'))) : '');
      write(bits.count, sayN('nTraps', used[p.id] || 0));
      drawPics(bits.pics, p.steps.slice(0, 6).map(function (s) { return baitOf(s.item); }), 'p22');
    });
    // Each trap type and the preset it falls back to; a press opens that preset.
    look().list(ui.typeRows, cat.typeList, idOf, function () {
      var row = el('div');

      row.thBits = { pic: pic('p22'), name: el('span'), preset: el('small') };

      return put(row, row.thBits.pic, row.thBits.name, row.thBits.preset);
    }, function (row, type) {
      var preset = defaultPresetFor(type.id);

      look().cls(row, 'ex-row' + (preset ? ' act' : ''));
      act(row, preset ? 'preset' : null, preset ? preset.id : null);
      drawPic(row.thBits.pic, type);
      write(row.thBits.name, type.name);
      write(row.thBits.preset, preset ? preset.name : say('none'));
    });
    drawEditor();
    drawBaitSide();
  }
  // The editor works on a copy, so a refresh from the game never throws away what the player is typing.
  function syncDraft() {
    if (state.pendingNewFrom) {
      var fresh = presets().filter(function (p) { return state.pendingNewFrom.indexOf(p.id) < 0; })[0];

      if (fresh) {
        state.pendingNewFrom = null;
        state.presetId = fresh.id;
        state.draft = null;
      }
    }

    if (state.draft && state.draftOf === state.presetId && (state.presetId === '' || presetById(state.presetId))) return;

    var source = presetById(state.presetId) || (state.presetId === '' && state.draft ? null : presets()[0]);

    if (!source) return;

    state.presetId = source.id;
    state.draft = copyPreset(source);
    state.draftOf = source.id;
  }

  function copyPreset(p) {
    return {
      id: p.id, name: p.name, steps: p.steps.map(function (s) { return { item: s.item, keep: s.keep }; }),
      lastResort: p.lastResort, source: p.source, spoilFirst: p.spoilFirst, auto: p.auto, types: (p.types || []).slice()
    };
  }

  function isDirty() {
    var saved = presetById(state.draftOf);

    return !saved || JSON.stringify(copyPreset(saved)) !== JSON.stringify(state.draft);
  }

  function buildEditor(main) {
    var e = {
      scroll: el('div', 'ex-scroll'), name: textBox('name', 'name'), save: act(el('button', 'ex-btn on'), 'savepreset'), remove: el('button'), dirty: el('span', 'ex-pill warn'),
      noSteps: el('div', 'ex-note'), steps: el('div', 'th-stack'), last: el('div', 'ex-soft'), add: textBox('addsearch', 'search'), addList: el('div', 'th-stack th-thin'), addNote: el('div', 'ex-soft'),
      lastSwitch: act(el('button'), 'lastresort'), source: el('div', 'ex-chips'), spoil: act(el('button'), 'spoil'), auto: el('div', 'ex-chips'), types: el('div', 'ex-chips th-wrap'),
      uses: heading('usedBy'), noUses: el('div', 'ex-note'), useList: el('div', 'th-stack th-thin')
    };

    look().cls(e.name, 'ex-in');
    word(e.save, 'save');
    word(e.dirty, 'unsaved');
    word(e.noSteps, 'noSteps');
    word(e.last, 'lastResort');
    word(e.noUses, 'usedNone');
    e.body = put(el('div', 'th-edit'),
      heading('steps'), word(el('div', 'ex-soft'), 'stepsNote'), e.noSteps, e.steps, e.last,
      heading('addBait'), put(el('div', 'ex-find'), e.add), e.addList, e.addNote,
      heading('rules'), settingRow('lastResort', null, e.lastSwitch), settingRow('source', null, e.source), settingRow('spoilFirst', null, e.spoil),
      settingRow('auto', 'autoNote', e.auto), settingRow('defaultFor', null, e.types, true),
      e.uses, e.noUses, e.useList);
    e.scroll.appendChild(e.body);
    e.head = put(el('div', 'th-named'), e.name, e.dirty, e.save, e.remove);
    put(main, e.head, e.scroll);
    e.more = look().grow(e.scroll, function () {
      if (!state.isOpen || !state.draft || state.useRows >= e.useCount) return;

      state.useRows += TRAP_STEP;
      drawUses();
    });

    return e;
  }

  // One line of the rules and of the Settings tab. Chips that can wrap get the room the label leaves.
  function settingRow(key, note, control, isWide) {
    return put(el('div', 'th-setrow' + (isWide ? ' th-chiprow' : '')),
      put(el('div', 'th-lbl'), word(el('b'), key), note ? word(el('small'), note) : null), control);
  }

  function drawEditor() {
    var e = ui.editor;
    var d = state.draft;

    look().show(e.head, !!d);
    look().show(e.body, !!d);

    if (!d) return;

    if (e.shownFor !== d) {
      e.shownFor = d;
      e.scroll.scrollTop = 0;
      state.useRows = TRAP_STEP;
      e.name.value = d.name;
    }

    var isSure = state.armed === 'deletepreset|' + d.id;
    var lit = d.steps.filter(function (s) { return isAllowed(s.item) && owned(s.item) > s.keep; })[0];

    fill(e.name, d.name);
    drawDirty();
    look().cls(e.remove, 'ex-btn danger' + (isSure ? ' on' : ''));
    offer(write(e.remove, say(isSure ? 'confirm' : 'delete')), !!d.id, 'deletepreset', d.id);
    look().show(e.noSteps, !d.steps.length);
    look().list(e.steps, d.steps, function (s) { return s.item; }, makeStep, function (row, step, i) { drawStep(row, step, i, d.steps.length, step === lit); });
    look().show(e.last, d.lastResort);
    drawAddList();
    drawSwitch(e.lastSwitch, d.lastResort);
    drawSwitch(e.spoil, d.spoilFirst);
    drawChoices(e.source, 'source', [['bag', 'srcBag'], ['home', 'srcHome']].map(function (s) { return { args: s[0], label: say(s[1]), isOn: d.source === s[0] }; }));
    drawChoices(e.auto, 'autoset', AUTOS.map(function (a) { return { args: a[0], label: say(a[1]), isOn: d.auto === a[0] }; }));
    drawChoices(e.types, 'deftype', cat.typeList.map(function (t) { return { args: String(t.id), label: t.name, item: t, isOn: d.types.indexOf(t.id) >= 0 }; }));
    drawUses();
  }

  function drawDirty() {
    look().show(ui.editor.dirty, isDirty());
  }

  function makeStep() {
    var row = el('div');
    var b = row.thBits = {
      n: el('span', 'th-num'), pic: pic('p32'), name: el('b'), info: el('small'), blocked: el('span'), draws: el('span', 'th-pics'), allow: el('button', 'ex-btn'),
      label: el('span', 'ex-soft'), less: el('button', 'ex-btn th-move', '-'), keep: el('b'), more: el('button', 'ex-btn th-move', '+'), up: el('button', 'ex-btn th-move', '\u2191'), down: el('button', 'ex-btn th-move', '\u2193'),
      del: el('button', 'ex-btn danger th-move', '\u00d7')
    };

    return put(row, b.n, b.pic, put(el('div', 'ex-two'), b.name, b.info), b.blocked, b.draws, b.allow, b.label,
      put(el('span', 'ex-step'), b.less, b.keep, b.more), b.up, b.down, b.del);
  }

  function drawStep(row, step, i, count, isLit) {
    var b = row.thBits;
    var bait = baitOf(step.item);
    var isOn = isAllowed(step.item);
    var have = owned(step.item);

    look().cls(row, 'ex-row th-step' + (!isOn ? ' no' : isLit ? ' next' : ''));
    write(b.n, i + 1);
    drawPic(b.pic, bait);
    write(b.name, bait.name);
    write(b.info, say('own', have) + ' \u00b7 ' + kindName(bait));
    look().cls(b.info, have > step.keep ? '' : 'ex-bad');
    drawPill(b.blocked, isOn ? '' : say('blocked'), 'bad');
    drawPics(b.draws, (bait.draws || []).slice(0, 6).map(preyOf), 'p18');
    offer(write(b.allow, say('allow')), !isOn, 'allow', '1|' + step.item);
    write(b.label, say('keep'));
    write(b.keep, step.keep);
    press(b.less, 'keepless', i, step.keep > 0);
    press(b.more, 'keepmore', i, step.keep < MAX_KEEP);
    press(b.up, 'stepup', i, i > 0);
    press(b.down, 'stepdown', i, i < count - 1);
    press(b.del, 'stepdel', i, true);
  }

  function press(node, action, args, isEnabled) {
    look().off(node, !isEnabled);
    act(node, action, String(args));
  }

  // Bait to add. Without a search it lists what the player owns; owned bait comes first, then allowed bait.
  function drawAddList() {
    if (!state.draft || !ui.editor) return;

    var used = {};
    var query = state.addSearch.trim().toLowerCase();
    var ranked = [[], [], [], []];

    state.draft.steps.forEach(function (s) { used[s.item] = true; });
    cat.baitList.forEach(function (b) {
      var have = owned(b.id) > 0;

      if (used[b.id] || !(query ? b.low.indexOf(query) >= 0 : have)) return;

      ranked[(have ? 0 : 2) + (isAllowed(b.id) ? 0 : 1)].push(b);
    });

    var found = ranked[0].concat(ranked[1], ranked[2], ranked[3]);
    var more = found.length - MAX_ADD;

    fill(ui.editor.add, state.addSearch);
    look().list(ui.editor.addList, found.slice(0, MAX_ADD), idOf, function () {
      var row = el('div', 'ex-row act');

      row.thBits = { pic: pic('p22'), name: el('span', 'ex-gap'), own: el('span', 'ex-soft'), state: el('span') };

      return put(row, row.thBits.pic, row.thBits.name, row.thBits.own, row.thBits.state);
    }, function (row, b) {
      act(row, 'stepadd', String(b.id));
      drawPic(row.thBits.pic, b);
      write(row.thBits.name, b.name);
      write(row.thBits.own, say('own', owned(b.id)));
      drawPill(row.thBits.state, say(isAllowed(b.id) ? 'allowed' : 'blocked'), isAllowed(b.id) ? 'good' : 'bad');
    });
    look().show(ui.editor.addNote, !found.length || more > 0);
    write(ui.editor.addNote, !found.length ? say('none') : more > 0 ? say('more', more) : '');
  }

  // The traps the preset in the editor is on now, whether by their type's default or picked for them.
  function drawUses() {
    var e = ui.editor;
    var using = traps().filter(function (t) { return t.preset === state.draft.id; });

    e.useCount = using.length;
    write(e.uses.thCount, using.length);
    look().show(e.noUses, !using.length);
    look().list(e.useList, using.slice(0, state.useRows), idOf, function () {
      var row = el('div', 'ex-row act');

      row.thBits = { pic: pic('p22'), name: el('span'), room: el('span', 'ex-soft ex-gap'), how: el('span') };

      return put(row, row.thBits.pic, row.thBits.name, row.thBits.room, row.thBits.how);
    }, function (row, trap) {
      act(row, 'goto', trap.id);
      drawPic(row.thBits.pic, typeOf(trap.type));
      write(row.thBits.name, typeOf(trap.type).name);
      write(row.thBits.room, roomTitle(trap));
      drawPill(row.thBits.how, say(trap.own ? 'ownPick' : 'useDefault'), trap.own ? 'warn' : '');
    });

    if (state.useRows < using.length) e.more.again();
  }

  function editDraft(change) {
    if (!state.draft) return;

    change(state.draft);
    render();
  }

  function moveStep(i, by) {
    editDraft(function (d) {
      var j = i + by;

      if (j < 0 || j >= d.steps.length) return;

      var step = d.steps[i];
      d.steps[i] = d.steps[j];
      d.steps[j] = step;
    });
  }

  function removeStep(i) {
    editDraft(function (d) { d.steps.splice(+i, 1); });
  }

  function changeKeep(i, by) {
    editDraft(function (d) {
      if (d.steps[i]) d.steps[i].keep = Math.max(0, Math.min(MAX_KEEP, d.steps[i].keep + by));
    });
  }

  // Adding a blocked bait also allows it: the player picked it by name, so it is wanted as bait.
  function addStep(itemId) {
    var id = +itemId;

    editDraft(function (d) {
      if (d.steps.every(function (s) { return s.item !== id; })) d.steps.push({ item: id, keep: 0 });
    });

    if (!isAllowed(id)) sendAction('allow|1|' + id);
  }

  function toggleDefaultType(typeId) {
    var id = +typeId;

    editDraft(function (d) {
      var at = d.types.indexOf(id);

      if (at >= 0) d.types.splice(at, 1);
      else d.types.push(id);
    });
  }

  function pickPreset(id) {
    state.presetId = id;
    state.draft = null;
    render();
  }

  function newPreset() {
    state.presetId = '';
    state.draftOf = '';
    state.draft = { id: '', name: say('newPreset'), steps: [], lastResort: true, source: 'home', spoilFirst: true, auto: 'off', types: [] };
    render();
  }

  function savePreset() {
    if (!state.draft) return;

    // A new preset gets its id from the plugin; the next view shows which one is new, and the editor moves onto it.
    if (!state.draft.id) state.pendingNewFrom = presets().map(function (p) { return p.id; });

    sendAction('savepreset|' + JSON.stringify(state.draft));
  }

  // ---------- Allowed bait ----------

  // ---------- Allowed bait ----------

  function baitShows(b, show) {
    switch (show) {
      case 'owned':
        return owned(b.id) > 0;
      case 'allowed':
        return isAllowed(b.id);
      case 'blocked':
        return !isAllowed(b.id);
      case 'inpreset':
        return !!presetUses[b.id];
      default:
        return true;
    }
  }

  function buildAllowed() {
    var a = {
      head: heading('tabAllowed'), filters: el('div', 'th-wrap'), search: textBox('search', 'search'), kinds: el('div', 'th-wrap'), list: el('div', 'ex-scroll'), note: el('div', 'ex-note'),
      presets: el('button', 'ex-btn'), universal: el('button', 'ex-btn'), allow: act(el('button', 'ex-btn'), 'allowshown', '1'), block: act(el('button', 'ex-btn danger'), 'allowshown', '0')
    };

    word(a.note, 'noBaitMatch');
    word(a.allow, 'allowShown');
    word(a.block, 'blockShown');
    a.root = put(el('div', 'th-allow'), a.head, a.filters, put(el('div', 'ex-find'), a.search), a.kinds, a.note, a.list,
      put(el('div', 'th-pad'), put(el('div', 'th-wrap'), a.presets, a.universal, a.allow, a.block), word(el('div', 'ex-soft'), 'allowedNote')));
    a.more = look().grow(a.list, function () {
      if (!state.isOpen || state.baitRows >= a.count) return;

      state.baitRows += BAIT_STEP;
      drawBaitList();
    });

    return a;
  }

  // The right side of the Bait tab: the allowed list with its filters and quick picks, or one bait picked from it.
  function drawBaitSide() {
    var bait = state.baitSel ? cat.baits[state.baitSel] : null;

    swap(ui.baitSide, bait ? ui.bait.root : ui.allow.root);

    if (bait) drawBaitDetail(bait);
    else drawAllowed();
  }

  function drawAllowed() {
    var a = ui.allow;
    var counts = { owned: 0, allowed: 0, blocked: 0, inpreset: 0, all: cat.baitList.length };
    var inPresets = [];
    var universal = [];

    // One pass for every number on this side: the game has thousands of baits.
    cat.baitList.forEach(function (b) {
      var have = owned(b.id) > 0;
      var isOn = isAllowed(b.id);

      counts[isOn ? 'allowed' : 'blocked']++;

      if (have) counts.owned++;
      if (presetUses[b.id]) counts.inpreset++;
      if (isOn) return;
      if (presetUses[b.id]) inPresets.push(b.id);
      if (have && b.kind === 'universal') universal.push(b.id);
    });

    write(a.head.thCount, (state.data.allowed || []).length);
    drawChoices(a.filters, 'filter', BAIT_SHOWS.map(function (s) { return { args: s[0], label: say(s[1]), count: counts[s[0]], isOn: state.baitShow === s[0] }; }));
    drawChoices(a.kinds, 'kind', KINDS.map(function (k) { return { args: k, label: say(KIND_WORD[k]), isOn: state.kind === k }; }));
    drawQuickAllow(a.presets, 'allowPresets', inPresets);
    drawQuickAllow(a.universal, 'allowUniversal', universal);
    drawBaitList();
  }

  function drawQuickAllow(node, key, ids) {
    write(node, say(key) + ' (' + ids.length + ')');
    look().off(node, !ids.length);
    act(node, 'allow', '1|' + ids.join(','));
  }

  // In name order, with owned bait first.
  function shownBaits() {
    var query = state.search.trim().toLowerCase();
    var have = [];
    var rest = [];

    cat.baitList.forEach(function (b) {
      if (state.kind && b.kind !== state.kind) return;
      if (query && b.low.indexOf(query) < 0) return;
      if (baitShows(b, state.baitShow)) (owned(b.id) > 0 ? have : rest).push(b);
    });

    return have.concat(rest);
  }

  function drawBaitList() {
    var a = ui.allow;
    var shown = shownBaits();

    a.count = shown.length;
    fill(a.search, state.search);
    look().show(a.note, !shown.length);
    look().show(a.list, shown.length > 0);
    look().off(a.allow, !shown.length);
    look().off(a.block, !shown.length);
    look().list(a.list, shown.slice(0, state.baitRows), idOf, function () {
      var row = el('div');

      row.thBits = { pic: pic('p32'), name: el('b'), info: el('small'), state: el('button', 'ex-btn') };

      return put(row, row.thBits.pic, put(el('div', 'ex-two'), row.thBits.name, row.thBits.info), row.thBits.state);
    }, function (row, b) {
      var isOn = isAllowed(b.id);
      var have = owned(b.id);

      look().cls(row, 'ex-row act th-bait' + (isOn ? '' : ' off'));
      act(row, 'bait', String(b.id));
      drawPic(row.thBits.pic, b);
      write(row.thBits.name, b.name);
      write(row.thBits.info, kindName(b) + (have ? ' \u00b7 ' + say('own', have) : ''));
      write(row.thBits.state, say(isOn ? 'allowed' : 'blocked'));
      act(row.thBits.state, 'allow', (isOn ? '0|' : '1|') + b.id);
    });

    if (state.baitRows < shown.length) a.more.again();
  }

  function showBaits(change) {
    change();
    state.baitRows = BAIT_STEP;

    if (ui.allow) ui.allow.list.scrollTop = 0;

    render();
  }

  // Acts on every bait that matches the filters, also those further down than the list has drawn.
  function allowShown(flag) {
    var ids = shownBaits().map(idOf);

    if (ids.length) sendAction('allow|' + flag + '|' + ids.join(','));
  }

  function pickBait(id) {
    state.baitSel = state.baitSel === +id ? 0 : +id;
    render();
  }

  // One bait: whether traps may use it, the presets that list it, what it attracts and which traps take it.
  function buildBaitDetail() {
    var d = {
      icon: pic('p60'), name: el('div', 'ex-name'), info: el('div', 'ex-soft'), state: el('span'), back: act(el('button', 'ex-btn'), 'baitback'),
      uses: el('div', 'th-stack th-thin'), noUses: el('div', 'ex-soft'), skipped: el('div', 'ex-bad'), draws: el('div', 'th-stack th-thin'), noDraws: el('div', 'ex-soft'),
      takers: el('div', 'th-stack th-thin'), noTakers: el('div', 'ex-soft'), main: el('button')
    };

    word(d.noUses, 'notInPresets');
    word(d.skipped, 'skipped');
    word(d.noDraws, 'none');
    word(d.noTakers, 'none');
    d.scroll = put(el('div', 'ex-scroll'), put(el('div', 'th-body'),
      put(el('div'), d.back),
      put(el('div', 'ex-dtop'), put(el('div', 'ex-plate'), d.icon), put(el('div', 'th-who'), d.name, d.info, d.state)),
      heading('inPresets'), d.noUses, d.uses, d.skipped, heading('drawsIn'), d.noDraws, d.draws, heading('takenByHead'), d.noTakers, d.takers));
    d.root = put(el('div', 'th-page th-col'), d.scroll, put(el('div', 'th-pad'), d.main));

    return d;
  }

  function drawBaitDetail(b) {
    var d = ui.bait;
    var isOn = isAllowed(b.id);
    var uses = presetUses[b.id] || [];
    var takers = cat.typeList.filter(function (t) { return (t.accepts || []).indexOf(b.id) >= 0; });

    if (d.shownFor !== b.id) {
      d.shownFor = b.id;
      d.scroll.scrollTop = 0;
    }

    write(d.back, '\u2039 ' + say('back'));
    drawPic(d.icon, b);
    write(d.name, b.name);
    write(d.info, kindName(b) + ' \u00b7 ' + say('own', owned(b.id)));
    drawPill(d.state, say(isOn ? 'allowed' : 'blocked'), isOn ? 'good' : 'bad');
    look().show(d.noUses, !uses.length);
    look().list(d.uses, uses, function (u) { return u.preset.id; }, function () {
      var row = el('div', 'ex-row act');

      row.thBits = { name: el('span', 'ex-gap'), keep: el('span', 'ex-soft') };

      return put(row, row.thBits.name, row.thBits.keep);
    }, function (row, u) {
      act(row, 'preset', u.preset.id);
      write(row.thBits.name, say('presetStep', u.preset.name, u.step));
      write(row.thBits.keep, u.keep ? say('keepN', u.keep) : '');
    });
    look().show(d.skipped, uses.length > 0 && !isOn);
    drawNamed(d.draws, d.noDraws, (b.draws || []).map(preyOf));
    drawNamed(d.takers, d.noTakers, takers);
    write(d.main, say(isOn ? 'block' : 'allow'));
    look().cls(d.main, 'ex-go' + (isOn ? ' alt' : ''));
    act(d.main, 'allow', (isOn ? '0|' : '1|') + b.id);
  }

  function drawNamed(parent, none, items) {
    look().show(none, !items.length);
    look().list(parent, items, idOf, function () {
      var row = el('div', 'ex-row');

      row.thBits = { pic: pic('p22'), name: el('span') };

      return put(row, row.thBits.pic, row.thBits.name);
    }, function (row, item) {
      drawPic(row.thBits.pic, item);
      write(row.thBits.name, item.name + (item.rare ? ' \u2605' : ''));
    });
  }

  // ---------- Settings tab ----------

  function buildSettings() {
    var set = el('div', 'th-set');

    ui.setCheck = el('span', 'th-key');
    ui.setWindow = el('span', 'th-key');
    ui.setWindowNote = el('small');
    ui.quiet = word(el('div', 'ex-warn'), 'quietTraps');
    ui.sounds = SOUNDS.map(function () { return el('div', 'ex-chips'); });
    ui.setRefill = el('button', 'ex-sw');
    put(set, heading('keys'), settingRow('keyCheck', 'keyCheckNote', ui.setCheck),
      put(el('div', 'th-setrow'), put(el('div', 'th-lbl'), word(el('b'), 'keyWindow'), ui.setWindowNote), ui.setWindow),
      heading('keyCheck'), settingRow('hRefill', null, ui.setRefill),
      heading('sounds'), word(el('div', 'ex-soft'), 'soundsNote'), ui.quiet);
    SOUNDS.forEach(function (sound, i) { set.appendChild(settingRow(sound[1], null, ui.sounds[i])); });
    put(set, heading('kOther'), word(el('div', 'ex-soft'), 'presetFile'));

    return put(el('div', 'ex-main'), put(el('div', 'ex-scroll'), set));
  }

  function drawSettings() {
    var data = state.data;
    var sounds = data.sounds || {};
    var isElsewhere = !!data.soundsElsewhere;

    write(ui.setCheck, data.checkKey || say('keyOff'));
    write(ui.setWindow, state.key || say('keyOff'));
    write(ui.setWindowNote, say(state.key ? 'keyWindowNote' : 'keyNone'));
    drawRefill(ui.setRefill);
    look().show(ui.quiet, isElsewhere);
    SOUNDS.forEach(function (sound, i) {
      drawChoices(ui.sounds[i], 'sound', MODES.map(function (m) {
        return { args: sound[0] + '|' + m[0], label: say(m[1]), isOn: sounds[sound[0]] === m[0] };
      }), !isElsewhere);
    });
  }

  // The same switch as the box in the HUD's trap panel.
  function drawRefill(node) {
    drawSwitch(node, state.data.rebaitOnCheck);
    act(node, 'checkrebait', state.data.rebaitOnCheck ? '0' : '1');
  }

  var PAGES = {
    traps: { build: buildTraps, draw: drawTraps },
    bait: { build: buildBait, draw: drawBait },
    settings: { build: buildSettings, draw: drawSettings }
  };

  // ---------- driven by the plugin ----------

  function open(data) {
    build();
    useData(data);
    state.isOpen = true;
    state.typing = null;
    write(ui.status, '');
    ui.root.style.display = 'flex';
    render();
  }

  function setData(data) {
    useData(data);
    render();
  }

  function close() {
    state.isOpen = false;
    state.armed = '';

    if (state.typing) send('focus|0');

    state.typing = null;

    if (ui) ui.root.style.display = 'none';
  }

  function status(content) {
    build();
    clearBusy();

    // With the window closed the plugin shows the line as an Exiled's Toolkit toast instead.
    if (state.isOpen) write(ui.status, content);
  }

  // Whether a game with a home is loaded, and the key that opens the window ('' when none): the HUD button is only
  // shown in such a game, and both it and the window name the key.
  function live(isLive, key) {
    state.isLive = !!isLive;
    state.key = key || '';

    if (ui && state.isOpen) drawKeys();

    refreshHud();
  }

  // The number on the HUD button and the Traps tab: traps with a catch to take or waiting for bait.
  function badge(count) {
    state.badge = Math.max(0, count | 0);

    if (ui && state.isOpen) drawTabs();

    refreshHud();
  }

  // ---------- HUD button ----------

  // The Toolkit's page API (window.ExiledToolkit). The game can run its script after this one, so this stays null
  // until it has; the HUD button, the trap panel additions and the messages to the plugin start then.
  var etk = null;
  // The Trap Hub button in the HUD's tool column, drawn like the game's bag button. The Toolkit keeps it first in the
  // column and writes changes into it in place.
  var hudButton = null;
  // What the button was last told, so it is told again only when something changed.
  var shownHud = { isLive: null, key: null, badge: null, words: null };
  // The Toolkit's check of the HUD page, which hands that page to patchHud.
  var hudWatch = null;

  // Runs once the Toolkit's page API is there: at once when its script ran first, else when it runs.
  function startWithToolkit(api) {
    etk = api;

    // A window drawn before the Toolkit arrived gets its style and its size now.
    if (ui) dressWindow();

    hudButton = etk.addHudButton({
      id: HUD_CLASS, order: DOCK_ORDER, icon: CAGE_PATH, title: 'Trap Hub', badgeClass: 'th-hud-badge', shown: false,
      onClick: function () { send('toggle'); },
      onPlace: noteHudPlaced
    });
    showHudState();
    hudWatch = etk.watchPages(HUD_PAGE, patchHud, { everyCheck: true });
    send('ready');
  }

  // What the plugin sent changed what the HUD shows: the button hears it at once, and the trap panel is patched now
  // rather than at the next check.
  function refreshHud() {
    showHudState();

    if (hudWatch) hudWatch.refresh();
  }

  // The HUD page, handed over at every check, since Vue redraws the trap panel when it likes.
  function patchHud(doc) {
    showHudState();

    // Out of a game with everything already taken back out, there is nothing to put in or take out.
    if (!state.isLive && !doc.__thHasAdds) return;

    patchTrapPanel(doc);
  }

  // Shown only in a game, with the count, the key and the tip's words; each is written only when it changed.
  function showHudState() {
    if (!hudButton) return;

    var words = window.__sltraphubWords;

    if (shownHud.isLive === state.isLive && shownHud.key === state.key && shownHud.badge === state.badge && shownHud.words === words) return;

    shownHud = { isLive: state.isLive, key: state.key, badge: state.badge, words: words };
    hudButton.update({ shown: state.isLive, key: state.key, badge: state.badge, tip: say('tip') });
  }

  function noteHudPlaced() {
    if (!hasReportedHudPlaced) send('diag|HUD button placed in the tool column');
    hasReportedHudPlaced = true;
  }

  // ---------- the game's trap panel ----------

  // The HUD's trap panel (CoreUI1.html, above the objectives): a toggle row that opens a list of every trap. Trap Hub
  // adds a Check traps button with its plan as the hover tip and a Re-bait box to the row, built like the game's
  // Tend Garden button and Replant box on the plants row above it; a line on top of the list with what the next check
  // does; and a second line under each trap with its bait, catch and wear. Vue owns that markup and redraws it when
  // it likes, so the additions are checked on every page poll and put back; none of them changes Vue's own nodes.
  // Since 1.2 the animal care panel sits under it and uses the same classes. So the trap panel is found by its label
  // (trapPanel), and it gets the th-trap-panel class for the CSS to go through.
  var PANEL_STYLE_ID = 'th-panel-style';
  var TRAP_PANEL_CLASS = 'th-trap-panel';
  var GAME_ARMED_EN = 'deploying defenses';
  var JAWS_PATH = 'M1.5 11.2L4 9.8 6 12 8 10.4 10 12 12 9.8 14.5 11.2V12.6L8 14.2 1.5 12.6Z';
  var ARROW_PATH = 'M8 1.6V7.6M5.2 4.6L8 1.6 10.8 4.6';
  var DROP_PATH = 'M8 1.6V7.6M5.2 4.6L8 7.6 10.8 4.6';
  var PANEL_CSS = [
    '.th-trap-panel .trap-popover{max-width:340px}',
    '.th-trap-panel .trap-item-row{flex-wrap:wrap}',
    '.th-check-btn,.th-fill-btn{margin-left:4px;position:relative}',
    '.trap-toggle-row.is-expanded .th-check-btn .entry-tip,.trap-toggle-row.is-expanded .th-fill-btn .entry-tip{display:none}',
    // The HUD's top-left panel is a stacking context at z-index 100 and the tool column (.vertical-tools) sits at 101,
    // so nothing inside the panel can draw over the column whatever its own z-index. While the trap list is open or
    // the trap row is under the mouse, the panel is lifted just above the column.
    '.top-left-panel:has(.th-trap-panel .trap-toggle-row.is-expanded),.top-left-panel:has(.th-trap-panel:hover){z-index:102}',
    // A hovered toggle row gets a brightness filter, which makes it a stacking context of its own, so a tip inside it
    // would draw under any positioned element after the trap panel. A z-index on the hovered panel puts it on top.
    '.th-trap-panel:hover{z-index:1}',
    '.th-sub{flex-basis:100%;display:flex;align-items:center;gap:5px;padding-left:20px;font-size:9.5px;color:rgba(255,255,255,0.55);white-space:nowrap;text-shadow:1px 1px 2px black}',
    '.th-sub img,.th-strip img{width:11px;height:11px;object-fit:contain}',
    '.th-sub .th-sep{color:rgba(255,255,255,0.25)}',
    '.th-gold{color:#ffd54f}',
    '.th-red{color:#ef9a9a;font-weight:bold}',
    '.th-orange{color:#ffb74d}',
    '.th-sub .th-right{margin-left:auto;display:inline-flex;align-items:center;gap:4px}',
    '.th-wear{display:inline-block;width:26px;height:3px;border-radius:2px;background:rgba(255,255,255,0.15);overflow:hidden}',
    '.th-wear i{display:block;height:100%;background:#9ccc65}',
    '.th-wear.th-low i{background:#e57373}',
    '.th-strip{display:flex;align-items:center;gap:5px;padding:2px 4px 3px;font-size:9.5px;color:rgba(255,255,255,0.75);white-space:nowrap;text-shadow:1px 1px 2px black}',
    '.th-strip b{color:#ffd54f}',
    '.th-lnk{margin-left:auto;color:#ffd54f;border:1px solid rgba(255,193,7,0.45);border-radius:8px;padding:0 7px;cursor:pointer}',
    '.th-lnk:hover{background:rgba(255,193,7,0.16)}',
    '.entry-tip.th-plan{width:300px;max-width:330px;white-space:normal;left:-16px;transform:none;z-index:30}',
    '.th-plan-list{margin:5px 0 2px;display:grid;grid-template-columns:14px 1fr auto;gap:2px 6px;align-items:center;font-size:11px;color:#ddd}',
    '.th-plan-list img{width:13px;height:13px;object-fit:contain}',
    '.th-plan-list .th-n{color:#ffd54f;font-family:Consolas,monospace;text-align:right}',
    '.th-plan-room{color:#999}',
    '.th-plan-h{font-size:10px;color:rgba(255,193,7,0.85);letter-spacing:1px;margin-top:6px}',
    '.th-plan-foot{margin-top:5px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.12);font-size:10.5px;color:#cfd3d5}',
    '.th-plan-foot b{color:#ffd54f}',
    '.th-plan-foot.th-warn{color:#ffb74d}'
  ].join('\n');

  var hudData = { ready: false };
  var hudById = {};
  // Each trap's data as sent, so a row's second line is redrawn only when its own trap changed.
  var hudKeyById = {};
  var hudSeq = 0;
  var seenWords = null;
  var wordsSeq = 0;
  var hasReportedVue = false;
  var hasReportedPanel = false;

  // What the plugin sends every couple of seconds for the panel (HudView): each trap's bait, catch and wear, and the
  // Check traps plan.
  function hud(data) {
    hudData = data && data.ready ? data : { ready: false };
    hudById = {};
    hudKeyById = {};
    (hudData.traps || []).forEach(function (t) {
      hudById[t.id] = t;
      hudKeyById[t.id] = JSON.stringify(t);
    });
    hudSeq++;
    refreshHud();
  }

  // What a row's second line is drawn from besides its trap: the catalog's names and the plugin's words, which both
  // change with the game's language.
  function lookSeq() {
    if (window.__sltraphubWords !== seenWords) {
      seenWords = window.__sltraphubWords;
      wordsSeq++;
    }

    return catalogSeq + '.' + wordsSeq;
  }

  // The HUD page's Vue state, which holds the trap rows' ids in the order the rows are drawn. Null if a game update
  // moved it, and then the rows get no second line; the button and the plan still work.
  function vueState(doc) {
    try {
      var app = doc.getElementById('app');
      var setup = app && app._vnode && app._vnode.component && app._vnode.component.setupState;

      return (setup && setup.state) || null;
    } catch (e) {
      return null;
    }
  }

  // The trap panel, told apart from the animal care panel by its label, which shows the Vue state's trap header. With
  // no header to read (no Vue state, or a game update renamed it) the first panel is taken, which is the trap panel
  // whenever there are traps.
  function trapPanel(doc, vue) {
    var panels = doc.querySelectorAll('.trap-panel');
    var header = vue && vue.i18n_trapHeader;

    if (typeof header !== 'string') return panels[0] || null;

    for (var i = 0; i < panels.length; i++) {
      var label = panels[i].querySelector('.trap-toggle-label');

      if (label && label.textContent.trim() === header.trim()) return panels[i];
    }

    return null;
  }

  function patchTrapPanel(doc) {
    var vue = vueState(doc);
    var panel = trapPanel(doc, vue);
    var row = panel && panel.querySelector('.trap-toggle-row');

    if (!row || !state.isLive || !hudData.ready) {
      // Searched for only once after they were put in, not on every check while the panel is closed or still loading.
      if (doc.__thHasAdds) doc.querySelectorAll('.th-add').forEach(function (node) { node.remove(); });

      doc.__thHasAdds = false;

      return;
    }

    doc.__thHasAdds = true;

    if (!vue && !hasReportedVue) send('diag|the HUD trap panel has no Vue state to read, so its rows get no second line');
    hasReportedVue = hasReportedVue || !vue;

    // The game's English for a baited trap waiting for prey reads as a battle term; Chinese and other words are left as they are.
    if (vue && String(vue.i18n_trapStatusArmed || '').trim().toLowerCase() === GAME_ARMED_EN) vue.i18n_trapStatusArmed = say('stArmed');

    // Only when it is missing: classList.add writes the attribute even when the class is already there.
    if (!panel.classList.contains(TRAP_PANEL_CLASS)) panel.classList.add(TRAP_PANEL_CLASS);
    addPanelStyle(doc);
    placeCheckControls(doc, row);

    var list = panel.querySelector('.trap-popover');

    if (list) {
      placeStrip(doc, list);
      placeRowLines(doc, list, vue);
    }

    if (!hasReportedPanel) send('diag|Check traps added to the HUD trap panel');
    hasReportedPanel = true;
  }

  // The button and box sit before the chevron, as the game's Tend Garden and Replant do on the plants row; they are
  // built once and only their tip and tick change, so a tip being read does not flicker away.
  function placeCheckControls(doc, row) {
    var button = row.querySelector('.th-check-btn');
    var fill = row.querySelector('.th-fill-btn');
    var box = row.querySelector('.th-rebait-chk');

    if (!button || !fill || !box) {
      if (button) button.remove();
      if (fill) fill.remove();
      if (box) box.remove();

      button = trapButton(doc, 'th-check-btn', ARROW_PATH, 'checkall');
      fill = trapButton(doc, 'th-fill-btn', DROP_PATH, 'rebaitall');
      box = rebaitBox(doc);

      var chevron = row.querySelector('.trap-toggle-chevron');

      row.insertBefore(button, chevron);
      row.insertBefore(fill, chevron);
      row.insertBefore(box, chevron);
    }

    if (button.getAttribute('data-version') !== String(hudSeq)) {
      var old = button.querySelector('.entry-tip');
      var oldFill = fill.querySelector('.entry-tip');

      if (old) old.remove();
      if (oldFill) oldFill.remove();

      button.appendChild(checkTip(doc));
      fill.appendChild(fillTip(doc));
      button.setAttribute('data-version', String(hudSeq));
    }

    var input = box.querySelector('input');

    if (input.checked !== !!hudData.rebait) input.checked = !!hudData.rebait;
  }

  // Check traps (an arrow out of the jaws) and Re-bait traps (an arrow into them), built like the game's Tend Garden.
  function trapButton(doc, className, arrowPath, action) {
    var node = doc.createElement('span');
    var svg = doc.createElementNS(SVG_NS, 'svg');
    var jaws = doc.createElementNS(SVG_NS, 'path');
    var arrow = doc.createElementNS(SVG_NS, 'path');

    node.className = 'mature-patrol-btn has-entry-tip ' + className + ' th-add';
    node.setAttribute('data-interactive', '');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    jaws.setAttribute('d', JAWS_PATH);
    arrow.setAttribute('d', arrowPath);
    arrow.setAttribute('stroke', 'currentColor');
    arrow.setAttribute('stroke-width', '1.7');
    arrow.setAttribute('stroke-linecap', 'round');
    arrow.setAttribute('fill', 'none');
    svg.appendChild(jaws);
    svg.appendChild(arrow);
    node.appendChild(svg);
    node.addEventListener('click', function (e) {
      e.stopPropagation();
      sendAction(action);
    });

    return node;
  }

  function rebaitBox(doc) {
    var label = doc.createElement('label');
    var input = doc.createElement('input');
    var words = doc.createElement('span');

    label.className = 'mature-replant-chk th-rebait-chk th-add';
    label.setAttribute('data-interactive', '');
    input.type = 'checkbox';
    words.textContent = say('rebait');
    label.appendChild(input);
    label.appendChild(words);
    // The click must not reach the toggle row, which would open or close the list.
    label.addEventListener('click', function (e) { e.stopPropagation(); });
    input.addEventListener('change', function () {
      hudData.rebait = !!input.checked;
      send('checkrebait|' + (input.checked ? '1' : '0'));
    });

    return label;
  }

  // The plan, from the same choices the press makes: what it collects and where, what it baits with, the refills when
  // Re-bait is on, how far it walks, and what it leaves.
  function checkTip(doc) {
    var tip = doc.createElement('div');
    var title = doc.createElement('div');
    var d = hudData;

    tip.className = 'entry-tip tip-below th-plan';
    title.className = 'entry-tip-title';
    title.textContent = say('keyCheck');

    if (d.key) title.appendChild(make(doc, 'span', 'entry-tip-key', d.key));

    tip.appendChild(title);

    var lines = (d.take || []).map(function (t) {
      var prey = t.prey > 0 ? preyOf(t.prey) : { name: say('hStored') };

      return planLine(doc, prey, say('hCollect', prey.name), t.room, t.n);
    })
      .concat((d.bait || []).map(function (b) { return planLine(doc, baitOf(b.bait), say('hBaitWith', baitOf(b.bait).name), b.room, b.n); }));

    if (lines.length) tip.appendChild(planList(doc, lines));

    if (d.rebait && (d.refill || []).length) {
      tip.appendChild(make(doc, 'div', 'th-plan-h', say('hRebaitOn')));
      tip.appendChild(planList(doc, d.refill.map(function (r) { return planLine(doc, baitOf(r.bait), say('hRefill'), baitOf(r.bait).name, r.n); })));
    }

    if (d.touched > 0) {
      tip.appendChild(fillFoot(doc, make(doc, 'div', 'th-plan-foot', ''), d.touched, d.floors));
    } else {
      tip.appendChild(make(doc, 'div', 'th-plan-foot', say('hIdle')));
    }

    (d.skips || []).forEach(function (s) {
      tip.appendChild(make(doc, 'div', 'th-plan-foot th-warn', say(s.why === 'breaks' ? 'hSkipBreaks' : 'hSkipNoBait', typeOf(s.type).name, s.room)));
    });

    if (d.skipMore > 0) tip.appendChild(make(doc, 'div', 'th-plan-foot th-warn', say('hSkipMore', d.skipMore)));

    return tip;
  }

  // What Re-bait traps will do, from the same choices the press makes: the bait each room's traps get, and how many
  // traps have none left. Catches are not collected.
  function fillTip(doc) {
    var tip = doc.createElement('div');
    var title = doc.createElement('div');
    var d = hudData;

    tip.className = 'entry-tip tip-below th-plan th-fill-plan';
    title.className = 'entry-tip-title';
    title.textContent = say('hRebaitAll');
    tip.appendChild(title);

    var lines = (d.fill || []).map(function (b) { return planLine(doc, baitOf(b.bait), say('hBaitWith', baitOf(b.bait).name), b.room, b.n); });

    if (lines.length) tip.appendChild(planList(doc, lines));

    tip.appendChild(make(doc, 'div', 'th-plan-foot', d.fillCount > 0 ? say('hFillFoot', d.fillCount) : say('hFillIdle')));

    if (d.fillNone > 0) tip.appendChild(make(doc, 'div', 'th-plan-foot th-warn', say('hFillNone', d.fillNone)));

    return tip;
  }

  // "5 traps on 4 floors, starting with this floor" with both numbers bold, whichever order the language puts them in.
  // One floor or one trap gets its own line, so it never reads "1 floors".
  function fillFoot(doc, foot, touched, floors) {
    var key = touched === 1 ? 'nTraps' : floors === 1 ? 'hFootOneFloor' : 'hFoot';

    foot.textContent = '';

    window.ExiledText.countNamedLine(words(), key, touched).split(/(\{[01]\})/).forEach(function (part) {
      if (part === '{0}') foot.appendChild(make(doc, 'b', '', String(touched)));
      else if (part === '{1}') foot.appendChild(make(doc, 'b', '', String(floors)));
      else if (part) foot.appendChild(doc.createTextNode(part));
    });

    return foot;
  }

  function planList(doc, lines) {
    var list = make(doc, 'div', 'th-plan-list', '');

    lines.forEach(function (cells) { cells.forEach(function (cell) { list.appendChild(cell); }); });

    return list;
  }

  // One grid line: icon, words with the room greyed, count.
  function planLine(doc, item, words, room, count) {
    var middle = make(doc, 'span', '', words);

    if (room) middle.appendChild(make(doc, 'span', 'th-plan-room', ' \u00b7 ' + room));

    return [hudIcon(doc, item), middle, make(doc, 'span', 'th-n', String(count))];
  }

  // "Next check: 3 prey, 2 to bait, 1 about to break", and the way into the Trap Hub window.
  function placeStrip(doc, list) {
    var strip = list.querySelector('.th-strip');

    if (strip && strip.parentNode === list && strip.getAttribute('data-version') === String(hudSeq)) return;
    if (strip) strip.remove();

    var d = hudData;
    var link = make(doc, 'span', 'th-lnk', 'Trap Hub \u2197');

    strip = make(doc, 'div', 'th-strip th-add', say('hNextCheck'));
    strip.setAttribute('data-version', String(hudSeq));
    strip.appendChild(countPart(doc, 'hPrey', d.preyCount || 0, ''));
    strip.appendChild(make(doc, 'span', 'th-sep', '\u00b7'));
    strip.appendChild(countPart(doc, 'hToBait', d.baitCount || 0, ''));

    if (d.worn > 0) {
      strip.appendChild(make(doc, 'span', 'th-sep', '\u00b7'));
      strip.appendChild(countPart(doc, 'hWorn', d.worn, 'th-red'));
    }

    link.setAttribute('data-interactive', '');
    link.addEventListener('click', function (e) {
      e.stopPropagation();
      send('toggle');
    });
    strip.appendChild(link);
    list.insertBefore(strip, list.firstChild);
  }

  function countPart(doc, key, count, className) {
    var parts = say(key).split('{0}');
    var node = make(doc, 'span', className, parts[0]);

    node.appendChild(make(doc, 'b', '', String(count)));
    node.appendChild(doc.createTextNode(parts.slice(1).join('{0}')));

    return node;
  }

  // Rows are drawn in the order of the Vue state's trap list, so row i is that list's trap i. A line is redrawn only
  // when its own trap's data, the names or the words changed, so one trap changing does not redraw every row.
  function placeRowLines(doc, list, vue) {
    var traps = (vue && vue.traps) || [];
    var rows = list.querySelectorAll('.trap-item-row');
    var look = lookSeq();

    for (var i = 0; i < rows.length; i++) {
      var trap = traps[i];
      var data = trap ? hudById[String(trap.trapInstanceId)] : null;
      var key = data ? look + '|' + hudKeyById[data.id] : '';
      var sub = null;

      for (var c = 0; c < rows[i].children.length; c++) {
        if (rows[i].children[c].classList.contains('th-sub')) sub = rows[i].children[c];
      }

      if (sub && sub.getAttribute('data-key') === key) continue;
      if (sub) sub.remove();
      if (!data) continue;

      sub = rowLine(doc, data);
      sub.setAttribute('data-key', key);
      rows[i].appendChild(sub);
    }
  }

  // Bait (or what it gets next), catch, and catches left with a wear bar.
  function rowLine(doc, t) {
    var sub = make(doc, 'span', 'th-sub th-add', '');
    var hasNext = Object.prototype.hasOwnProperty.call(t, 'next');
    // A trap still holding its catch is not empty: its next bait goes after the catch, as a refill.
    var refill = t.prey > 0 && hasNext && t.next > 0 ? t.next : 0;

    if (t.halted) {
      sub.appendChild(make(doc, 'span', 'th-orange', say('hFull')));
    } else if (t.catches === 0) {
      sub.appendChild(make(doc, 'span', 'th-red', say('hWornOut')));
    } else if (t.bait > 0) {
      sub.appendChild(hudIcon(doc, baitOf(t.bait)));
      sub.appendChild(make(doc, 'span', '', baitOf(t.bait).name));
    } else if (refill) {
      // Shown after the catch below.
    } else if (hasNext && t.next > 0) {
      sub.appendChild(make(doc, 'span', 'th-orange', say('hEmpty')));
      sub.appendChild(hudIcon(doc, baitOf(t.next)));
      sub.appendChild(make(doc, 'span', 'th-gold', baitOf(t.next).name));
    } else if (hasNext) {
      sub.appendChild(make(doc, 'span', 'th-orange', say('hNoBait')));
    }

    if (t.prey > 0 || t.store > 0) {
      if (sub.children.length) sub.appendChild(make(doc, 'span', 'th-sep', '\u00b7'));

      if (t.prey > 0) {
        sub.appendChild(hudIcon(doc, preyOf(t.prey)));
        sub.appendChild(make(doc, 'span', 'th-gold', preyOf(t.prey).name));
      } else {
        sub.appendChild(make(doc, 'span', 'th-gold', say('hStored') + ' \u00d7' + t.store));
      }
    }

    if (refill) {
      sub.appendChild(make(doc, 'span', 'th-sep', '\u00b7'));
      sub.appendChild(make(doc, 'span', '', say('hRefillWith')));
      sub.appendChild(hudIcon(doc, baitOf(refill)));
      sub.appendChild(make(doc, 'span', 'th-gold', baitOf(refill).name));
    }

    if (t.catches != null) {
      var right = make(doc, 'span', 'th-right', '');
      var low = t.catches <= 1;
      var bar = make(doc, 'span', 'th-wear' + (low ? ' th-low' : ''), '');
      var fill = doc.createElement('i');

      fill.style.width = Math.max(0, Math.min(100, Math.round(t.catches / Math.max(1, t.total) * 100))) + '%';
      bar.appendChild(fill);
      right.appendChild(bar);
      right.appendChild(make(doc, 'span', low ? 'th-red' : '', say('hLeft', t.catches)));
      sub.appendChild(right);
    }

    return sub;
  }

  // An item's picture, or nothing when the game has none. Icon paths are relative to the root document's folder and
  // the HUD page sits in a folder of its own, so they are made absolute first.
  function hudIcon(doc, item) {
    var img = doc.createElement('img');

    if (item && item.icon) img.src = rootUrl(item.icon);
    else img.style.visibility = 'hidden';

    return img;
  }

  function rootUrl(path) {
    if (/^([a-z]+:|\/)/i.test(path)) return path;

    return String(location.href || '').replace(/[^\/]*([?#].*)?$/, '') + path;
  }

  function addPanelStyle(doc) {
    etk.addStyle(doc, PANEL_STYLE_ID, PANEL_CSS);
  }

  function make(doc, tag, className, words) {
    var node = doc.createElement(tag);

    if (className) node.className = className;
    if (words) node.textContent = words;

    return node;
  }

  window.__sltraphub = { open: open, setData: setData, close: close, status: status, live: live, catalog: catalog, badge: badge, hud: hud };
  (window.ExiledToolkitReady = window.ExiledToolkitReady || []).push(startWithToolkit);
})();
