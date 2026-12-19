// SPDX-License-Identifier: GPL-3.0-or-later
// The Notifications page's model (docs/design/redesign-system.md 6): changes, when the password is
// asked for, the checks, the two read-change-write requests and when the test message is available.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type {
  EmailNotificationSettings,
  NotificationEvent,
} from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  eventChanges,
  eventGroups,
  eventsRequest,
  eventTitleParts,
  isEmail,
  mailChanges,
  mailProblems,
  mailRequest,
  passwordAsk,
  testBlock,
  toMailDraft,
} from "./mailModel.ts";

/** The configured example as the transport hands it on: the password as whether one is stored. */
const STORED: EmailNotificationSettings = {
  ...CONTRACT_EXAMPLES.emailNotificationGet.configured.value,
  password: true,
};
const NOT_CONFIGURED: EmailNotificationSettings = {
  ...CONTRACT_EXAMPLES.emailNotificationGet.notConfigured.value,
  password: false,
};
const EVENTS: NotificationEvent[] =
  CONTRACT_EXAMPLES.notificationGetList.configured.value.map((e) => ({
    ...e,
  }));

describe("mailChanges", () => {
  it("is empty as read, and names each changed field in the page's order", () => {
    expect(mailChanges(STORED, toMailDraft(STORED))).toEqual([]);
    expect(
      mailChanges(STORED, {
        ...toMailDraft(STORED),
        secondaryemail: "ops@example.com",
        port: "465",
        tls: "ssl",
      }),
    ).toEqual(["port", "tls", "secondaryemail"]);
  });

  it("does not count spaces round a field or a port written another way", () => {
    expect(
      mailChanges(STORED, {
        ...toMailDraft(STORED),
        server: " smtp.example.com ",
        port: "0587",
      }),
    ).toEqual([]);
  });

  it("counts a new password only while sign-in stays on", () => {
    const draft = { ...toMailDraft(STORED), newPassword: true };
    expect(mailChanges(STORED, draft)).toEqual(["password"]);
    expect(mailChanges(STORED, { ...draft, authenable: false })).toEqual([
      "authenable",
    ]);
  });
});

describe("passwordAsk", () => {
  it.each([
    ["sign-in off", NOT_CONFIGURED, {}, "none"],
    ["a stored password", STORED, {}, "again"],
    ["a stored password to change", STORED, { newPassword: true }, "new"],
    [
      "sign-in turned on, none stored",
      NOT_CONFIGURED,
      { authenable: true },
      "new",
    ],
    ["sign-in turned off", STORED, { authenable: false }, "none"],
  ] as const)("%s: %s", (_name, stored, change, ask) => {
    expect(passwordAsk(stored, { ...toMailDraft(stored), ...change })).toBe(
      ask,
    );
  });
});

describe("mailProblems", () => {
  it("needs the server, sender and recipient while mail is on, as OMV's form does", () => {
    const draft = { ...toMailDraft(NOT_CONFIGURED), enable: true };
    expect(mailProblems(draft, "none", "").map((p) => p.code)).toEqual([
      "system.notifications.problem.server",
      "system.notifications.problem.sender",
      "system.notifications.problem.primaryemail",
    ]);
    expect(mailProblems(toMailDraft(NOT_CONFIGURED), "none", "")).toEqual([]);
  });

  it("refuses a bad server, port or address, and a second address only when written", () => {
    const draft = {
      ...toMailDraft(STORED),
      server: "smtp example",
      port: "70000",
      sender: "nas",
      secondaryemail: "ops@",
    };
    expect(mailProblems(draft, "again", "pw").map((p) => p.field)).toEqual([
      "server",
      "port",
      "sender",
      "secondaryemail",
    ]);
    expect(
      mailProblems(
        { ...toMailDraft(STORED), server: "192.0.2.25" },
        "again",
        "pw",
      ),
    ).toEqual([]);
  });

  it("needs the user name and the password while sign-in is on", () => {
    const draft = { ...toMailDraft(STORED), username: " " };
    expect(mailProblems(draft, "again", "").map((p) => p.code)).toEqual([
      "system.notifications.problem.username",
      "system.notifications.problem.passwordAgain",
    ]);
    expect(
      mailProblems(toMailDraft(STORED), "new", "").map((p) => p.code),
    ).toEqual(["system.notifications.problem.password"]);
  });

  it("checks addresses as the contract does", () => {
    expect(isEmail("admin@example.org")).toBe(true);
    expect(isEmail("a.b+c@mail.example.org")).toBe(true);
    expect(isEmail("admin@localhost")).toBe(false);
    expect(isEmail("admin example.org")).toBe(false);
  });
});

