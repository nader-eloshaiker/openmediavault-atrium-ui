// SPDX-License-Identifier: GPL-3.0-or-later
// System > Certificates (docs/design/redesign-system.md 7) through the whole app on the mock: the list
// and its answer, nothing written on opening, a self-signed certificate created with exactly the
// fields OMV takes, an unused certificate deleted after its name is typed, the one in use offered no
// delete with the reason beside it, an SSH key created, an import whose private key appears in no
// rendered text, cache or store afterwards, and the "only administrators" page for a normal user.
import { CONTRACT_EXAMPLES } from "@atrium-ui/react-api-omv/examples";
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { storageSnapshot } from "../../stores/storageSnapshot.ts";
import { systemSession } from "../../system/systemSession.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 5000 };

const WRITES = [
  "CertificateMgmt.create",
  "CertificateMgmt.set",
  "CertificateMgmt.delete",
  "CertificateMgmt.createSsh",
  "CertificateMgmt.setSsh",
  "CertificateMgmt.deleteSsh",
];

async function certificatesPage(
  scenario: "admin" | "httpsOn" = "admin",
  answers: Answers = {},
) {
  const view = await renderApp({
    scenario,
    answers,
    signedIn: true,
    path: "/system/certificate",
  });
  await screen.findByRole("heading", { name: "Certificates" }, LONG);
  await screen.findByRole("list", { name: "HTTPS certificates" }, LONG);
  return view;
}

const paramsOf = (call: string) =>
  seenCalls.filter((c) => c.call === call).map((c) => c.params);

const list = () => screen.getByRole("list", { name: "HTTPS certificates" });

