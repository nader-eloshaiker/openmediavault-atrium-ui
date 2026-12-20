// SPDX-License-Identifier: GPL-3.0-or-later
import type { SslCertificate } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import {
  certificateName,
  certificatesAnswer,
  certificateTags,
  commonName,
  createProblems,
  createRequest,
  importProblems,
  importRequest,
  newCreateDraft,
  omvVersion,
  restorePemLines,
  shortKey,
  sshImportProblems,
  sshImportRequest,
  sshKeyTypes,
  sshTagsRequest,
  sshUse,
  sslUse,
  validityOf,
} from "./certificateModel.ts";

const DAY = 86_400;
const NOW_S = 1_800_000_000;
const NOW = NOW_S * 1000;

const certificate = (over: Partial<SslCertificate> = {}): SslCertificate => ({
  uuid: "00000000-0000-4000-8000-000000000001",
  certificate: "-----BEGIN CERTIFICATE-----\nx\n-----END CERTIFICATE-----",
  comment: "",
  name: "/C=DE/O=Example/CN=nas.example.org",
  validfrom: NOW_S - 100 * DAY,
  validto: NOW_S + 265 * DAY,
  _used: false,
  ...over,
});

describe("certificate names", () => {
  it.each([
    ["/C=DE/O=Example/CN=nas.example.org", "nas.example.org"],
    ["/CN=192.0.2.10", "192.0.2.10"],
    ["/CN=a/CN=b.example.org", "b.example.org"],
    ["/C=DE/O=Example", ""],
    ["", ""],
  ])("reads the common name of %j", (subject, cn) => {
    expect(commonName(subject)).toBe(cn);
  });

  it("names a certificate by its common name, then its tags, else nothing", () => {
    expect(certificateName(certificate())).toBe("nas.example.org");
    expect(certificateName(certificate({ name: "", comment: " Old " }))).toBe(
      "Old",
    );
    expect(certificateName(certificate({ name: "", comment: "" }))).toBeNull();
  });

  it("shows the tags only when they say more than the name", () => {
    expect(
      certificateTags(certificate({ comment: "From the authority" })),
    ).toBe("From the authority");
    // OMV's own description of a certificate it made is its subject.
    expect(
      certificateTags(certificate({ comment: "/C=DE/CN=nas.example.org" })),
    ).toBe("");
    expect(certificateTags(certificate({ comment: "nas.example.org" }))).toBe(
      "",
    );
  });
});

describe("validity", () => {
  it.each([
    [{}, "valid"],
    [{ validto: NOW_S + 30 * DAY }, "soon"],
    [{ validto: NOW_S + 31 * DAY }, "valid"],
    [{ validto: NOW_S }, "expired"],
    [{ validfrom: NOW_S + DAY }, "notYet"],
    // A certificate made a moment ago on a NAS whose clock runs a little ahead has started.
    [{ validfrom: NOW_S + 60 }, "valid"],
    [{ validfrom: 0, validto: 0 }, "unknown"],
  ] as const)("%j is %s", (over, kind) => {
    expect(validityOf(certificate(over), NOW).kind).toBe(kind);
  });

  it("says how much of the validity has passed", () => {
    const v = validityOf(
      certificate({ validfrom: NOW_S - 50 * DAY, validto: NOW_S + 150 * DAY }),
      NOW,
    );
    expect(v).toMatchObject({ kind: "valid", passed: 0.25, daysLeft: 150 });
  });

  it("answers with the worst: expired, then ending soon, then all valid", () => {
    expect(certificatesAnswer([], NOW).status).toBe("unknown");
    expect(certificatesAnswer([certificate()], NOW)).toEqual({
      status: "ok",
      expired: 0,
      soon: 0,
    });
    expect(
      certificatesAnswer(
        [certificate({ validto: NOW_S + DAY }), certificate()],
        NOW,
      ),
    ).toEqual({ status: "warning", expired: 0, soon: 1 });
    expect(
      certificatesAnswer(
        [
          certificate({ validto: NOW_S + DAY }),
          certificate({ validto: NOW_S - DAY }),
        ],
        NOW,
      ),
    ).toEqual({ status: "critical", expired: 1, soon: 1 });
  });
});

describe("what uses a certificate or key", () => {
  it("names the web interface when its setting refers to the certificate", () => {
    const used = certificate({ _used: true });
    expect(sslUse(used, used.uuid)).toBe("web");
    expect(sslUse(used, "")).toBe("other");
    expect(sslUse(certificate(), certificate().uuid)).toBeNull();
  });

  it("counts the Rsync jobs that use a key", () => {
    const key = {
      uuid: "00000000-0000-4000-8000-000000000012",
      publickey: "ssh-ed25519 AAAA",
      comment: "",
      _used: true,
    };
    expect(
      sshUse(key, [
        { sshcertificateref: key.uuid },
        { sshcertificateref: "" },
        { sshcertificateref: key.uuid },
      ]),
    ).toEqual({ kind: "jobs", count: 2 });
    expect(sshUse(key, [])).toEqual({ kind: "other" });
    expect(sshUse(key, undefined)).toEqual({ kind: "other" });
    expect(sshUse({ ...key, _used: false }, [])).toBeNull();
  });

  it("shortens a public key to its type and the end of the key", () => {
    expect(
      shortKey(
        "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl example-key",
      ),
    ).toBe("ssh-ed25519 …C9okWi0dh2l9GKJl");
    expect(shortKey("ssh-rsa AAAAB3")).toBe("ssh-rsa AAAAB3");
  });
});

