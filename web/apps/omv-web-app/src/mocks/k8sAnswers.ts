// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of openmediavault-k8s (OMV's own repository): a small K3s cluster with a media
// server, so the plugin's pages can be seen on the mock (plugin contracts, section 6). It answers as
// the plugin's PHP does: Kubectl.getList is kubectl's list of one kind, describe and logs are
// kubectl's text, get is the object's manifest in YAML, and a delete removes the object. The pages
// that read a value of their address (a namespace, a kind) and the code pages are reached from
// these lists. Example names and documentation addresses only. Development and test code only
// (UI-11).

type Row = Record<string, unknown>;

/** What a call answers: OMV's reply, or its error. */
export type K8sAnswer =
  { status: 200; value: unknown } | { status: number; message: string };

export interface K8sMockState {
  /** kubectl's objects by the plural kind Kubectl.getList names (`deployments`, `services`). */
  objects: Record<string, Row[]>;
  events: Row[];
  images: Row[];
  snapshots: Row[];
}

/** The plural kind of each singular one the pages give Kubectl.get, describe and delete. */
const PLURAL: Readonly<Record<string, string>> = {
  certificate: "certificates",
  configmap: "configmaps",
  deployment: "deployments",
  helmchart: "helmcharts",
  ingress: "ingresses",
  ingressroute: "ingressroutes",
  namespace: "namespaces",
  persistentvolume: "persistentvolumes",
  persistentvolumeclaim: "persistentvolumeclaims",
  pod: "pods",
  secret: "secrets",
  service: "services",
  statefulset: "statefulsets",
};

const API_VERSION: Readonly<Record<string, string>> = {
  deployments: "apps/v1",
  statefulsets: "apps/v1",
};

const KIND: Readonly<Record<string, string>> = {
  configmaps: "ConfigMap",
  deployments: "Deployment",
  namespaces: "Namespace",
  pods: "Pod",
  services: "Service",
};

const CREATED = "2026-12-01T08:00:00Z";

const meta = (name: string, namespace?: string, labels?: Row): Row => ({
  name,
  ...(namespace !== undefined ? { namespace } : {}),
  creationTimestamp: CREATED,
  ...(labels !== undefined ? { labels } : {}),
});

const deployment = (
  namespace: string,
  name: string,
  app: string,
  ready: number,
  replicas: number,
): Row => ({
  metadata: meta(name, namespace, { app, "app.kubernetes.io/name": app }),
  spec: { replicas },
  status: {
    replicas,
    readyReplicas: ready,
    updatedReplicas: replicas,
    availableReplicas: ready,
  },
});

const service = (
  namespace: string,
  name: string,
  type: string,
  clusterIP: string,
  ports: Row[],
  externalIPs?: string[],
): Row => ({
  metadata: meta(name, namespace),
  spec: {
    type,
    clusterIP,
    ports,
    ...(externalIPs !== undefined ? { externalIPs } : {}),
  },
});

const pod = (
  namespace: string,
  name: string,
  app: string,
  phase: string,
  podIP: string,
): Row => ({
  metadata: meta(name, namespace, { app }),
  status: {
    phase,
    hostIP: "192.0.2.10",
    podIP,
    startTime: CREATED,
  },
});

