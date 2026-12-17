// SPDX-License-Identifier: GPL-3.0-or-later
// The Certificates page's writes (docs/design/redesign-system.md 7), each from one button press in a
// dialog or a confirmation. Every write goes to the pending band (the central dirty invalidation);
// this hook records it for the page's marks and reads the two lists again.
//
// Private keys (UI-6): an import sends one, and create, set, delete and their SSH forms get one back.
// The transport removes it from every reply before anything caches it (x-omv-omit). The request
// itself sits in the mutation cache while it runs, so each mutation here has no cache time and is
// reset as soon as it ends: no private key stays anywhere after the one write.
import {
  getCertificateMgmtGetListQueryKey,
  getCertificateMgmtGetSshListQueryKey,
  getCertificateMgmtGetSshQueryOptions,
  useCertificateMgmtCreate,
  useCertificateMgmtCreateSsh,
  useCertificateMgmtDelete,
  useCertificateMgmtDeleteSsh,
  useCertificateMgmtSet,
  useCertificateMgmtSetSsh,
  type CertificateMgmtCreateRequest,
  type CertificateMgmtCreateSshRequest,
  type CertificateMgmtSetRequest,
  type CertificateMgmtSetSshRequest,
} from "@atrium-ui/react-api-omv/generated";
import { useQueryClient } from "@tanstack/react-query";
import { sshTagsRequest } from "../system/certificateModel.ts";
import { recordCertificateSaved } from "../system/systemSession.ts";
import { SHARES_ALL } from "./useSharesReads.ts";
import { ALL_CERTIFICATES } from "./useSystemReads.ts";

const NO_CACHE = { mutation: { gcTime: 0 } } as const;

/** A stored key's tags could not be sent: the key read just before is not one OMV takes back. */
export class SshTagsRefused extends Error {}

export function useCertificateWrites() {
  const queryClient = useQueryClient();
  const create = useCertificateMgmtCreate(NO_CACHE);
  const set = useCertificateMgmtSet(NO_CACHE);
  const remove = useCertificateMgmtDelete(NO_CACHE);
  const createSsh = useCertificateMgmtCreateSsh(NO_CACHE);
  const setSsh = useCertificateMgmtSetSsh(NO_CACHE);
  const removeSsh = useCertificateMgmtDeleteSsh(NO_CACHE);

  const reread = () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: getCertificateMgmtGetListQueryKey(ALL_CERTIFICATES),
      }),
      queryClient.invalidateQueries({
        queryKey: getCertificateMgmtGetSshListQueryKey(SHARES_ALL),
      }),
    ]).catch(() => undefined);

  /** Runs one write, then forgets its request, records it and reads the lists again. */
  const run = async <T extends { uuid: string }>(
    write: () => Promise<T>,
    reset: () => void,
    added: boolean,
  ): Promise<T> => {
    let reply: T;
    try {
      reply = await write();
    } finally {
      reset();
    }
    recordCertificateSaved(added ? reply.uuid : undefined);
    await reread();
    return reply;
  };

  return {
    /** Make a self-signed certificate. */
    createCertificate: (data: CertificateMgmtCreateRequest) =>
      run(() => create.mutateAsync({ data }), create.reset, true),
    /** Import a certificate with its private key. */
    importCertificate: (data: CertificateMgmtSetRequest) =>
      run(() => set.mutateAsync({ data }), set.reset, true),
    /** Delete a certificate, by a UUID the list returned. */
    deleteCertificate: (uuid: string) =>
      run(() => remove.mutateAsync({ data: { uuid } }), remove.reset, false),
    /** Make an SSH key pair. */
    createSshKey: (data: CertificateMgmtCreateSshRequest) =>
      run(() => createSsh.mutateAsync({ data }), createSsh.reset, true),
    /** Import an SSH key pair. */
    importSshKey: (data: CertificateMgmtSetSshRequest) =>
      run(() => setSsh.mutateAsync({ data }), setSsh.reset, true),
    /** New tags for a stored SSH key: the key is read just before, and only its tags are replaced. */
    changeSshTags: async (uuid: string, comment: string) => {
      const now = await queryClient.fetchQuery({
        ...getCertificateMgmtGetSshQueryOptions({ uuid }),
        staleTime: 0,
        retry: false,
      });
      const data = sshTagsRequest(now, comment);
      if (data === null) {
        throw new SshTagsRefused();
      }
      return run(() => setSsh.mutateAsync({ data }), setSsh.reset, false);
    },
    /** Delete an SSH key, by a UUID the list returned. */
    deleteSshKey: (uuid: string) =>
      run(
        () => removeSsh.mutateAsync({ data: { uuid } }),
        removeSsh.reset,
        false,
      ),
  };
}
