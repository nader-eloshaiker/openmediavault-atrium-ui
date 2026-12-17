// SPDX-License-Identifier: GPL-3.0-or-later
// System > Certificates (docs/design/redesign-system.md 7), built in this interface; more specific than
// /$group/$item, so it wins. Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { CertificatesPage } from "../../../components/pages/CertificatesPage.tsx";

export const Route = createFileRoute("/_signedIn/system/certificate")({
  component: CertificatesPage,
});