/** A new cluster: three namespaces, a media server and K3s's own system objects. */
export function newK8sMockState(): K8sMockState {
  return {
    objects: {
      namespaces: ["default", "kube-system", "media"].map((name) => ({
        metadata: meta(name),
        status: { phase: "Active" },
      })),
      deployments: [
        deployment("kube-system", "coredns", "kube-dns", 1, 1),
        deployment("kube-system", "traefik", "traefik", 1, 1),
        deployment("media", "jellyfin", "jellyfin", 1, 1),
        deployment("media", "photo-library", "photo-library", 0, 1),
      ],
      services: [
        service("default", "kubernetes", "ClusterIP", "198.51.100.1", [
          { port: 443, protocol: "TCP" },
        ]),
        service("kube-system", "kube-dns", "ClusterIP", "198.51.100.10", [
          { port: 53, protocol: "UDP" },
          { port: 53, protocol: "TCP" },
          { port: 9153, protocol: "TCP" },
        ]),
        service(
          "kube-system",
          "traefik",
          "LoadBalancer",
          "198.51.100.20",
          [
            { port: 80, nodePort: 30080, protocol: "TCP" },
            { port: 443, nodePort: 30443, protocol: "TCP" },
          ],
          ["192.0.2.10"],
        ),
        service("media", "jellyfin", "NodePort", "198.51.100.30", [
          { port: 8096, nodePort: 30096, protocol: "TCP" },
        ]),
      ],
      pods: [
        pod(
          "kube-system",
          "coredns-6799fbcd5-x7k2m",
          "kube-dns",
          "Running",
          "198.51.100.101",
        ),
        pod(
          "kube-system",
          "traefik-5d7b9c4f8-q4n8p",
          "traefik",
          "Running",
          "198.51.100.102",
        ),
        pod(
          "media",
          "jellyfin-7c9f6b8d5-r2t6w",
          "jellyfin",
          "Running",
          "198.51.100.103",
        ),
        pod(
          "media",
          "photo-library-84d5c7b6f-m9v3z",
          "photo-library",
          "Pending",
          "198.51.100.104",
        ),
      ],
      configmaps: [
        {
          metadata: meta("coredns", "kube-system"),
          data: {
            Corefile:
              ".:53 {\n    errors\n    health\n    forward . /etc/resolv.conf\n    cache 30\n}\n",
            NodeHosts: "192.0.2.10 nas\n",
          },
        },
        {
          metadata: meta("jellyfin-config", "media"),
          data: {
            TZ: "UTC",
            JELLYFIN_PublishedServerUrl: "http://NAS_HOST:30096",
          },
        },
      ],
    },
    events: [
      {
        metadata: { namespace: "media", name: "photo-library.1" },
        type: "Warning",
        reason: "FailedScheduling",
        message: "0/1 nodes are available: 1 Insufficient memory.",
        source: { component: "default-scheduler" },
        involvedObject: { kind: "Pod", name: "photo-library-84d5c7b6f-m9v3z" },
        count: 4,
        firstUnixTimestamp: 1_796_112_000,
        lastUnixTimestamp: 1_796_115_600,
      },
      {
        metadata: { namespace: "media", name: "jellyfin.1" },
        type: "Normal",
        reason: "Started",
        message: "Started container jellyfin",
        source: { component: "kubelet" },
        involvedObject: { kind: "Pod", name: "jellyfin-7c9f6b8d5-r2t6w" },
        count: 1,
        firstUnixTimestamp: 1_796_112_000,
        lastUnixTimestamp: 1_796_112_000,
      },
    ],
    images: [
      {
        id: "sha256:2f1e6b9c0d4a8e7f3b5c1d9a6e2f8b4c7d0a3e5f9b1c6d2a8e4f7b0c3d5a9e1f",
        repoTags: ["docker.io/jellyfin/jellyfin:10.10.3"],
        repoDigests: [
          "docker.io/jellyfin/jellyfin@sha256:7a3c9e1f5b2d8a4c6e0f3b9d1a7c5e2f8b4d6a0c3e9f1b5d7a2c8e4f6b0d3a9c",
        ],
        size: "1325420544",
      },
      {
        id: "sha256:9c4b2e7f1a5d3c8e6b0f4a2d9c7e1b5f3a8d6c0e4b2f9a7d1c5e3b8f6a0d4c2e",
        repoTags: ["docker.io/rancher/mirrored-coredns-coredns:1.11.3"],
        repoDigests: [],
        size: "18562039",
      },
    ],
    snapshots: [
      {
        spec: { snapshotName: "etcd-snapshot-nas-1796112000" },
        metadata: { creationTimestamp: CREATED },
        status: { size: "4718592", compressed: false, readyToUse: true },
      },
    ],
  };
}