describe("Certificates", () => {
  it("lists the certificates under the answer, and writes nothing on opening", async () => {
    await certificatesPage();
    const answer = screen
      .getAllByRole("status")
      .find((s) => s.textContent.includes("HTTPS certificates and"));
    expect(answer).toHaveTextContent("3 HTTPS certificates and 1 SSH key");
    // The certificate imported from the old NAS ended in 2025.
    expect(answer).toHaveTextContent(/certificates? (has|have) expired/u);
    for (const name of ["nas.example.org", "files.example.org", "192.0.2.10"]) {
      expect(
        within(list()).getByRole("button", {
          name: (accessible) => accessible.startsWith(name),
        }),
      ).toBeVisible();
    }
    expect(within(list()).getByText("Imported from the old NAS")).toBeVisible();
    expect(within(list()).getByText(/^Expired on /u)).toBeVisible();
    for (const write of WRITES) {
      expect(callNames()).not.toContain(write);
    }
  });

  it("creates a self-signed certificate with only the fields OMV takes, marked not applied", async () => {
    const { user } = await certificatesPage();
    await user.click(
      screen.getByRole("button", { name: "Create a certificate…" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Create a self-signed certificate",
    });
    const cn = within(dialog).getByRole("textbox", { name: "Common name" });
    // The NAS's host name is filled in.
    expect(cn).toHaveValue("nas");
    await user.clear(cn);
    await user.type(cn, "nas.example.org");
    await user.type(
      within(dialog).getByRole("textbox", { name: "Country" }),
      "de",
    );
    await user.click(within(dialog).getByRole("radio", { name: "2 years" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Create the certificate" }),
    );
    expect(
      await screen.findByText(
        "Certificate created. Apply the changes to use it.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("CertificateMgmt.create")).toEqual([
      {
        size: 4096,
        days: 730,
        c: "DE",
        st: "",
        l: "",
        o: "",
        ou: "",
        cn: "nas.example.org",
        email: "",
      },
    ]);
    expect(
      screen.queryByRole("dialog", {
        name: "Create a self-signed certificate",
      }),
    ).toBeNull();
    // The new row is read back and waits for Apply.
    await waitFor(
      () => expect(within(list()).getAllByRole("listitem")).toHaveLength(4),
      LONG,
    );
    expect(
      await within(list()).findByText("Not applied yet", {}, LONG),
    ).toBeVisible();
  });

  it("deletes an unused certificate after its name is typed, naming it and what is lost", async () => {
    const { user } = await certificatesPage();
    await user.click(
      screen.getByRole("button", { name: "Delete files.example.org" }),
    );
    const confirm = await screen.findByRole("alertdialog", {
      name: "Delete the certificate files.example.org?",
    });
    expect(confirm).toHaveTextContent("Its private key is deleted with it.");
    const go = within(confirm).getByRole("button", {
      name: "Delete the certificate",
    });
    expect(go).toHaveAttribute("aria-disabled", "true");
    await user.type(within(confirm).getByRole("textbox"), "files.example.org");
    await user.click(go);
    expect(
      await screen.findByText(
        "Certificate deleted. Apply the changes to remove it from the system.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    // Only a UUID the list returned is deleted.
    expect(paramsOf("CertificateMgmt.delete")).toEqual([
      { uuid: "00000000-0000-4000-8000-000000000004" },
    ]);
    await waitFor(
      () => expect(within(list()).queryByText("files.example.org")).toBeNull(),
      LONG,
    );
  });

  it("offers no delete for the certificate the web interface uses, and says why", async () => {
    const { user } = await certificatesPage("httpsOn");
    const row = within(list())
      .getByRole("button", { name: /^nas\.example\.org/u })
      .closest("li");
    expect(row).not.toBeNull();
    expect(
      within(row as HTMLElement).getByText("Used by the web interface"),
    ).toBeVisible();
    const remove = within(row as HTMLElement).getByRole("button", {
      name: "Delete nas.example.org",
    });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(remove).toHaveAccessibleDescription("Used by the web interface");
    await user.click(remove);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(callNames()).not.toContain("CertificateMgmt.delete");
  });

  it("creates an SSH key, and shows the key an Rsync job uses as in use", async () => {
    const { user } = await certificatesPage();
    await user.click(screen.getByRole("button", { name: "SSH keys" }));
    const keys = await screen.findByRole("list", { name: "SSH keys" }, LONG);
    expect(
      await within(keys).findByText("Used by an Rsync job", {}, LONG),
    ).toBeVisible();
    expect(
      within(keys).getByRole("button", { name: "Delete example-key" }),
    ).toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("button", { name: "Create a key…" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Create an SSH key",
    });
    expect(
      within(dialog).getByRole("radio", { name: "Ed25519" }),
    ).toBeChecked();
    await user.type(
      within(dialog).getByRole("textbox", { name: "Tags" }),
      "backup-key",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Create the key" }),
    );
    expect(
      await screen.findByText(
        "SSH key created. Apply the changes to use it.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("CertificateMgmt.createSsh")).toEqual([
      { type: "ed25519", comment: "backup-key" },
    ]);
    expect(
      await within(keys).findByRole("button", { name: /^backup-key/u }, LONG),
    ).toBeVisible();
    expect(within(keys).getByText("Not applied yet")).toBeVisible();
  });

  it("offers the key types of OMV 8.8.4 and later on such a server, P-384 first", async () => {
    const { user } = await certificatesPage("admin", {
      systemGetInformation: {
        status: 200,
        value: {
          ...CONTRACT_EXAMPLES.systemGetInformation.admin.value,
          version: "8.9.4-1 (Synchrony)",
        },
      },
    });
    await user.click(screen.getByRole("button", { name: "SSH keys" }));
    await screen.findByRole("list", { name: "SSH keys" }, LONG);
    await user.click(screen.getByRole("button", { name: "Create a key…" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Create an SSH key",
    });
    expect(within(dialog).getAllByRole("radio")).toEqual(
      ["ECDSA P-384", "ECDSA P-521", "RSA 3072", "RSA 4096"].map((name) =>
        within(dialog).getByRole("radio", { name }),
      ),
    );
    expect(
      within(dialog).getByRole("radio", { name: "ECDSA P-384" }),
    ).toBeChecked();
    expect(within(dialog).queryByRole("radio", { name: "Ed25519" })).toBeNull();
    await user.click(within(dialog).getByRole("radio", { name: "RSA 4096" }));
    await user.click(
      within(dialog).getByRole("button", { name: "Create the key" }),
    );
    await waitFor(() =>
      expect(paramsOf("CertificateMgmt.createSsh")).toEqual([
        { type: "rsa-4096", comment: "" },
      ]),
    );
  });

  it("imports a certificate, and its private key stays in no text, cache or store afterwards", async () => {
    const { app, user } = await certificatesPage();
    const KEY_BODY =
      "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7EXAMPLE";
    const KEY = `-----BEGIN PRIVATE KEY-----\n${KEY_BODY}\n-----END PRIVATE KEY-----\n`;
    const CERTIFICATE =
      "-----BEGIN CERTIFICATE-----\nMIIB...example...\n-----END CERTIFICATE-----";

    await user.click(
      screen.getByRole("button", { name: "Import a certificate…" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Import a certificate",
    });
    await user.click(
      within(dialog).getByRole("textbox", { name: "Certificate" }),
    );
    await user.paste(CERTIFICATE);
    await user.upload(
      within(dialog).getByLabelText("File of the private key"),
      new File([KEY], "server.key", { type: "application/x-pem-file" }),
    );
    expect(
      await within(dialog).findByText("From the file server.key"),
    ).toBeVisible();
    // The key itself is never shown.
    expect(dialog.textContent).not.toContain(KEY_BODY);
    await user.type(
      within(dialog).getByRole("textbox", { name: "Tags" }),
      "From the authority",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Import the certificate" }),
    );
    expect(
      await screen.findByText(
        "Certificate imported. Apply the changes to use it.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(paramsOf("CertificateMgmt.set")).toEqual([
      {
        uuid: "fa4b1c66-ef79-11e5-87a0-0002b3a176b4",
        certificate: CERTIFICATE,
        privatekey: KEY.trim(),
        comment: "From the authority",
      },
    ]);
    await within(list()).findByText("From the authority", {}, LONG);

    // Nothing keeps a private key: not the page, the query or mutation caches, the session's memory
    // or the browser's storage. The mock's reply carried one; the transport removed it.
    await waitFor(() =>
      expect(app.queryClient.getMutationCache().getAll()).toHaveLength(0),
    );
    const kept = JSON.stringify([
      document.body.textContent,
      app.queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
      systemSession.getState(),
      storageSnapshot(),
    ]);
    expect(kept).not.toContain(KEY_BODY);
    expect(kept).not.toContain("PRIVATE KEY");
  });

  it("a normal user gets the only-administrators page, and no certificate read", async () => {
    await renderApp({
      scenario: "user",
      signedIn: true,
      path: "/system/certificate",
    });
    expect(
      await screen.findByText(
        "Only administrators can open this page.",
        {},
        LONG,
      ),
    ).toBeInTheDocument();
    expect(callNames().filter((c) => c.startsWith("CertificateMgmt."))).toEqual(
      [],
    );
  });
});
