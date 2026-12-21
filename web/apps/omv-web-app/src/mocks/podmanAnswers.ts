// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of openmediavault-podman (OMV's own repository), the plugin whose Images page
// opens a form dialog: Pull image (plugin contracts, section 3). It answers as the plugin's PHP
// does. A list is read as a background task whose output is the list as JSON (callMethodBg); a pull
// runs as a background task with podman's output, and a finished pull adds the image, or ends with
// podman's error for a tag the registry does not have. A delete removes the image, and a restart
// changes nothing that the pages list. Example names only. Development and test code only (UI-11).

type Row = Record<string, unknown>;

/** The prefix of the handles Podman's background tasks answer with; Exec answers for them here. */
export const PODMAN_HANDLE_PREFIX = "/tmp/bgstatus-podman-";

/** A background task of the plugin: its output in parts, one more part with each poll. */
interface PodmanTask {
  parts: string[];
  polls: number;
  /** podman's error once the task ends, as Exec.getOutput throws it. */
  error?: string;
  /** What the task leaves once it ends. */
  onEnd?: () => void;
}

export interface PodmanMockState {
  images: Row[];
  containers: Row[];
  pods: Row[];
  volumes: Row[];
  /** The tags each repository's registry lists (Podman.imageTags). */
  tags: Record<string, string[]>;
  tasks: Map<string, PodmanTask>;
  next: number;
}

/** A stable 64-digit hex id for an example object: FNV-1a over the seed, eight blocks. */
const hex = (seed: string): string => {
  let out = "";
  for (let block = 0; block < 8; block += 1) {
    let n = 0x811c9dc5 ^ block;
    for (const c of seed) {
      n = Math.imul(n ^ c.charCodeAt(0), 0x01000193) >>> 0;
    }
    out += n.toString(16).padStart(8, "0");
  }
  return out;
};

const DAY = 86_400;

const image = (
  repository: string,
  tag: string,
  size: number,
  daysAgo: number,
  containers: number,
): Row => {
  const created = Math.floor(Date.now() / 1000) - daysAgo * DAY;
  return {
    Containers: containers,
    Repository: repository,
    Tag: tag,
    Id: hex(`${repository}:${tag}`),
    VirtualSize: size,
    CreatedAt: new Date(created * 1000)
      .toISOString()
      .replace("T", " ")
      .replace(/\.\d+Z$/u, " +0000 UTC"),
    Digest: `sha256:${hex(`digest ${repository}:${tag}`)}`,
    CreatedTs: created,
    _used: containers > 0,
  };
};

/** A new mock backend for Podman: a NAS that runs a web server and a media server. */
export function newPodmanMockState(): PodmanMockState {
  const now = Math.floor(Date.now() / 1000);
  const web = hex("container web");
  const media = hex("container media");
  const infra = hex("container infra");
  return {
    images: [
      image("docker.io/library/nginx", "1.27", 196_874_240, 34, 1),
      image("docker.io/jellyfin/jellyfin", "10.10.3", 1_426_063_360, 51, 1),
      image("docker.io/library/alpine", "3.20", 8_830_976, 120, 0),
      image("ghcr.io/example/backup-agent", "2.4.1", 64_225_280, 9, 0),
    ],
    containers: [
      {
        Id: web,
        Image: "docker.io/library/nginx:1.27",
        Names: ["web"],
        Command: ["nginx", "-g", "daemon off;"],
        Created: now - 33 * DAY,
        StartedAt: now - 3 * DAY,
        State: "running",
        Status: "Up 3 days",
        Ports: null,
        Mounts: ["/srv/www"],
        Networks: ["podman"],
        Pod: hex("pod web"),
      },
      {
        Id: media,
        Image: "docker.io/jellyfin/jellyfin:10.10.3",
        Names: ["media"],
        Command: ["/jellyfin/jellyfin"],
        Created: now - 50 * DAY,
        StartedAt: now - 3 * DAY,
        State: "running",
        Status: "Up 3 days",
        Ports: null,
        Mounts: ["/config", "/media"],
        Networks: ["podman"],
        Pod: "",
      },
    ],
    pods: [
      {
        Id: hex("pod web"),
        Name: "web",
        Created: new Date((now - 33 * DAY) * 1000).toISOString(),
        Status: "Running",
        InfraId: infra,
        Containers: [
          { Id: infra, Names: "web-infra", Status: "running" },
          { Id: web, Names: "web", Status: "running" },
        ],
      },
    ],
    volumes: [
      {
        Name: "media-config",
        Driver: "local",
        Mountpoint: "/var/lib/containers/storage/volumes/media-config/_data",
        CreatedAt: new Date((now - 50 * DAY) * 1000).toISOString(),
      },
      {
        Name: "web-content",
        Driver: "local",
        Mountpoint: "/var/lib/containers/storage/volumes/web-content/_data",
        CreatedAt: new Date((now - 33 * DAY) * 1000).toISOString(),
      },
    ],
    tags: {
      "docker.io/library/nginx": ["1.26", "1.27", "1.27-alpine", "latest"],
      "docker.io/jellyfin/jellyfin": ["10.10.2", "10.10.3", "latest"],
      "docker.io/library/alpine": ["3.19", "3.20", "3.21", "latest"],
      "ghcr.io/example/backup-agent": ["2.4.0", "2.4.1", "latest"],
    },
    tasks: new Map(),
    next: 1,
  };
}

