// SPDX-License-Identifier: GPL-3.0-or-later
// The mark on a plugin action's button (plugin contracts, section 3, "Action icons"). The plugin's
// own icon name comes first: OMV's icon names (`start`, `show`) and Material Design Icons names
// (`mdi:lightbulb-off-outline`) map to the interface's marks by a fixed table. A name the table does
// not hold gives way to the action's verb, read from its words and then from its call's method name
// ("Stop locate", `locate`). Then, over one table's actions, two actions with different verbs never
// share a mark: the later one takes its verb's mark, else a spare plain mark. The name is only a
// key; nothing is loaded from it. Pure.

/** The marks an action can show; each one is a glyph in actionGlyphs.tsx. */
export const ACTION_MARKS = [
  "play",
  "stop",
  "pause",
  "restart",
  "refresh",
  "restore",
  "locate",
  "locateOff",
  "lightOn",
  "lightOff",
  "delete",
  "remove",
  "eraser",
  "cut",
  "edit",
  "form",
  "add",
  "download",
  "upload",
  "cloudDownload",
  "import",
  "export",
  "turnOn",
  "turnOff",
  "power",
  "check",
  "checkNetwork",
  "show",
  "details",
  "search",
  "zoomIn",
  "inspect",
  "logs",
  "logsFollow",
  "text",
  "copy",
  "paste",
  "chart",
  "build",
  "wrench",
  "settings",
  "tag",
  "push",
  "connect",
  "disconnect",
  "login",
  "logout",
  "diff",
  "git",
  "camera",
  "expand",
  "collapse",
  "up",
  "down",
  "downAll",
  "list",
  "folderAdd",
  "fileSync",
  "fileRestore",
  "imageMinus",
  "sync",
  "eject",
  "undo",
  "spareDot",
  "spareDiamond",
  "spareHexagon",
] as const;
export type ActionMark = (typeof ACTION_MARKS)[number];

/** Marks with no meaning of their own, for an action that would otherwise share another's mark. */
const SPARE_MARKS: readonly ActionMark[] = [
  "spareDot",
  "spareDiamond",
  "spareHexagon",
];

/** OMV's own icon names (`Icon` in the workbench's icon.enum.ts) as the MDI names they stand for. */
const OMV_ICON_NAMES: Readonly<Record<string, string>> = {
  add: "plus-circle",
  remove: "minus-circle",
  edit: "pencil",
  delete: "delete",
  copy: "content-copy",
  clear: "close",
  show: "eye",
  undo: "undo",
  reload: "reload",
  reset: "refresh",
  import: "import",
  check: "check",
  plus: "plus",
  minus: "minus",
  start: "play",
  stop: "stop",
  pause: "pause",
  eject: "eject",
  power: "power",
  login: "login-variant",
  logout: "logout-variant",
  reboot: "repeat",
  standby: "pause",
  shutdown: "power",
  settings: "cog",
  search: "magnify",
  eraser: "eraser",
  tip: "lightbulb-on-outline",
  details: "details",
  expand: "arrow-expand",
  collapse: "arrow-collapse",
  restore: "restore",
  download: "download",
  upload: "upload",
  docs: "file-document",
};

/**
 * MDI names (without `mdi:`) and their marks. A name not here is tried again without its style
 * suffix (`-outline`, `-box`, `-circle`, `-variant`, `-bold`), so `play-box-outline` is `play`.
 */