const ok = (value: unknown): K8sAnswer => ({ status: 200, value });
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};
const text = (value: unknown): string =>
  typeof value === "string" ? value : "";
const nameOf = (row: Row): string =>
  text((row.metadata as Row | undefined)?.name);
const namespaceOf = (row: Row): string =>
  text((row.metadata as Row | undefined)?.namespace);

/** kubectl's error for an object that is not there, as the PHP returns kubectl's output. */
const notThere = (type: string, name: string): string =>
  `Error from server (NotFound): ${PLURAL[type] ?? type} "${name}" not found`;

/** The object a call names: the kind, the name and, when given, the namespace. */
function findObject(state: K8sMockState, p: Row): Row | undefined {
  const plural = PLURAL[text(p.type)] ?? text(p.type);
  const namespace = text(p.namespace);
  return (state.objects[plural] ?? []).find(
    (row) =>
      nameOf(row) === text(p.name) &&
      (namespace === "" || namespaceOf(row) === namespace),
  );
}

/** A small YAML writer: enough for the example objects (maps, lists, text, numbers, booleans). */
export function yamlOf(value: unknown, indent = ""): string {
  const scalar = (v: unknown): string => {
    if (typeof v === "string") {
      return /^[\w./@-][\w ./:@-]*$/.test(v) && !/^\d/.test(v)
        ? v
        : JSON.stringify(v);
    }
    return String(v);
  };
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "object" && item !== null) {
          const inner = yamlOf(item, `${indent}  `);
          return `${indent}- ${inner.slice(indent.length + 2)}`;
        }
        return `${indent}- ${scalar(item)}\n`;
      })
      .join("");
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value as Row)
      .map(([key, v]) => {
        const k = /^[\w./-]+$/.test(key) ? key : JSON.stringify(key);
        if (typeof v === "string" && v.includes("\n")) {
          const body = v
            .replace(/\n$/, "")
            .split("\n")
            .map((line) => `${indent}  ${line}`)
            .join("\n");
          return `${indent}${k}: |\n${body}\n`;
        }
        if (typeof v === "object" && v !== null) {
          const empty = Array.isArray(v)
            ? v.length === 0
            : Object.keys(v).length === 0;
          return empty
            ? `${indent}${k}: ${Array.isArray(v) ? "[]" : "{}"}\n`
            : `${indent}${k}:\n${yamlOf(v, Array.isArray(v) ? indent : `${indent}  `)}`;
        }
        return `${indent}${k}: ${scalar(v)}\n`;
      })
      .join("");
  }
  return `${indent}${scalar(value)}\n`;
}

/** kubectl describe's text for an object: its name, namespace, labels and what it holds. */
function describeText(plural: string, row: Row): string {
  const m = (row.metadata ?? {}) as Row;
  const labels = Object.entries((m.labels ?? {}) as Row).map(
    ([k, v]) => `${k}=${text(v)}`,
  );
  const lines = [
    `Name:         ${nameOf(row)}`,
    ...(namespaceOf(row) !== "" ? [`Namespace:    ${namespaceOf(row)}`] : []),
    `Labels:       ${labels.length > 0 ? labels.join("\n              ") : "<none>"}`,
    `Annotations:  <none>`,
  ];
  if (plural === "services") {
    const spec = row.spec as Row;
    lines.push(
      `Type:         ${text(spec.type)}`,
      `IP:           ${text(spec.clusterIP)}`,
    );
    for (const port of (spec.ports ?? []) as Row[]) {
      lines.push(
        `Port:         <unset>  ${String(port.port)}/${text(port.protocol)}`,
        ...(port.nodePort !== undefined
          ? [
              `NodePort:     <unset>  ${String(port.nodePort)}/${text(port.protocol)}`,
            ]
          : []),
      );
    }
  } else if (plural === "deployments" || plural === "statefulsets") {
    const s = (row.status ?? {}) as Row;
    lines.push(
      `Replicas:     ${String(s.replicas)} desired | ${String(s.updatedReplicas)} updated | ${String(s.replicas)} total | ${String(s.availableReplicas)} available`,
    );
  } else if (plural === "pods") {
    const s = (row.status ?? {}) as Row;
    lines.push(
      `Node:         nas/${text(s.hostIP)}`,
      `Status:       ${text(s.phase)}`,
      `IP:           ${text(s.podIP)}`,
    );
  } else if (plural === "configmaps") {
    lines.push("", "Data", "====");
    for (const [key, value] of Object.entries((row.data ?? {}) as Row)) {
      lines.push(`${key}:`, "----", text(value).replace(/\n$/, ""), "");
    }
  }
  lines.push("Events:       <none>");
  return lines.join("\n");
}

