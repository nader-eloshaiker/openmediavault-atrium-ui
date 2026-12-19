// SPDX-License-Identifier: GPL-3.0-or-later
// The Notifications page's model (docs/design/redesign-system.md 6): the mail settings as the page
// edits them, what changed, when the save must ask for the mail password, what stops a save, and the
// two requests, each read-change-write. Pure.
//
// Read from OMV's source (8.6.1): EmailNotification.set needs all ten fields and stores the password
// as sent, so an empty one removes the stored password. The page never holds the stored password (the
// transport replaces it by whether one is set), so every save with sign-in on carries the password
// typed again. Notification.setList turns off every event the list leaves out, so the events request
// always holds every event read just before, with only the ones changed here replaced.
// EmailNotification.sendTestEmail sends with the applied settings and refuses while postfix is
// pending, while mail is off, and while the server, port, sender or first recipient is empty.
import type {
  EmailNotificationSetRequest,
  EmailNotificationSettings,
  NotificationEvent,
  NotificationSetListRequest,
} from "@atrium-ui/react-api-omv/generated";
import { isComputerName, parseAddress } from "../network/ip.ts";

export type MailTls = EmailNotificationSettings["tls"];

/** OMV's encryption modes, in its own form's order. */
export const MAIL_TLS = [
  "none",
  "ssl",
  "starttls",
  "auto",
] as const satisfies readonly MailTls[];

export interface MailDraft {
  enable: boolean;
  server: string;
  /** As typed; checked for 1 to 65535. */
  port: string;
  tls: MailTls;
  sender: string;
  primaryemail: string;
  secondaryemail: string;
  authenable: boolean;
  username: string;
  /** The stored password is to be replaced by a new one ("Change the password"). */
  newPassword: boolean;
}

export type MailField =
  | "enable"
  | "server"
  | "port"
  | "tls"
  | "sender"
  | "primaryemail"
  | "secondaryemail"
  | "authenable"
  | "username"
  | "password";

export const toMailDraft = (stored: EmailNotificationSettings): MailDraft => ({
  enable: stored.enable,
  server: stored.server,
  port: String(stored.port),
  tls: stored.tls,
  sender: stored.sender,
  primaryemail: stored.primaryemail,
  secondaryemail: stored.secondaryemail,
  authenable: stored.authenable,
  username: stored.username,
  newPassword: false,
});

const FIELDS = [
  "enable",
  "server",
  "port",
  "tls",
  "sender",
  "primaryemail",
  "secondaryemail",
  "authenable",
  "username",
] as const satisfies readonly Exclude<MailField, "password">[];

/** The fields that differ from the stored ones, in the page's order. */
export function mailChanges(
  stored: EmailNotificationSettings,
  draft: MailDraft,
): MailField[] {
  const was = toMailDraft(stored);
  const changed: MailField[] = FIELDS.filter((field) =>
    field === "port"
      ? Number(was.port) !== Number(draft.port.trim()) ||
        draft.port.trim() === ""
      : field === "enable" || field === "authenable" || field === "tls"
        ? was[field] !== draft[field]
        : was[field] !== draft[field].trim(),
  );
  if (draft.authenable && draft.newPassword) {
    changed.push("password");
  }
  return changed;
}

/**
 * What the save asks for: nothing while sign-in is off; the stored password typed again; or a password
 * (none is stored, or the reader chose to change it).
 */
export type PasswordAsk = "none" | "again" | "new";

export function passwordAsk(
  stored: EmailNotificationSettings,
  draft: MailDraft,
): PasswordAsk {
  if (!draft.authenable) {
    return "none";
  }
  return stored.password === true && !draft.newPassword ? "again" : "new";
}

/**
 * An e-mail address as the contract accepts it (schemas/Email.yaml): a subset of what OMV accepts,
 * so a save never sends an address OMV refuses.
 */