const MDI_MARKS: Readonly<Record<string, ActionMark>> = {
  // Run and stop.
  play: "play",
  "play-circle": "play",
  "play-pause": "pause",
  stop: "stop",
  "stop-circle": "stop",
  pause: "pause",
  power: "power",
  "power-off": "turnOff",
  "power-on": "turnOn",
  restart: "restart",
  repeat: "restart",
  reload: "restart",
  refresh: "refresh",
  sync: "sync",
  "database-sync": "sync",
  "file-sync": "fileSync",
  restore: "restore",
  "backup-restore": "restore",
  "file-restore": "fileRestore",
  history: "restore",
  undo: "undo",
  eject: "eject",
  // Find a device.
  "map-marker": "locate",
  crosshairs: "locate",
  "crosshairs-gps": "locate",
  target: "locate",
  "map-marker-off": "locateOff",
  "crosshairs-off": "locateOff",
  lightbulb: "lightOn",
  "lightbulb-on": "lightOn",
  "lightbulb-off": "lightOff",
  "led-on": "lightOn",
  "led-off": "lightOff",
  // Remove.
  delete: "delete",
  "delete-forever": "delete",
  "trash-can": "delete",
  minus: "remove",
  "minus-circle": "remove",
  "database-minus": "remove",
  "card-minus": "remove",
  "minus-network": "remove",
  "image-minus": "imageMinus",
  close: "remove",
  eraser: "eraser",
  broom: "eraser",
  "content-cut": "cut",
  "scissors-cutting": "cut",
  // Change and add.
  pencil: "edit",
  "square-edit": "edit",
  "file-document-edit": "text",
  "text-box-edit": "text",
  form: "form",
  plus: "add",
  "plus-circle": "add",
  "database-plus": "add",
  "file-document-plus": "add",
  "file-plus": "add",
  "folder-plus": "folderAdd",
  "tag-plus": "tag",
  tag: "tag",
  "tag-arrow-up": "push",
  // Move data.
  download: "download",
  "download-box": "download",
  "download-network": "cloudDownload",
  upload: "upload",
  "upload-network": "upload",
  import: "import",
  "file-import": "import",
  export: "export",
  "file-export": "export",
  "content-copy": "copy",
  "content-paste": "paste",
  // Look.
  eye: "show",
  details: "details",
  information: "details",
  magnify: "search",
  "magnify-plus": "zoomIn",
  "note-search": "inspect",
  "file-search": "inspect",
  "file-document": "logs",
  "file-document-refresh": "logsFollow",
  "text-box": "text",
  "chart-line": "chart",
  "list-status": "list",
  "format-list-bulleted": "list",
  "vector-difference": "diff",
  git: "git",
  camera: "camera",
  "arrow-expand": "expand",
  "arrow-collapse": "collapse",
  "arrow-up": "up",
  "arrow-down": "down",
  "arrow-down-bold": "downAll",
  // Check and repair.
  check: "check",
  "check-all": "check",
  "check-network": "checkNetwork",
  "medical-bag": "wrench",
  wrench: "wrench",
  "wrench-cog": "wrench",
  tools: "wrench",
  "hammer-wrench": "build",
  hammer: "build",
  cog: "settings",
  cogs: "settings",
  "toggle-switch": "turnOn",
  "toggle-switch-off": "turnOff",
  // Connections and sessions.
  "lan-connect": "connect",
  "lan-disconnect": "disconnect",
  link: "connect",
  "link-off": "disconnect",
  login: "login",
  logout: "logout",
};

const SUFFIXES = ["-outline", "-variant", "-box", "-circle", "-bold"];

/** The mark for a plugin's icon name, or null when the table does not know it. */
export function markOfIcon(name: string | null | undefined): ActionMark | null {
  if (name === null || name === undefined || name === "") {
    return null;
  }
  const bare = name.startsWith("mdi:") ? name.slice(4) : name;
  let key = name.startsWith("mdi:") ? bare : (OMV_ICON_NAMES[bare] ?? bare);
  for (;;) {
    if (Object.hasOwn(MDI_MARKS, key)) {
      return MDI_MARKS[key] ?? null;
    }
    const suffix = SUFFIXES.find((s) => key.endsWith(s));
    if (suffix === undefined) {
      return null;
    }
    key = key.slice(0, -suffix.length);
  }
}

/**
 * Verbs, as the words of an action start with them. Two-word verbs come first, so "Stop locate" is
 * not "Stop". Each verb has its mark; verbs that mean the same share one ("remove" and "delete").
 */