const LOGS = [
  "[10:00:01] [INF] Jellyfin version: 10.10.3",
  "[10:00:02] [INF] Loading the media library",
  "[10:00:04] [INF] Found 1284 items in 3 libraries",
  "[10:00:05] [INF] Startup complete 0:00:04.2",
].join("\n");

/** The answer to one call of the plugin's services, or undefined for a method it does not have. */
export function k8sAnswer(
  state: K8sMockState,
  service: string,
  method: string,
  params: unknown,
): K8sAnswer | undefined {
  const p = paramsOf(params);
  const list = (rows: readonly Row[]) =>
    ok({ total: rows.length, data: structuredClone(rows) });
  if (service === "Kubectl") {
    switch (method) {
      case "getList": {
        const rows = state.objects[text(p.type)] ?? [];
        const namespace = text(p.namespace);
        return list(
          namespace === ""
            ? rows
            : rows.filter((row) => namespaceOf(row) === namespace),
        );
      }
      case "getEvents":
        return list(state.events);
      case "describe": {
        const row = findObject(state, p);
        const plural = PLURAL[text(p.type)] ?? text(p.type);
        return ok(
          row
            ? describeText(plural, row)
            : notThere(text(p.type), text(p.name)),
        );
      }
      case "get": {
        const row = findObject(state, p);
        const plural = PLURAL[text(p.type)] ?? text(p.type);
        const manifest = row
          ? yamlOf({
              apiVersion: API_VERSION[plural] ?? "v1",
              kind: KIND[plural] ?? text(p.type),
              ...row,
            }).replace(/\n$/, "")
          : notThere(text(p.type), text(p.name));
        return ok({
          type: text(p.type),
          name: text(p.name),
          ...(text(p.namespace) !== "" ? { namespace: text(p.namespace) } : {}),
          ...(text(p.format) !== "" ? { format: text(p.format) } : {}),
          manifest,
        });
      }
      case "logs":
        return ok(
          state.objects.pods?.some(
            (row) => nameOf(row) === text(p.name) && phaseOf(row) === "Running",
          )
            ? LOGS
            : `Error from server (BadRequest): container "${text(p.name)}" is not running`,
        );
      case "delete": {
        const plural = PLURAL[text(p.type)] ?? text(p.type);
        const row = findObject(state, p);
        if (row !== undefined) {
          state.objects[plural] = (state.objects[plural] ?? []).filter(
            (r) => r !== row,
          );
        }
        return ok(null);
      }
      default:
        return undefined;
    }
  }
  if (service === "Crictl") {
    switch (method) {
      case "images":
        return list(state.images);
      case "rmi":
        state.images = state.images.filter((row) => row.id !== p.id);
        return ok(null);
      default:
        return undefined;
    }
  }
  if (service === "K3s" && method === "getSnapshotList") {
    return list(state.snapshots);
  }
  return undefined;
}

const phaseOf = (row: Row): string =>
  text((row.status as Row | undefined)?.phase);

/** The services of the plugin that this mock answers. */
export const K8S_SERVICES: ReadonlySet<string> = new Set([
  "Kubectl",
  "Crictl",
  "K3s",
]);