const EMAIL =
  /^(?=[^@]{1,64}@)[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/u;

export const isEmail = (text: string): boolean =>
  text.length <= 254 && EMAIL.test(text);

const PORT = /^[1-9][0-9]{0,4}$/u;

export type MailProblemField =
  | "server"
  | "port"
  | "sender"
  | "primaryemail"
  | "secondaryemail"
  | "username"
  | "password";

export interface MailProblem {
  field: MailProblemField;
  code:
    | "system.notifications.problem.server"
    | "system.notifications.problem.serverBad"
    | "system.notifications.problem.port"
    | "system.notifications.problem.sender"
    | "system.notifications.problem.primaryemail"
    | "system.notifications.problem.emailBad"
    | "system.notifications.problem.username"
    | "system.notifications.problem.password"
    | "system.notifications.problem.passwordAgain";
}

/**
 * What stops a save. As OMV's own form: with mail on, the server, the sender and the recipient are
 * needed; with sign-in on, the user name and the password.
 */
export function mailProblems(
  draft: MailDraft,
  ask: PasswordAsk,
  typed: string,
): MailProblem[] {
  const problems: MailProblem[] = [];
  const server = draft.server.trim();
  if (draft.enable && server === "") {
    problems.push({
      field: "server",
      code: "system.notifications.problem.server",
    });
  } else if (
    server !== "" &&
    parseAddress(server) === null &&
    !isComputerName(server)
  ) {
    problems.push({
      field: "server",
      code: "system.notifications.problem.serverBad",
    });
  }
  const port = draft.port.trim();
  if (!PORT.test(port) || Number(port) > 65535) {
    problems.push({ field: "port", code: "system.notifications.problem.port" });
  }
  const address = (
    field: "sender" | "primaryemail" | "secondaryemail",
    needed: boolean,
  ) => {
    const text = draft[field].trim();
    if (needed && field !== "secondaryemail" && text === "") {
      problems.push({ field, code: `system.notifications.problem.${field}` });
    } else if (text !== "" && !isEmail(text)) {
      problems.push({ field, code: "system.notifications.problem.emailBad" });
    }
  };
  address("sender", draft.enable);
  address("primaryemail", draft.enable);
  address("secondaryemail", false);
  if (draft.authenable && draft.username.trim() === "") {
    problems.push({
      field: "username",
      code: "system.notifications.problem.username",
    });
  }
  if (ask !== "none" && typed === "") {
    problems.push({
      field: "password",
      code:
        ask === "again"
          ? "system.notifications.problem.passwordAgain"
          : "system.notifications.problem.password",
    });
  }
  return problems;
}

/**
 * EmailNotification.set: the settings read just now, with the fields the page changed replaced, and
 * the password typed for this request while sign-in is on (else empty). Null when the request needs a
 * password and none was typed: sign-in was turned on elsewhere since the page read the settings.
 */
export function mailRequest(
  now: EmailNotificationSettings,
  stored: EmailNotificationSettings,
  draft: MailDraft,
  typed: string,
): EmailNotificationSetRequest | null {
  const changed = new Set(mailChanges(stored, draft));
  const pick = <
    K extends
      "server" | "sender" | "primaryemail" | "secondaryemail" | "username",
  >(
    field: K,
  ): string => (changed.has(field) ? draft[field].trim() : now[field]);
  const authenable = changed.has("authenable")
    ? draft.authenable
    : now.authenable;
  if (authenable && typed === "") {
    return null;
  }
  return {
    enable: changed.has("enable") ? draft.enable : now.enable,
    server: pick("server"),
    port: changed.has("port") ? Number(draft.port.trim()) : now.port,
    tls: changed.has("tls") ? draft.tls : now.tls,
    sender: pick("sender"),
    primaryemail: pick("primaryemail"),
    secondaryemail: pick("secondaryemail"),
    authenable,
    username: pick("username"),
    password: authenable ? typed : "",
  };
}

/** The events as chosen here, by id; an event left out is as read. */
export type EventsDraft = Readonly<Record<string, boolean>>;

/** The events whose choice differs from the stored one, in the server's order. */
export const eventChanges = (
  stored: readonly NotificationEvent[],
  draft: EventsDraft,
): NotificationEvent[] =>
  stored.filter((e) => draft[e.id] !== undefined && draft[e.id] !== e.enable);

/**
 * Notification.setList: every event read just now, each with its UUID and id as read, and only the
 * events changed here set to their new choice. An event changed here that is gone now is left out.
 */
export function eventsRequest(
  now: readonly NotificationEvent[],
  stored: readonly NotificationEvent[],
  draft: EventsDraft,
): NotificationSetListRequest {
  const changed = new Map(
    eventChanges(stored, draft).map((e) => [e.id, draft[e.id] ?? e.enable]),
  );
  return now.map((e) => ({
    uuid: e.uuid,
    id: e.id,
    enable: changed.get(e.id) ?? e.enable,
  }));
}

/** An event with the words shown for it: its title, less the part it is under. */
export interface ShownEvent {
  event: NotificationEvent;
  title: string;
}

/**
 * What a group shows, in the server's order: an event by itself, or a part of the group with its
 * events under it. OMV writes a part into the title ("Monitoring - Processes"); the interface shows
 * it as a heading over "Processes" instead (style guide 10: no dash between words).
 */
export type EventEntry =
  | ({ kind: "event" } & ShownEvent)
  | { kind: "part"; part: string; events: ShownEvent[] };

export interface EventGroup {
  /** The group's name as the server translated it. */
  type: string;
  events: NotificationEvent[];
  entries: EventEntry[];
}

/** "Monitoring - Processes" as its part and its own words; null for a title with no part. */
export function eventTitleParts(
  title: string,
): { part: string; title: string } | null {
  const found = /^(.+?)\s+[-–]\s+(.+)$/u.exec(title.trim());
  return found === null
    ? null
    : { part: found[1] ?? "", title: found[2] ?? "" };
}

/**
 * The events by group, each group where its first event is in the server's order; inside a group,
 * the events whose titles name the same part stand together under it, where the first of them is.
 */
export function eventGroups(
  events: readonly NotificationEvent[],
): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const event of events) {
    const group = groups.get(event.type) ?? {
      type: event.type,
      events: [],
      entries: [],
    };
    group.events.push(event);
    const split = eventTitleParts(event.title);
    if (split === null) {
      group.entries.push({ kind: "event", event, title: event.title });
    } else {
      const part = group.entries.find(
        (e): e is Extract<EventEntry, { kind: "part" }> =>
          e.kind === "part" && e.part === split.part,
      );
      if (part === undefined) {
        group.entries.push({
          kind: "part",
          part: split.part,
          events: [{ event, title: split.title }],
        });
      } else {
        part.events.push({ event, title: split.title });
      }
    }
    groups.set(event.type, group);
  }
  return [...groups.values()];
}

/** Why "Send a test message" is unavailable now, or null when it is available. */
export type TestBlock = "changes" | "off" | "incomplete" | "notApplied";

export function testBlock(
  stored: EmailNotificationSettings,
  unsaved: boolean,
  pending: readonly string[],
): TestBlock | null {
  if (unsaved) {
    return "changes";
  }
  if (!stored.enable) {
    return "off";
  }
  if (
    stored.server.trim() === "" ||
    stored.sender.trim() === "" ||
    stored.primaryemail.trim() === ""
  ) {
    return "incomplete";
  }
  if (pending.includes("postfix")) {
    return "notApplied";
  }
  return null;
}