const VERBS: readonly { verb: string; words: RegExp; mark: ActionMark }[] = [
  {
    verb: "stop-locate",
    words: /^(stop|end|cancel) (locat|identif|blink)/u,
    mark: "locateOff",
  },
  {
    verb: "locate",
    words: /^(locate|identify|blink|find (the )?(disk|drive|device))/u,
    mark: "locate",
  },
  { verb: "turn-on", words: /^(turn on|switch on)/u, mark: "turnOn" },
  { verb: "turn-off", words: /^(turn off|switch off)/u, mark: "turnOff" },
  { verb: "follow-logs", words: /^follow logs?/u, mark: "logsFollow" },
  {
    verb: "restart",
    words: /^(restart|reboot|reload|recreate)/u,
    mark: "restart",
  },
  { verb: "stop", words: /^(stop|halt|kill|terminate)/u, mark: "stop" },
  { verb: "pause", words: /^(pause|suspend|standby)/u, mark: "pause" },
  { verb: "down", words: /^down\b/u, mark: "down" },
  { verb: "up", words: /^up\b/u, mark: "up" },
  {
    verb: "start",
    words: /^(start|run|play|resume|launch|execute|exec|begin)/u,
    mark: "play",
  },
  { verb: "power", words: /^(shut ?down|power)/u, mark: "power" },
  {
    verb: "refresh",
    words: /^(refresh|rescan|reread|update)/u,
    mark: "refresh",
  },
  { verb: "sync", words: /^(sync|synchroni[sz]e)/u, mark: "sync" },
  {
    verb: "restore",
    words: /^(restore|revert|roll ?back|reset|use (the )?(built ?in|default))/u,
    mark: "restore",
  },
  { verb: "undo", words: /^undo/u, mark: "undo" },
  {
    verb: "delete",
    words: /^(delete|remove|destroy|uninstall|discard)/u,
    mark: "delete",
  },
  { verb: "prune", words: /^(prune|purge|cut)/u, mark: "cut" },
  { verb: "clear", words: /^(clear|clean|wipe|erase)/u, mark: "eraser" },
  {
    verb: "edit",
    words: /^(edit|modify|change|rename|configure)/u,
    mark: "edit",
  },
  { verb: "add", words: /^(add|create|new)\b/u, mark: "add" },
  { verb: "pull", words: /^(pull|fetch)/u, mark: "cloudDownload" },
  { verb: "download", words: /^(download|save to)/u, mark: "download" },
  { verb: "push", words: /^push/u, mark: "push" },
  { verb: "upload", words: /^upload/u, mark: "upload" },
  { verb: "import", words: /^import/u, mark: "import" },
  { verb: "export", words: /^(export|backup|back up)/u, mark: "export" },
  { verb: "copy", words: /^copy/u, mark: "copy" },
  { verb: "paste", words: /^paste/u, mark: "paste" },
  { verb: "enable", words: /^(enable|activate)/u, mark: "turnOn" },
  { verb: "disable", words: /^(disable|deactivate)/u, mark: "turnOff" },
  {
    verb: "connect",
    words: /^(connect|attach|mount|register)/u,
    mark: "connect",
  },
  {
    verb: "disconnect",
    words: /^(disconnect|detach|unmount|unregister)/u,
    mark: "disconnect",
  },
  { verb: "login", words: /^(log ?in|sign in)/u, mark: "login" },
  { verb: "logout", words: /^(log ?out|sign out)/u, mark: "logout" },
  {
    verb: "check",
    words: /^(check|test|verify|validate|scrub)/u,
    mark: "check",
  },
  { verb: "repair", words: /^(repair|fix|recover)/u, mark: "wrench" },
  { verb: "build", words: /^build/u, mark: "build" },
  { verb: "tag", words: /^tag/u, mark: "tag" },
  { verb: "logs", words: /^(logs?|journal)\b/u, mark: "logs" },
  { verb: "inspect", words: /^(inspect|describe)/u, mark: "inspect" },
  { verb: "search", words: /^(search|find|suggest)/u, mark: "search" },
  { verb: "details", words: /^(show details|details|info)/u, mark: "details" },
  { verb: "show", words: /^(show|view|open|display|preview)/u, mark: "show" },
  { verb: "statistics", words: /^(stat(istic)?s|graph|chart)/u, mark: "chart" },
  { verb: "snapshot", words: /^snapshot/u, mark: "camera" },
  { verb: "expand", words: /^(extend|expand|grow|resize)/u, mark: "expand" },
  { verb: "collapse", words: /^(reduce|shrink|collapse)/u, mark: "collapse" },
  { verb: "eject", words: /^eject/u, mark: "eject" },
];

/** The words in a plain form to read a verb from: lower case, spaces for `_` and camel case. */
const plain = (words: string): string =>
  words
    .replace(/([a-z])([A-Z])/gu, "$1 $2")
    .replace(/[_-]+/gu, " ")
    .toLowerCase()
    .trim();

/** The verb an action's words or method name start with, and its mark; null when none is known. */
export function verbOf(
  words: string,
  method?: string,
): { verb: string; mark: ActionMark } | null {
  for (const source of [words, method ?? ""]) {
    const text = plain(source);
    if (text === "") {
      continue;
    }
    const hit = VERBS.find((v) => v.words.test(text));
    if (hit !== undefined) {
      return { verb: hit.verb, mark: hit.mark };
    }
  }
  return null;
}

/** What a mark is chosen from: the plugin's icon name, the action's words and its call. */
export interface ActionMarkInput {
  /** The plugin's own icon name (`mdi:play`, `start`), or none. */
  icon?: string | null;
  /** The action's words: its label, tooltip or dialog title, as shown. */
  words: string;
  /** The method of the call it makes (`locate` of `Qnap.locate`), or none. */
  method?: string;
  /** The mark when nothing else gives one: a form for a dialog, a run for a call. */
  fallback: ActionMark;
}

/**
 * The marks of one table's actions, in their order. Each takes the plugin's icon when the table
 * knows it, else its verb's mark, else its fallback. Two actions with different verbs (an action
 * with no known verb is its own) never share a mark: the later one takes its verb's mark, and when
 * that is taken too, or it has no verb, a spare mark.
 */
export function marksOf(actions: readonly ActionMarkInput[]): ActionMark[] {
  const owner = new Map<ActionMark, string>();
  return actions.map((action, i) => {
    const verb = verbOf(action.words, action.method);
    const who = verb?.verb ?? `#${i}`;
    // The fallback (a run, a form) says something about the action, so it is only ever the first
    // choice; an action that cannot keep its own mark takes a plain one, never another's meaning.
    const candidates: ActionMark[] = [
      markOfIcon(action.icon) ?? verb?.mark ?? action.fallback,
      ...(verb === null ? [] : [verb.mark]),
      ...SPARE_MARKS,
    ];
    const free =
      candidates.find((m) => {
        const held = owner.get(m);
        return held === undefined || held === who;
      }) ?? candidates[0];
    const mark = free ?? action.fallback;
    if (!owner.has(mark)) {
      owner.set(mark, who);
    }
    return mark;
  });
}
