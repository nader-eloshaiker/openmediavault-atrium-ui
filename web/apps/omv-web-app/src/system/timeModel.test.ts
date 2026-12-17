// SPDX-License-Identifier: GPL-3.0-or-later
import type { TimeSettings } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  clockOffset,
  listOf,
  placeOf,
  timeChanges,
  timeProblems,
  timeRequest,
  toTimeDraft,
  zoneGroups,
} from "./timeModel.ts";

const STORED: TimeSettings = {
  date: {
    local: "Thu Dec 17 09:00:00 2026",
    ISO8601: "2026-12-17T09:00:00+00:00",
  },
  timezone: "Etc/UTC",
  ntpenable: true,
  ntptimeservers: "pool.ntp.org,pool1.ntp.org;pool2.ntp.org",
  ntpclients: "",
};

describe("the time servers as a list", () => {
  it("reads commas, semicolons and spaces alike", () => {
    expect(listOf(STORED.ntptimeservers)).toEqual([
      "pool.ntp.org",
      "pool1.ntp.org",
      "pool2.ntp.org",
    ]);
    expect(toTimeDraft(STORED).servers).toBe(
      "pool.ntp.org, pool1.ntp.org, pool2.ntp.org",
    );
  });

  it("is not a change when only the separators differ", () => {
    const draft = {
      ...toTimeDraft(STORED),
      servers: "pool.ntp.org pool1.ntp.org, pool2.ntp.org",
    };
    expect(timeChanges(STORED, draft)).toEqual([]);
  });
});

describe("timeChanges", () => {
  it("names each changed field in the page's order", () => {
    const draft = {
      ...toTimeDraft(STORED),
      timezone: "Europe/Berlin",
      clients: "192.0.2.0/24",
    };
    expect(timeChanges(STORED, draft)).toEqual(["timezone", "clients"]);
  });
});

describe("timeProblems", () => {
  it("needs a time server while time servers are on", () => {
    expect(
      timeProblems({ ...toTimeDraft(STORED), servers: " , " }).map(
        (p) => p.code,
      ),
    ).toEqual(["system.time.problem.serversNeeded"]);
    expect(
      timeProblems({ ...toTimeDraft(STORED), ntpenable: false, servers: "" }),
    ).toEqual([]);
  });

  it.each(["time.example.org", "192.0.2.10", "2001:db8::1"])(
    "accepts the server %s",
    (entry) => {
      expect(timeProblems({ ...toTimeDraft(STORED), servers: entry })).toEqual(
        [],
      );
    },
  );

  it.each(["time_server", "-bad.example.org", "time.example.org/24"])(
    "refuses the server %s",
    (entry) => {
      const draft = {
        ...toTimeDraft(STORED),
        servers: `pool.ntp.org, ${entry}`,
      };
      expect(timeProblems(draft).map((p) => p.field)).toContain("servers");
    },
  );

  it.each(["192.0.2.0/24", "2001:db8::/32", "laptop.example.org"])(
    "accepts the client %s",
    (entry) => {
      expect(timeProblems({ ...toTimeDraft(STORED), clients: entry })).toEqual(
        [],
      );
    },
  );

  it("refuses a client that is not a name, address or network", () => {
    expect(
      timeProblems({ ...toTimeDraft(STORED), clients: "192.0.2.0/24, a&b" }),
    ).toEqual([
      { field: "clients", code: "system.time.problem.clientBad", entry: "a&b" },
    ]);
  });
});

describe("timeRequest: read, change, write", () => {
  it("replaces only what the page changed, over the settings read just now", () => {
    const now = { ...STORED, ntpclients: "198.51.100.0/24" };
    const draft = { ...toTimeDraft(STORED), timezone: "Europe/Berlin" };
    expect(timeRequest(now, STORED, draft)).toEqual({
      timezone: "Europe/Berlin",
      ntpenable: true,
      ntptimeservers: STORED.ntptimeservers,
      ntpclients: "198.51.100.0/24",
    });
  });

  it("sends a changed list with commas, and an empty one as an empty string", () => {
    const draft = {
      ...toTimeDraft({ ...STORED, ntpclients: "192.0.2.0/24" }),
      servers: "a.example.org; b.example.org",
      clients: "",
    };
    expect(
      timeRequest(STORED, { ...STORED, ntpclients: "192.0.2.0/24" }, draft),
    ).toMatchObject({
      ntptimeservers: "a.example.org,b.example.org",
      ntpclients: "",
    });
  });
});

describe("the time zones", () => {
  it("are grouped by region, with the zones without one last", () => {
    const groups = zoneGroups([
      "UTC",
      "Europe/Berlin",
      "America/Argentina/Buenos_Aires",
      "Europe/London",
    ]);
    expect(groups.map((g) => g.region)).toEqual(["Europe", "America", ""]);
    expect(groups[0]?.zones.map((z) => z.place)).toEqual(["Berlin", "London"]);
  });

  it("read as a place", () => {
    expect(placeOf("America/Argentina/Buenos_Aires")).toBe(
      "Buenos Aires (Argentina)",
    );
    expect(placeOf("Etc/UTC")).toBe("UTC");
    expect(placeOf("GMT")).toBe("GMT");
  });
});

describe("clockOffset", () => {
  it("is how far the NAS's clock is ahead of this computer's", () => {
    expect(
      clockOffset(
        "2026-12-17T09:00:05+00:00",
        Date.parse("2026-12-17T09:00:00Z"),
      ),
    ).toBe(5000);
    expect(clockOffset("not a date", 0)).toBe(0);
  });
});