describe("mailRequest", () => {
  it("sends all ten fields: the ones read now, the changed ones replaced, and the password typed", () => {
    const now = { ...STORED, sender: "other@example.com" };
    const draft = { ...toMailDraft(STORED), secondaryemail: "ops@example.com" };
    expect(mailRequest(now, STORED, draft, "typed")).toEqual({
      enable: true,
      server: "smtp.example.com",
      port: 587,
      tls: "starttls",
      sender: "other@example.com",
      primaryemail: "admin@example.com",
      secondaryemail: "ops@example.com",
      authenable: true,
      username: "example-smtp-user",
      password: "typed",
    });
  });

  it("sends an empty password with sign-in off, whatever was typed", () => {
    const draft = { ...toMailDraft(STORED), authenable: false };
    expect(mailRequest(STORED, STORED, draft, "typed")).toMatchObject({
      authenable: false,
      password: "",
    });
  });

  it("refuses when sign-in is on now and nothing was typed", () => {
    const now = { ...NOT_CONFIGURED, authenable: true };
    const draft = { ...toMailDraft(NOT_CONFIGURED), secondaryemail: "a@b.org" };
    expect(mailRequest(now, NOT_CONFIGURED, draft, "")).toBeNull();
  });
});

describe("the events", () => {
  it("counts only the events whose choice differs", () => {
    expect(
      eventChanges(EVENTS, { apt: true, monitloadavg: true }).map((e) => e.id),
    ).toEqual(["monitloadavg"]);
  });

  it("sends every event read now, each with its UUID, and only the changed ones replaced", () => {
    const now = EVENTS.map((e) =>
      e.id === "misc" ? { ...e, enable: false } : e,
    );
    const request = eventsRequest(now, EVENTS, { monitloadavg: true });
    expect(request).toHaveLength(EVENTS.length);
    expect(request.find((e) => e.id === "misc")?.enable).toBe(false);
    expect(request.find((e) => e.id === "monitloadavg")).toEqual({
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      id: "monitloadavg",
      enable: true,
    });
  });

  it("groups them as the server orders them", () => {
    expect(eventGroups(EVENTS).map((g) => [g.type, g.events.length])).toEqual([
      ["System", 6],
      ["General", 1],
      ["Storage", 2],
    ]);
  });

  it("puts the events of one part under it, without the dash", () => {
    const system = eventGroups(EVENTS).find((g) => g.type === "System");
    expect(
      system?.entries.map((e) =>
        e.kind === "event"
          ? e.title
          : [e.part, e.events.map((shown) => shown.title)],
      ),
    ).toEqual([
      "Authentication",
      "Update management",
      [
        "Monitoring",
        ["Processes", "Load average", "CPU usage", "Memory usage"],
      ],
    ]);
    expect(eventTitleParts("S.M.A.R.T.")).toBeNull();
    expect(eventTitleParts("Monitoring - File systems")).toEqual({
      part: "Monitoring",
      title: "File systems",
    });
  });
});

describe("testBlock", () => {
  it("is available only with nothing unsaved, mail on and set up, and postfix applied", () => {
    expect(testBlock(STORED, false, [])).toBeNull();
    expect(testBlock(STORED, true, [])).toBe("changes");
    expect(testBlock(NOT_CONFIGURED, false, [])).toBe("off");
    expect(testBlock({ ...STORED, sender: "" }, false, [])).toBe("incomplete");
    expect(testBlock(STORED, false, ["monit", "postfix"])).toBe("notApplied");
    expect(testBlock(STORED, false, ["monit"])).toBeNull();
  });
});