export type PodmanAnswer =
  { status: 200; value: unknown } | { status: number; message: string };

const ok = (value: unknown): PodmanAnswer => ({ status: 200, value });
const failed = (message: string): PodmanAnswer => ({ status: 500, message });
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};

/** rpc.common.getlist's reply, as applyFilter writes it with no page asked for. */
const listOf = (rows: readonly Row[]) => ({
  total: rows.length,
  data: structuredClone(rows),
});

function start(state: PodmanMockState, task: PodmanTask): PodmanAnswer {
  const handle = `${PODMAN_HANDLE_PREFIX}${state.next}`;
  state.next += 1;
  state.tasks.set(handle, task);
  return ok(handle);
}

/** A list read in the background: the task ends at the first poll with the list as its output. */
const listTask = (state: PodmanMockState, rows: readonly Row[]) =>
  start(state, { parts: [JSON.stringify(listOf(rows))], polls: 0 });

const byId = (rows: readonly Row[], id: unknown) =>
  rows.find((r) => r.Id === id || r.Name === id);

/** podman's answer for an object it does not have. */
const noSuch = (kind: string, id: unknown) =>
  failed(
    `Error: no ${kind} with name or ID "${String(id)}" found: no such ${kind}`,
  );

function pull(state: PodmanMockState, source: string): PodmanAnswer {
  const at = source.lastIndexOf(":");
  const repository = at > 0 ? source.slice(0, at) : source;
  const tag = at > 0 ? source.slice(at + 1) : "latest";
  const known = state.tags[repository] ?? [];
  const lines = [
    `Trying to pull ${repository}:${tag}...\n`,
    "Getting image source signatures\n",
  ];
  if (!known.includes(tag)) {
    return start(state, {
      parts: lines,
      polls: 0,
      error: `Error: initializing source docker://${repository}:${tag}: reading manifest ${tag} in ${repository}: manifest unknown`,
    });
  }
  const pulled = image(repository, tag, 201_326_592, 0, 0);
  return start(state, {
    parts: [
      ...lines,
      `Copying blob ${String(pulled.Id).slice(0, 12)} done\nCopying config ${String(pulled.Id).slice(12, 24)} done\nWriting manifest to image destination\n`,
      `${String(pulled.Id)}\n`,
    ],
    polls: 0,
    onEnd: () => {
      const same = state.images.findIndex(
        (r) => r.Repository === repository && r.Tag === tag,
      );
      if (same >= 0) {
        state.images[same] = {
          ...pulled,
          Containers: state.images[same]?.Containers,
          _used: state.images[same]?._used,
        };
      } else {
        state.images.push(pulled);
      }
    },
  });
}

const stats = (row: Row, cpu: string, mem: string, percent: string): Row => ({
  id: String(row.Id).slice(0, 12),
  name: (row.Names as string[])[0],
  cpu_percent: cpu,
  mem_usage: mem,
  mem_percent: percent,
  net_io: "1.2MB / 864kB",
  block_io: "24.6MB / 0B",
  pids: "3",
});

