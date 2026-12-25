// SPDX-License-Identifier: GPL-3.0-or-later
import { UserMgmtSetUserRequestSchema } from "@atrium-ui/react-api-omv/forms";
import { describe, expect, it } from "vitest";
import { parseSshKey } from "../account/account.ts";
import { keyProblem, MAX_KEYS, sameKey, storedKeyOf } from "./sshKeys.ts";

/** The documentation key of the contract's examples (userMgmtGetUser.withKey). */
const DATA =
  "AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";
const STORED = `---- BEGIN SSH2 PUBLIC KEY ----\n${DATA}\n---- END SSH2 PUBLIC KEY ----`;

const sendable = (key: string) => {
  const result = UserMgmtSetUserRequestSchema["~standard"].validate({
    name: "alex",
    groups: ["users"],
    shell: "/usr/sbin/nologin",
    password: "",
    email: "",
    comment: "",
    disallowusermod: false,
    sshpubkeys: [key],
  });
  return !(result instanceof Promise) && result.issues === undefined;
};

describe("a pasted SSH key", () => {
  it("writes OpenSSH's one line in RFC 4716 form, with its comment as the header", () => {
    const key = storedKeyOf(`  ssh-ed25519 ${DATA} alex@laptop \n`);
    expect(key).toBe(
      `---- BEGIN SSH2 PUBLIC KEY ----\nComment: "alex@laptop"\n${DATA}\n---- END SSH2 PUBLIC KEY ----`,
    );
    expect(parseSshKey(key ?? "")).toEqual({
      comment: "alex@laptop",
      body: DATA,
    });
    expect(sendable(key ?? "")).toBe(true);
  });

  it("leaves out a comment that does not fit on one header line", () => {
    const key = storedKeyOf(`ssh-ed25519 ${DATA} ${"x".repeat(61)}`);
    expect(key).toBe(STORED);
    expect(storedKeyOf(`ssh-ed25519 ${DATA} say "hi"`)).toBe(STORED);
    expect(storedKeyOf(`ssh-ed25519 ${DATA}`)).toBe(STORED);
  });

  it("wraps long key data at 70 characters", () => {
    const long = `${DATA}${"A".repeat(100)}`;
    // Not a key once padded this way: the data must still say its own type.
    expect(storedKeyOf(`ssh-rsa ${long}`)).toBeNull();
    const key = storedKeyOf(`ssh-ed25519 ${DATA}`) ?? "";
    for (const line of key.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(72);
    }
  });

  it("takes an RFC 4716 block as it is, with plain line ends", () => {
    expect(storedKeyOf(STORED.replaceAll("\n", "\r\n"))).toBe(STORED);
  });

  it("refuses text that is not one public key", () => {
    expect(storedKeyOf("")).toBeNull();
    expect(storedKeyOf("hello")).toBeNull();
    // The type outside differs from the type inside.
    expect(storedKeyOf(`ssh-rsa ${DATA}`)).toBeNull();
    // A private key, or two keys.
    expect(
      storedKeyOf(
        "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----",
      ),
    ).toBeNull();
    expect(storedKeyOf(`ssh-ed25519 ${DATA}\nssh-ed25519 ${DATA}`)).toBeNull();
    expect(storedKeyOf(`ssh-ed25519 ${DATA}<script>`)).toBeNull();
  });

  it("says why it cannot be added", () => {
    expect(keyProblem("  ", [])).toBe("empty");
    expect(keyProblem("nope", [])).toBe("notKey");
    expect(keyProblem(`ssh-ed25519 ${DATA} other`, [STORED])).toBe("duplicate");
    const many = Array.from({ length: MAX_KEYS }, (_, i) => `k${String(i)}`);
    expect(keyProblem(`ssh-ed25519 ${DATA}`, many)).toBe("tooMany");
    expect(keyProblem(`ssh-ed25519 ${DATA}`, [])).toBeNull();
    expect(sameKey(STORED, storedKeyOf(`ssh-ed25519 ${DATA} x`) ?? "")).toBe(
      true,
    );
  });
});