describe("PEM text", () => {
  const body = "A".repeat(100);

  it("puts back the line breaks a password field drops", () => {
    expect(
      restorePemLines(
        `-----BEGIN PRIVATE KEY-----${body}-----END PRIVATE KEY-----`,
      ),
    ).toBe(
      `-----BEGIN PRIVATE KEY-----\n${"A".repeat(64)}\n${"A".repeat(36)}\n-----END PRIVATE KEY-----`,
    );
  });

  it("writes OpenSSH's own form in lines of 70", () => {
    expect(
      restorePemLines(
        `-----BEGIN OPENSSH PRIVATE KEY----- ${body} -----END OPENSSH PRIVATE KEY-----`,
      ).split("\n")[1],
    ).toHaveLength(70);
  });

  it("leaves text with line breaks, or that is not one block, as it is but trimmed", () => {
    const text =
      "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----";
    expect(restorePemLines(`\r\n${text.replace(/\n/gu, "\r\n")}\r\n`)).toBe(
      text,
    );
    expect(restorePemLines("  not a key ")).toBe("not a key");
  });
});

describe("a self-signed certificate", () => {
  it("sends the nine fields OMV requires, the optional ones empty", () => {
    expect(
      createRequest({ ...newCreateDraft(" nas.example.org "), c: "DE" }),
    ).toEqual({
      size: 4096,
      days: 365,
      c: "DE",
      st: "",
      l: "",
      o: "",
      ou: "",
      cn: "nas.example.org",
      email: "",
    });
  });

  it("refuses what OMV or the contract refuses", () => {
    const draft = newCreateDraft("");
    expect(createProblems(draft)).toEqual([{ field: "cn", code: "empty" }]);
    expect(
      createProblems({
        ...draft,
        cn: "x".repeat(65),
        c: "de",
        o: "o".repeat(65),
        email: "not an address",
      }),
    ).toEqual([
      { field: "cn", code: "tooLong" },
      { field: "c", code: "country" },
      { field: "o", code: "tooLong" },
      { field: "email", code: "email" },
    ]);
    expect(createRequest(draft)).toBeNull();
  });
});

describe("an import", () => {
  const CERT = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
  const KEY = "-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----";

  it("sends the placeholder UUID, the certificate, its key and the tags", () => {
    expect(
      importRequest({
        certificate: `${CERT}\r\n`,
        privatekey: `${KEY}\n`,
        comment: " Tags ",
      }),
    ).toEqual({
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      certificate: CERT,
      privatekey: KEY,
      comment: "Tags",
    });
  });

  it("asks for both halves in PEM form", () => {
    expect(
      importProblems({ certificate: "", privatekey: "", comment: "a\nb" }),
    ).toEqual([
      { field: "certificate", code: "empty" },
      { field: "privatekey", code: "empty" },
      { field: "comment", code: "line" },
    ]);
    expect(
      importProblems({ certificate: KEY, privatekey: CERT, comment: "" }),
    ).toEqual([
      { field: "certificate", code: "notPem" },
      { field: "privatekey", code: "notPem" },
    ]);
  });
});

describe("SSH keys", () => {
  const PUBLIC = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEXAMPLE backup";
  const PRIVATE =
    "-----BEGIN OPENSSH PRIVATE KEY-----\nb3Bl\n-----END OPENSSH PRIVATE KEY-----";

  it("imports both halves with the placeholder UUID", () => {
    expect(
      sshImportRequest({ publickey: PUBLIC, privatekey: PRIVATE, comment: "" }),
    ).toEqual({
      uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
      publickey: PUBLIC,
      privatekey: PRIVATE,
      comment: "",
    });
  });

  it("refuses a key that is not in OpenSSH or PEM form", () => {
    expect(
      sshImportProblems({
        publickey: "ecdsa-sha2-nistp256 AAAA",
        privatekey: "-----BEGIN PRIVATE KEY-----\nx\n-----END PRIVATE KEY-----",
        comment: "",
      }),
    ).toEqual([
      { field: "publickey", code: "notKey" },
      { field: "privatekey", code: "notKey" },
    ]);
  });

  it("changes only the tags of a stored key, and sends no private half", () => {
    expect(
      sshTagsRequest(
        {
          uuid: "00000000-0000-4000-8000-000000000012",
          publickey: PUBLIC,
          comment: "old",
        },
        " new ",
      ),
    ).toEqual({
      uuid: "00000000-0000-4000-8000-000000000012",
      publickey: PUBLIC,
      comment: "new",
    });
  });
});

describe("SSH key types by OMV version (8.8.4 changed them)", () => {
  it("reads the version from System.getInformation's text", () => {
    expect(omvVersion("8.9.4-1 (Synchrony)")).toEqual([8, 9, 4]);
    expect(omvVersion(undefined)).toBeNull();
    expect(omvVersion("unknown")).toBeNull();
  });

  it("offers Ed25519 and RSA before 8.8.4, the sized types from 8.8.4, and the newer set when unknown", () => {
    expect(sshKeyTypes([8, 6, 1])).toEqual(["ed25519", "rsa"]);
    expect(sshKeyTypes([8, 8, 3])).toEqual(["ed25519", "rsa"]);
    const sized = ["ecdsa-384", "ecdsa-521", "rsa-3072", "rsa-4096"];
    expect(sshKeyTypes([8, 8, 4])).toEqual(sized);
    expect(sshKeyTypes([9, 0, 0])).toEqual(sized);
    expect(sshKeyTypes(null)).toEqual(sized);
  });

  it("imports ECDSA keys, public and private", () => {
    expect(
      sshImportProblems({
        publickey:
          "ecdsa-sha2-nistp384 AAAAE2VjZHNhLXNoYTItbmlzdHAzODQAAAAIbmlzdHAzODQ= backup",
        privatekey:
          "-----BEGIN EC PRIVATE KEY-----\nMIGkAgEBBDBEXAMPLE\n-----END EC PRIVATE KEY-----",
        comment: "",
      }),
    ).toEqual([]);
  });
});