/** Podman's answer, or undefined for a method the plugin does not have. */
export function podmanAnswer(
  state: PodmanMockState,
  method: string,
  params: unknown,
): PodmanAnswer | undefined {
  const p = paramsOf(params);
  switch (method) {
    case "imageListBg":
      return listTask(state, state.images);
    case "containerListBg":
      return listTask(state, state.containers);
    case "podListBg":
      return listTask(state, state.pods);
    case "volumeListBg":
      return listTask(state, state.volumes);
    case "imageTags":
      return ok([...(state.tags[String(p.name)] ?? [])]);
    case "imagePullBg":
      return typeof p.source === "string" && p.source !== ""
        ? pull(state, p.source)
        : failed("source: The value '' is not a valid string.");
    case "imageDelete": {
      const at = state.images.findIndex((r) => r.Id === p.id);
      if (at < 0) {
        return noSuch("image", p.id);
      }
      if (state.images[at]?._used === true) {
        return failed(
          "Error: image is in use by a container: consider listing external containers and force-removing image",
        );
      }
      state.images.splice(at, 1);
      return ok(null);
    }
    case "imageInspect":
    case "containerInspect":
    case "podInspect": {
      const rows =
        method === "imageInspect"
          ? state.images
          : method === "containerInspect"
            ? state.containers
            : state.pods;
      const row = byId(rows, p.id);
      return row === undefined
        ? noSuch(method.replace("Inspect", ""), p.id)
        : ok(JSON.stringify([row], null, 4));
    }
    case "volumeInspect": {
      const row = byId(state.volumes, p.volume);
      return row === undefined
        ? noSuch("volume", p.volume)
        : ok(JSON.stringify([row], null, 4));
    }
    case "containerLogs":
    case "podLogs": {
      const rows = method === "containerLogs" ? state.containers : state.pods;
      const row = byId(rows, p.id);
      return row === undefined
        ? noSuch(method === "containerLogs" ? "container" : "pod", p.id)
        : ok(
            [
              "2026/12/18 08:12:44 [notice] 1#1: start worker processes",
              "2026/12/18 08:12:44 [notice] 1#1: start worker process 24",
              '192.0.2.10 - - [20/Dec/2026:19:02:11 +0000] "GET / HTTP/1.1" 200 615',
            ].join("\n"),
          );
    }
    case "containerStats": {
      const rows =
        typeof p.id === "string"
          ? state.containers.filter((r) => r.Id === p.id)
          : state.containers;
      return ok(
        rows.map((r, i) =>
          stats(
            r,
            i === 0 ? "0.12%" : "3.40%",
            i === 0 ? "18.4MB / 8.2GB" : "412MB / 8.2GB",
            i === 0 ? "0.22%" : "5.02%",
          ),
        ),
      );
    }
    case "podStats": {
      const pod = byId(state.pods, p.id);
      if (pod === undefined) {
        return noSuch("pod", p.id);
      }
      return ok(
        (pod.Containers as Row[]).map((c) => ({
          Pod: String(pod.Id).slice(0, 12),
          CID: String(c.Id).slice(0, 12),
          Name: c.Names,
          CPU: "0.08%",
          MemUsage: "12.1MB / 8.2GB",
          Mem: "0.15%",
          NetIO: "1.2MB / 864kB",
          BlockIO: "0B / 0B",
          PIDS: "2",
        })),
      );
    }
    case "containerRestart":
    case "podRestart": {
      const rows =
        method === "containerRestart" ? state.containers : state.pods;
      return byId(rows, p.id) === undefined
        ? noSuch(method === "containerRestart" ? "container" : "pod", p.id)
        : ok(null);
    }
    default:
      return undefined;
  }
}

/** Whether Exec is asked about one of Podman's tasks. */
export const isPodmanHandle = (state: PodmanMockState, filename: unknown) =>
  typeof filename === "string" && state.tasks.has(filename);

/** Exec for Podman's tasks: one more part of the output with each poll, then the end. */
export function podmanExecAnswer(
  state: PodmanMockState,
  method: string,
  params: unknown,
): PodmanAnswer | undefined {
  const p = paramsOf(params);
  const filename = String(p.filename);
  const task = state.tasks.get(filename);
  if (task === undefined) {
    return undefined;
  }
  const running = () => task.polls < task.parts.length;
  switch (method) {
    case "getOutput": {
      task.polls = Math.min(task.polls + 1, task.parts.length);
      const done = !running();
      if (done && task.onEnd !== undefined) {
        task.onEnd();
        task.onEnd = undefined;
      }
      if (done && task.error !== undefined) {
        state.tasks.delete(filename);
        return failed(task.error);
      }
      const all = task.parts.slice(0, task.polls).join("");
      const pos = typeof p.pos === "number" ? p.pos : 0;
      return ok({
        filename,
        pos: all.length,
        output: all.slice(pos),
        pendingOutput: false,
        running: !done,
      });
    }
    case "isRunning":
      return ok({ filename, running: running() });
    case "stop":
      task.polls = task.parts.length;
      task.onEnd = undefined;
      task.error = undefined;
      return ok(null);
    default:
      return undefined;
  }
}
