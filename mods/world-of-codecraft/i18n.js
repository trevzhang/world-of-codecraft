// World of Codecraft: French and English, picked automatically.
// The language is detected once per start from the system (WOCC_LANG if set, else macOS
// AppleLanguages, else LC_ALL / LC_MESSAGES / LANG): French when it starts with "fr", English
// otherwise. It is shared with every copy of the mod (shared "wocc.lang"), so the header, the board,
// the pane headers and the village all speak the same language. Force it with WOCC_LANG=fr|en in the
// environment Herdr starts from, or with "lang": "fr" | "en" in a block's props.

import { exec, shared, setShared, props } from "herdr";

const KEY = "wocc.lang";
let asked = false;

/** "fr" or "en". */
export function lang() {
  const p = props()?.lang;
  if (p === "fr" || p === "en") return p;
  return shared(KEY) === "fr" ? "fr" : "en";
}

/** Detects the system language once per start (call it from init). */
export function detectLang(cx) {
  if (asked) return;
  asked = true;
  cx.spawn(async () => {
    try {
      const r = await exec("sh", ["-c",
        'if [ -n "$WOCC_LANG" ]; then echo "$WOCC_LANG"; exit; fi; ' +
        '(defaults read -g AppleLanguages 2>/dev/null | sed -n 2p | tr -d " \\"(),"); ' +
        'echo "${LC_ALL:-${LC_MESSAGES:-$LANG}}"']);
      const first = (r.stdout ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
      const l = /^fr/i.test(first) ? "fr" : "en";
      if (shared(KEY) !== l) setShared(KEY, l);
    } catch {}
  });
}

/** Every visible string, by key. A function takes the values it needs. */
const S = {
  en: {
    commitAll: "Commit stages all changes", openFolder: "Open Inbox Folder",
    inboxEmpty: "Drop files into the Inbox folder to see them here.",
    copyDesktop: "Copy to Desktop", moveTrash: "Move to Trash",
    copied: "Copied to Desktop", trashed: "Moved to Trash", alreadyExists: "File already on Desktop",
    macOnly: "Inbox requires macOS.", inboxError: "Cannot read Inbox.", actionFailed: "File action failed.",
    village: "Valbrume",
    villageOf: (v) => `village of ${v}`,
    pct: (n) => `${n}%`,
    // races and classes
    race: { elfe: "Elf", orque: "Orc", humain: "Human", "mort-vivant": "Undead", nain: "Dwarf" },
    cls: { mage: "mage", artificier: "artificer", guerrier: "warrior", pretre: "priest", rodeur: "ranger", voleur: "rogue" },
    hero: (race, cls) => `${race} ${cls}`,
    // states
    quest: {
      working: { mot: "On a quest", fr: "sets out on a quest" },
      blocked: { mot: "Help needed!", fr: "needs help" },
      done: { mot: "Quest to turn in", fr: "has finished the quest" },
      starting: { mot: "Starting…" },
      idle: { mot: "Resting", fr: "rests by the campfire" },
    },
    board: { blocked: "need help", done: "to turn in", working: "on a quest", idle: "resting" },
    winMin: "Minimize", winMax: "Maximize", winRestore: "Restore", winClose: "Close Window",
    hours: ["Deep Night", "Daybreak", "Morning", "High Noon", "Daylight", "Twilight", "Nightfall"],
    days: "d",
    home: "Home",
    district: (n, name) => `District ${n} · ${name}`,
    // header
    accountNone: (label, acc) => `${label}: no reading for Claude account ${acc}`,
    account: (acc) => `account ${acc}`,
    five: (p) => `5h: ${p}%`,
    quotaTip: (label, acc, rem, fair, five, fiveLeft, stale) =>
      `${label} = Claude account ${acc}\n${rem}% left this week (fair in ${fair})${five != null ? `\n5-hour window: ${five}% left${fiveLeft ? ` (${fiveLeft})` : ""}` : ""}${stale ? "\nReading older than 30 min" : ""}`,
    gold: "Gold", wood: "Wood",
    waitingMany: (n, blocked) => `${n} ${blocked ? "waiting" : "quests to turn in"}`,
    waitingOne: (name, blocked) => `${name} ${blocked ? "is waiting" : "is done"}`,
    waitingTip: (title, blocked) => `${title} ${blocked ? "awaits your orders" : "is back from a quest"} (click: go there)`,
    questTab: (name) => `Quest: ${name}`,
    hourTip: hour => `${hour} · Local time`,
    heroesAtWork: "heroes at work",
    heroesTip: (busy, all) => `${busy} heroes at work, ${all} agents in the village`,
    untilFair: "until the fair",
    fairTip: "The fair: the weekly reset of the Claude quotas",
    immersion: "Immersion", workshop: "Workshop",
    focusMode: "Focus Mode", showVillage: "Show Village",
    immersionTip: "Immersive mode: the village fills the window, the terminal goes below (ctrl-shift-i)",
    workshopTip: "Back to the workshop: the terminal fills the window, the village goes below (ctrl-shift-i)",
    // board
    unreadCount: n => n === 1 ? "1 unread quest" : `${n} unread quests`, changeHero: "Change Hero", markRead: "Mark as Read", markUnread: "Mark as Unread", unread: "unread",
    questN: (n) => `Quest #${n}`,
    goThere: "(click: go there)",
    sessions: (n) => `${n} ${n === 1 ? "session" : "sessions"}`,
    heroes: (n) => `${n} ${n === 1 ? "hero" : "heroes"}`,
    sessionsHere: (s) => `${s} in this district`,
    districts: "Districts",
    rename: "Rename", renameDistrict: "Rename District", districtName: "District Name",
    renameHint: "Leave empty to restore the default name.", cancel: "Cancel", save: "Save",
    newQuestAction: "New Quest", newQuest: "Quest", newQuestTip: "Start a new quest (a new tab in this district)",
    newDistrict: "District", newDistrictTip: "Found a new district (a new space)",
    // command panel
    map: "Map of Valbrume",
    selected: "Selected unit",
    noUnit: "No unit selected",
    clickHero: "Click a hero in the village",
    onGuard: "On guard",
    prev: "Prev", prevTip: "Previous quest",
    next: "Next", nextTip: "Next quest",
    animations: "Animations", yes: "on", no: "off",
    animOnTip: "Animations, scenes and enemies: on.\nClick: still images (saves CPU)",
    animOffTip: "Still images.\nClick: animate the village (scenes, enemies)",
    // pane header
    scroll: "Scroll",
    splitR: "Split right", splitD: "Split down", zoom: "Zoom", close: "Close",
    // places
    building: { grange: "Barn and fields", tour: "Mage Tower", atelier: "Forge Workshop", hotel: "Town Hall", taverne: "Tavern", temple: "Temple of Dawn", caserne: "Barracks" },
    market: "Market",
    campfire: "Campfire",
    gate: "Gate",
    crier: "Town Crier",
    recruit: { tour: "a mage (Claude)", atelier: "an artificer (Codex)", caserne: "a warrior (terminal)" },
    recruitTip: (name, what) => `${name}\nDouble-click: recruit ${what}`,
    mapTip: "Village map (click: move the view there)",
    // chronicle
    arrives: (title, prog) => `${title} (${prog}) arrives in the village`,
    leaves: (title) => `${title} leaves Valbrume`,
    hearYe: (n, b) => `Hear ye! ${n} ${n === 1 ? "hero" : "heroes"} in the village${b ? `, ${b} awaiting your orders` : ""}`,
    quoted: (s) => ` "${s}"`,
    unitTip: (title, prog, word) => `${title}\n${prog} · ${word}`,
    onGuardTerm: "On guard (terminal)",
    help: ["Help!", "Help!", "Orders?", "Over here!"],
    demoTabs: ["PR review", "tests", "migration", "docs", "rest", "map", "triage", "build", "refactor", "fix"],
    // scenes
    ouch: "Ouch!", sealed: "Sealed!", sent: "Message sent!", testsOk: "Tests passed!", testsKo: "Tests failing",
    // village life
    treasury: (p) => `Valbrume treasury: ${p}% of account A left this week`,
    fair: (t) => `The fair: reset in ${t}`,
  },
  fr: {
    commitAll: "Commit inclut tout", openFolder: "Ouvrir le dossier Inbox",
    inboxEmpty: "Déposez vos fichiers dans le dossier Inbox.",
    copyDesktop: "Copier sur le bureau", moveTrash: "Corbeille",
    copied: "Copié sur le bureau", trashed: "Mis à la corbeille", alreadyExists: "Fichier déjà présent",
    macOnly: "Inbox nécessite macOS.", inboxError: "Lecture impossible.", actionFailed: "Échec de l’action.",
    village: "Valbrume",
    villageOf: (v) => `village de ${v}`,
    pct: (n) => `${n} %`,
    race: { elfe: "elfe", orque: "orque", humain: "humain", "mort-vivant": "mort-vivant", nain: "nain" },
    cls: { mage: "mage", artificier: "artificier", guerrier: "soldat", pretre: "prêtre", rodeur: "rôdeur", voleur: "voleur" },
    hero: (race, cls) => `${cls} ${race}`,
    quest: {
      working: { mot: "En quête", fr: "part en quête" },
      blocked: { mot: "Aide requise !", fr: "a besoin d'aide" },
      done: { mot: "Quête à rendre", fr: "a terminé sa quête" },
      starting: { mot: "Démarrage…" },
      idle: { mot: "Au repos", fr: "se repose au feu de camp" },
    },
    board: { blocked: "aide", done: "à rendre", working: "en quête", idle: "repos" },
    winMin: "Réduire", winMax: "Agrandir", winRestore: "Restaurer", winClose: "Fermer la fenêtre",
    hours: ["Matines", "Laudes", "Tierce", "Sexte", "Nones", "Vêpres", "Complies"],
    days: "j",
    home: "Logis",
    district: (n, name) => `Quartier ${n} · ${name}`,
    accountNone: (label, acc) => `${label} : pas de relevé du compte Claude ${acc}`,
    account: (acc) => `compte ${acc}`,
    five: (p) => `5 h : ${p} %`,
    quotaTip: (label, acc, rem, fair, five, fiveLeft, stale) =>
      `${label} = compte Claude ${acc}\nIl reste ${rem} % cette semaine (foire dans ${fair})${five != null ? `\nFenêtre 5 h : ${five} % restants${fiveLeft ? ` (${fiveLeft})` : ""}` : ""}${stale ? "\nRelevé de plus de 30 min" : ""}`,
    gold: "Or", wood: "Bois",
    waitingMany: (n, blocked) => `${n} ${blocked ? "attendent" : "quêtes à rendre"}`,
    waitingOne: (name, blocked) => `${name} ${blocked ? "attend" : "a fini"}`,
    waitingTip: (title, blocked) => `${title} ${blocked ? "attend tes ordres" : "revient de quête"} — clic : y aller`,
    questTab: (name) => `Quête : ${name}`,
    hourTip: (hour, night) => `${hour} (heure canoniale) · ${night ? "nuit" : "jour"}`,
    heroesAtWork: "héros à l'œuvre",
    heroesTip: (busy, all) => `${busy} héros travaillent, ${all} agents au village`,
    untilFair: "avant la foire",
    fairTip: "La foire : réinitialisation hebdomadaire des quotas Claude",
    immersion: "Immersion", workshop: "Atelier",
    focusMode: "Concentration", showVillage: "Afficher le village",
    immersionTip: "Mode immersif : le village occupe la fenêtre, le terminal passe en bas (ctrl-shift-i)",
    workshopTip: "Retour à l'atelier : le terminal occupe la fenêtre, le village passe en bas (ctrl-shift-i)",
    unreadCount: n => n === 1 ? "1 quête non lue" : `${n} quêtes non lues`, changeHero: "Changer de héros", markRead: "Marquer comme lu", markUnread: "Marquer comme non lu", unread: "non lu(s)",
    questN: (n) => `Quête n° ${n}`,
    goThere: "— clic : y aller",
    sessions: (n) => `${n} ${n === 1 ? "session" : "sessions"}`,
    heroes: (n) => `${n} héros`,
    sessionsHere: (s) => `${s} dans ce quartier`,
    districts: "Quartiers",
    rename: "Renommer", renameDistrict: "Renommer le quartier", districtName: "Nom du quartier",
    renameHint: "Laissez ce champ vide pour rétablir le nom par défaut.", cancel: "Annuler", save: "Enregistrer",
    newQuestAction: "Nouvelle quête", newQuest: "Quête", newQuestTip: "Afficher une nouvelle quête (nouvel onglet dans ce quartier)",
    newDistrict: "Quartier", newDistrictTip: "Fonder un nouveau quartier (nouvel espace)",
    map: "Carte de Valbrume",
    selected: "Unité choisie",
    noUnit: "Aucune unité choisie",
    clickHero: "Clic sur un héros du village",
    onGuard: "De garde",
    prev: "Préc.", prevTip: "Quête précédente",
    next: "Suivant", nextTip: "Quête suivante",
    animations: "Animations", yes: "oui", no: "non",
    animOnTip: "Animations, scènes et ennemis : activés.\nClic : images fixes (économise le processeur)",
    animOffTip: "Images fixes.\nClic : animer le village (scènes, ennemis)",
    scroll: "Parchemin",
    splitR: "Fendre à droite", splitD: "Fendre en bas", zoom: "Agrandir", close: "Fermer",
    building: { grange: "Grange et champs", tour: "Tour des mages", atelier: "Atelier-forge", hotel: "Hôtel de ville", taverne: "Taverne", temple: "Temple de l'Aube", caserne: "Caserne" },
    market: "Marché",
    campfire: "Feu de camp",
    gate: "Porte",
    crier: "Crieur",
    recruit: { tour: "un mage (Claude)", atelier: "un artificier (Codex)", caserne: "un soldat (terminal)" },
    recruitTip: (name, what) => `${name}\nDouble-clic : recruter ${what}`,
    mapTip: "Carte du village — clic : y déplacer la vue",
    arrives: (title, prog) => `${title} (${prog}) arrive au village`,
    leaves: (title) => `${title} quitte Valbrume`,
    hearYe: (n, b) => `Oyez ! ${n} héros au village${b ? `, ${b} attendent tes ordres` : ""}`,
    quoted: (s) => ` « ${s} »`,
    unitTip: (title, prog, word) => `${title}\n${prog} · ${word}`,
    onGuardTerm: "De garde (terminal)",
    help: ["À l'aide !", "À l'aide !", "Tes ordres ?", "Par ici !"],
    demoTabs: ["revue PR", "tests", "migration", "doc", "repos", "carte", "tri", "build", "refonte", "correctif"],
    ouch: "Aïe !", sealed: "Scellé !", sent: "Message envoyé !", testsOk: "Tests réussis !", testsKo: "Tests en échec",
    treasury: (p) => `Trésor de Valbrume : ${p} % du compte A cette semaine`,
    fair: (t) => `La foire : réinitialisation dans ${t}`,
  },
};

/** The string (or the function's result) for a key in the current language. */
export function t(key, ...args) {
  const v = S[lang()][key] ?? S.en[key];
  return typeof v === "function" ? v(...args) : v;
}

/** A live view of a table (race, cls, quest, board, building, recruit): `tbl("race").elfe`. */
export const tbl = (key) => new Proxy({}, { get: (_o, k) => (S[lang()][key] ?? S.en[key])?.[k] });
