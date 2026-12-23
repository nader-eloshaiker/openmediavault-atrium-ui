// SPDX-License-Identifier: GPL-3.0-or-later
// The mock backend of openmediavault-compose (omv-extras), the plugin with compose files, containers
// and their images, networks and volumes (plugin contracts, slice 8). It answers as the plugin's PHP
// does: a list is read as a background task whose output is the list as JSON (callMethodBg); a
// docker command runs as a background task with docker's output; the lists carry the plugin's own
// HTML in some columns (`<br/>` between lines, a port as a link), which the page shows as text. Up,
// stop and down change the file's status and its containers. A file, config or Dockerfile saved or
// deleted is kept for the session. Example names and documentation addresses (192.0.2.x) only.
// Development and test code only (UI-11).

type Row = Record<string, unknown>;

/** The prefix of the handles Compose's background tasks answer with; Exec answers for them here. */
export const COMPOSE_HANDLE_PREFIX = "/tmp/bgstatus-compose-";

/** The default scenario's one shared folder (a4share): compose files and data. No backup folder. */
const FOLDER_FILES = "00000000-0000-4000-8000-000000000001";

const HOST = "192.0.2.10";

interface ComposeTask {
  parts: string[];
  polls: number;
  error?: string;
  onEnd?: () => void;
}

export interface ComposeMockState {
  settings: Row;
  globalEnv: Row;
  /** The compose files (conf.service.compose.file), with their text. */
  files: Row[];
  /** Whether each file's containers run, by file name: up, stopped or down. */
  state: Record<string, "up" | "stopped" | "down">;
  configs: Row[];
  dockerfiles: Row[];
  jobs: Row[];
  images: Row[];
  networks: Row[];
  volumes: Row[];
  repos: Row[];
  backups: Row[];
  tasks: Map<string, ComposeTask>;
  next: number;
}

/** One service of a compose file: what `docker compose ps` gives the plugin. */
interface Service {
  service: string;
  image: string;
  ports: readonly (readonly [number, number])[];
  mounts: readonly string[];
}

const SERVICES: Readonly<Record<string, readonly Service[]>> = {
  web: [
    {
      service: "nginx",
      image: "docker.io/library/nginx:1.27",
      ports: [
        [8080, 80],
        [8443, 443],
      ],
      mounts: ["/srv/compose/web/html:/usr/share/nginx/html"],
    },
  ],
  media: [
    {
      service: "jellyfin",
      image: "docker.io/jellyfin/jellyfin:10.10.3",
      ports: [[8096, 8096]],
      mounts: [
        "/srv/compose/media/config:/config",
        "/srv/media/films:/media/films",
      ],
    },
  ],
  photos: [
    {
      service: "server",
      image: "ghcr.io/immich-app/immich-server:v1.123.0",
      ports: [[2283, 2283]],
      mounts: ["/srv/photos/library:/usr/src/app/upload"],
    },
    {
      service: "redis",
      image: "docker.io/library/redis:7.4-alpine",
      ports: [],
      mounts: [],
    },
    {
      service: "database",
      image: "docker.io/library/postgres:16-alpine",
      ports: [],
      mounts: ["/srv/compose/photos/db:/var/lib/postgresql/data"],
    },
  ],
  dns: [
    {
      service: "adguard",
      image: "docker.io/adguard/adguardhome:v0.107.55",
      ports: [
        [53, 53],
        [3000, 3000],
      ],
      mounts: ["/srv/compose/dns/conf:/opt/adguardhome/conf"],
    },
  ],
};

const yamlOf = (name: string): string => {
  const services = SERVICES[name] ?? [];
  return [
    "services:",
    ...services.flatMap((s) => [
      `  ${s.service}:`,
      `    image: ${s.image}`,
      `    container_name: ${name === s.service ? name : `${name}-${s.service}`}`,
      ...(s.ports.length === 0
        ? []
        : [
            "    ports:",
            ...s.ports.map(([host, inner]) => `      - "${host}:${inner}"`),
          ]),
      ...(s.mounts.length === 0
        ? []
        : ["    volumes:", ...s.mounts.map((m) => `      - ${m}`)]),
      "    env_file: ${PWD}/.env",
      "    restart: unless-stopped",
    ]),
    "",
  ].join("\n");
};

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);

/** A stable 64-digit hex id: FNV-1a over the seed, eight blocks (as podmanAnswers.ts). */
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

/** A uuid for an example object, stable for its seed. */
const uuidOf = (seed: string): string => {
  const h = hex(seed);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const file = (
  name: string,
  description: string,
  daysAgo: number,
  env: string,
): Row => ({
  uuid: uuidOf(`file ${name}`),
  name,
  description,
  body: yamlOf(name),
  env,
  override: "",
  showenv: env !== "",
  showoverride: false,
  filedate: now() - daysAgo * DAY,
});

const image = (
  ref: string,
  size: number,
  daysAgo: number,
  projects: string,
): Row => {
  const at = ref.lastIndexOf(":");
  const repo = ref.slice(0, at);
  const tag = ref.slice(at + 1);
  const id = hex(`image ${ref}`).slice(0, 12);
  const created = new Date((now() - daysAgo * DAY) * 1000);
  return {
    id,
    ids: id,
    ref,
    repo,
    tag,
    digest: `sha256:${hex(`digest ${ref}`)}`,
    createat: created.toISOString().replace("T", " ").slice(0, 19),
    createsince: `${daysAgo} days ago`,
    size,
    virtualsize: size,
    status: projects === "" ? "NA" : daysAgo > 30 ? "AVAILABLE" : "CURRENT",
    inuse: projects !== "",
    projects,
  };
};

/** A new mock backend for Compose: a NAS that runs a web server, a media server and a photo library. */
export function newComposeMockState(): ComposeMockState {
  const job = (
    filter: string,
    comment: string,
    flags: Readonly<Record<string, boolean | string>>,
  ): Row => ({
    uuid: uuidOf(`job ${comment}`),
    enable: true,
    filter,
    excludefilter: "",
    excludes: "",
    backup: false,
    update: false,
    prune: false,
    skipstartstop: false,
    filestart: false,
    filestop: false,
    filebuild: false,
    filepull: false,
    filenocache: false,
    fileprunebuilder: false,
    prebackup: "",
    postbackup: "",
    execution: "exactly",
    minute: "30",
    everynminute: false,
    hour: "3",
    everynhour: false,
    dayofmonth: "*",
    everyndayofmonth: false,
    month: "*",
    dayofweek: "7",
    sendemail: true,
    emailonerror: true,
    verbose: false,
    comment,
    ...flags,
  });
  return {
    settings: {
      sharedfolderref: FOLDER_FILES,
      composeowner: "root",
      composegroup: "users",
      mode: "750",
      datasharedfolderref: FOLDER_FILES,
      backupsharedfolderref: "",
      backupmaxsize: 1,
      backupbackend: "rsync",
      borgkeep: 7,
      borgencryption: "none",
      borgpassphrase: "",
      podman: false,
      dockerusesharedfolder: false,
      dockerStorage: "/var/lib/docker",
      dockersharedfolderref: "",
      logmaxsize: 50,
      liverestore: false,
      podmanusesharedfolder: false,
      podmanStorage: "/var/lib/containers/storage",
      podmansharedfolderref: "",
      dockerdelay: 0,
      urlHostname: "",
      showcmd: false,
      runconfig: true,
      createsymlinks: true,
      cachetimefiles: 60,
      cachetimeservices: 60,
      cachetimestats: 60,
      cachetimeimages: 60,
      cachetimenetworks: 60,
      cachetimevolumes: 60,
      cachetimecontainers: 60,
      dockerStatus: "Installed and running",
      dockerVersion: "27.5.1",
      composeVersion: "2.32.4",
    },
    globalEnv: {
      enabled: true,
      globalenv: "PUID=1000\nPGID=100\nTZ=Etc/UTC\n",
    },
    files: [
      file("web", "web,proxy", 12, ""),
      file(
        "media",
        "media",
        40,
        "JELLYFIN_PublishedServerUrl=http://192.0.2.10:8096\n",
      ),
      file(
        "photos",
        "photos,family",
        3,
        "DB_PASSWORD=change-me\nUPLOAD_LOCATION=/srv/photos/library\n",
      ),
      file("dns", "network", 90, ""),
    ],
    state: { web: "up", media: "up", photos: "up", dns: "down" },
    configs: [
      {
        uuid: uuidOf("config nginx"),
        name: "default.conf",
        description: "Web server site",
        fileref: uuidOf("file web"),
        composefile: "web",
        fullpath: "/srv/compose/web/default.conf",
        body: "server {\n    listen 80;\n    root /usr/share/nginx/html;\n}\n",
      },
    ],
    dockerfiles: [
      {
        uuid: uuidOf("dockerfile tools"),
        name: "tools",
        description: "A small image with rsync and curl",
        body: "FROM docker.io/library/debian:13-slim\nRUN apt-get update && apt-get install -y rsync curl\n",
        script: "",
        scriptfile: "",
        conf: "",
        conffile: "",
      },
    ],
    jobs: [
      job("*", "Weekly backup and update", { backup: true, update: true }),
      job("photos", "Nightly restart of the photo library", {
        filestop: true,
        filestart: true,
        dayofweek: "*",
        sendemail: false,
      }),
    ],
    images: [
      image("docker.io/library/nginx:1.27", 192_937_984, 18, "web"),
      image("docker.io/jellyfin/jellyfin:10.10.3", 1_473_249_280, 45, "media"),
      image(
        "ghcr.io/immich-app/immich-server:v1.123.0",
        1_811_939_328,
        4,
        "photos",
      ),
      image("docker.io/library/redis:7.4-alpine", 41_943_040, 4, "photos"),
      image("docker.io/library/postgres:16-alpine", 276_824_064, 4, "photos"),
      image("docker.io/adguard/adguardhome:v0.107.55", 74_448_896, 90, "dns"),
      image("docker.io/library/debian:13-slim", 77_594_624, 60, ""),
    ],
    networks: [
      {
        name: "bridge",
        driver: "bridge",
        parent: "",
        mode: "",
        subnet: "172.17.0.0/16",
        gateway: "172.17.0.1",
        containers: [],
      },
      {
        name: "host",
        driver: "host",
        parent: "",
        mode: "",
        subnet: "",
        gateway: "",
        containers: [],
      },
      {
        name: "web_default",
        driver: "bridge",
        parent: "",
        mode: "",
        subnet: "172.18.0.0/16",
        gateway: "172.18.0.1",
        containers: ["web"],
      },
      {
        name: "photos_default",
        driver: "bridge",
        parent: "",
        mode: "",
        subnet: "172.19.0.0/16",
        gateway: "172.19.0.1",
        containers: ["photos-server", "photos-redis", "photos-database"],
      },
      {
        name: "lan",
        driver: "macvlan",
        parent: "enp1s0",
        mode: "bridge",
        subnet: "192.0.2.0/24<br/>2001:db8::/64",
        gateway: "192.0.2.1<br/>2001:db8::1",
        containers: ["dns-adguard"],
      },
    ],
    volumes: [
      {
        name: "photos_model-cache",
        size: 734_003_200,
        mountpoint: "/var/lib/docker/volumes/photos_model-cache/_data",
        driver: "local",
        containers: "photos-server",
      },
      {
        name: "media_cache",
        size: 52_428_800,
        mountpoint: "/var/lib/docker/volumes/media_cache/_data",
        driver: "local",
        containers: "media",
      },
    ],
    repos: [{ repo: "ghcr.io" }],
    backups: [
      {
        backup: "photos",
        backupsize: 18_874_368,
        time: "2026-12-20_03-30-01",
        islatest: true,
      },
      {
        backup: "photos",
        backupsize: 18_350_080,
        time: "2026-12-13_03-30-01",
        islatest: false,
      },
      {
        backup: "web",
        backupsize: 2_097_152,
        time: "2026-12-20_03-30-02",
        islatest: true,
      },
    ],
    tasks: new Map(),
    next: 1,
  };
}

export type ComposeAnswer =
  { status: 200; value: unknown } | { status: number; message: string };

const ok = (value: unknown): ComposeAnswer => ({ status: 200, value });
const failed = (message: string): ComposeAnswer => ({ status: 500, message });
const paramsOf = (params: unknown): Row =>
  typeof params === "object" && params !== null && !Array.isArray(params)
    ? (params as Row)
    : {};
const listOf = (rows: readonly Row[]) => ({
  total: rows.length,
  data: structuredClone(rows),
});
const noObject = (uuid: unknown): ComposeAnswer =>
  failed(
    `Failed to execute XPath query '//services/compose/files/file[uuid='${String(uuid)}']'.`,
  );

function start(state: ComposeMockState, task: ComposeTask): ComposeAnswer {
  const handle = `${COMPOSE_HANDLE_PREFIX}${state.next}`;
  state.next += 1;
  state.tasks.set(handle, task);
  return ok(handle);
}

/** A list read in the background: the task ends at the first poll with the list as its output. */
const listTask = (state: ComposeMockState, rows: readonly Row[]) =>
  start(state, { parts: [JSON.stringify(listOf(rows))], polls: 0 });

/** A docker command in the background: its lines, two at a time, then what it leaves. */
const commandTask = (
  state: ComposeMockState,
  lines: readonly string[],
  onEnd?: () => void,
) => {
  const parts: string[] = [];
  for (let i = 0; i < lines.length; i += 2) {
    parts.push(
      lines
        .slice(i, i + 2)
        .map((l) => `${l}\n`)
        .join(""),
    );
  }
  return start(state, {
    parts: parts.length === 0 ? ["Done.\n"] : parts,
    polls: 0,
    ...(onEnd === undefined ? {} : { onEnd }),
  });
};

const containerName = (file: string, service: string) =>
  file === service ? file : `${file}-${service}`;

/** The plugin's link for a published port, as getPort writes it; the page shows its words only. */
const portLink = (host: number, inner: number) =>
  `<a href="http://${HOST}:${host}" target="_blank">${host}:${inner}/tcp</a>`;

/** The containers of the files that are up or stopped, as getContainerList lists them. */
function containers(state: ComposeMockState): Row[] {
  return state.files.flatMap((f) => {
    const name = String(f.name);
    const run = state.state[name] ?? "down";
    if (run === "down") {
      return [];
    }
    return (SERVICES[name] ?? []).map((s, i) => {
      const cname = containerName(name, s.service);
      const days = 3 + i;
      return {
        id: hex(`container ${cname}`).slice(0, 12),
        name: cname,
        image: s.image,
        execurl:
          run === "up"
            ? `<a href="https://${HOST}:8443/${cname}/docker" target="_blank">link</a>`
            : "",
        ports:
          run === "up"
            ? s.ports.map(([h, c]) => portLink(h, c)).join("<br/>")
            : "",
        mounts: s.mounts.join("<br/>"),
        created: `${days} days ago`,
        state: run === "up" ? "running" : "exited",
        status: run === "up" ? `Up ${days} days` : "Exited (0) 2 hours ago",
        running: `${days} days`,
        command: `"/docker-entrypoint.sh"`,
        network: `${name}_default`,
        project: name,
        service: s.service,
      };
    });
  });
}

function fileList(state: ComposeMockState): Row[] {
  return state.files.map((f) => {
    const name = String(f.name);
    const run = state.state[name] ?? "down";
    const services = run === "down" ? [] : (SERVICES[name] ?? []);
    return {
      ...withoutText(f, ["body", "env", "override"]),
      status: run === "up" ? "UP" : run === "stopped" ? "STOPPED" : "DOWN",
      build: String(f.body).includes("build:"),
      image: services.map((s) => s.image).join("<br/>"),
      svcname: services.map((s) => s.service).join("<br/>"),
      uptime: services
        .map((_, i) => (run === "up" ? `Up ${3 + i} days` : "Exited (0)"))
        .join("<br/>"),
      ports:
        run === "up"
          ? services
              .flatMap((s) => s.ports.map(([h, c]) => portLink(h, c)))
              .join("<br/>")
          : "",
    };
  });
}

function servicesList(state: ComposeMockState): Row[] {
  return containers(state).map((c) => ({
    name: c.name,
    image: c.image,
    project: c.project,
    service: c.service,
    state: c.state,
    status: c.status,
    execurl: c.execurl,
    ports: c.ports,
    created: c.created,
    filepath: `/srv/compose/${String(c.project)}/${String(c.project)}.yml`,
    envpath: `/srv/compose/${String(c.project)}/${String(c.project)}.env`,
    overridepath: "",
  }));
}

function statsList(state: ComposeMockState): Row[] {
  return containers(state)
    .filter((c) => c.state === "running")
    .map((c, i) => ({
      id: c.id,
      name: c.name,
      cpu: [0.42, 3.8, 12.6, 0.15, 1.2][i % 5],
      memuse: [12_582_912, 402_653_184, 1_073_741_824, 8_388_608, 268_435_456][
        i % 5
      ],
      memlim: 8_324_644_864,
      mem: [0.15, 4.84, 12.9, 0.1, 3.22][i % 5],
      netin: 1_258_291 * (i + 1),
      netout: 884_736 * (i + 1),
      blockin: 25_794_150,
      blockout: 0,
      pids: String(3 + i),
    }));
}

function usedPorts(state: ComposeMockState): Row[] {
  return state.files.flatMap((f) =>
    (SERVICES[String(f.name)] ?? []).flatMap((s) =>
      s.ports.map(([h, c]) => ({
        file: f.name,
        service: s.service,
        host_port_label: String(h),
        container_port: String(c),
        protocol: "tcp",
      })),
    ),
  );
}

/** A row without its file text: the lists leave it out, as the plugin's PHP removes it. */
const withoutText = (row: Row, keys: readonly string[]): Row =>
  Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

const byUuid = (rows: readonly Row[], uuid: unknown) =>
  rows.find((r) => r.uuid === uuid);

/** A new object takes the plugin's new-object uuid in; it is given its own uuid when saved. */
function save(rows: Row[], p: Row, seed: string): Row {
  const at = rows.findIndex((r) => r.uuid === p.uuid);
  if (at >= 0) {
    const saved = { ...rows[at], ...p };
    rows[at] = saved;
    return saved;
  }
  const saved = {
    ...p,
    uuid: uuidOf(`${seed} ${String(p.name)} ${rows.length}`),
  };
  rows.push(saved);
  return saved;
}

function remove(rows: Row[], uuid: unknown): boolean {
  const at = rows.findIndex((r) => r.uuid === uuid);
  if (at < 0) {
    return false;
  }
  rows.splice(at, 1);
  return true;
}

/** `docker compose` on one file: its lines, and the state it leaves. */
function compose(
  state: ComposeMockState,
  name: string,
  command: string,
): ComposeAnswer {
  const services = SERVICES[name] ?? [];
  const names = services.map((s) => containerName(name, s.service));
  const verb: Readonly<
    Record<string, [string, "up" | "stopped" | "down" | null]>
  > = {
    up: ["Started", "up"],
    start: ["Started", "up"],
    restart: ["Restarted", "up"],
    stop: ["Stopped", "stopped"],
    down: ["Removed", "down"],
    pull: ["Pulled", null],
    logs: ["", null],
    config: ["", null],
  };
  const [done, next] = verb[command] ?? ["Done", null];
  const lines =
    command === "logs"
      ? names.map(
          (n) => `${n}  | 2026-12-21T08:12:44Z [notice] start worker processes`,
        )
      : command === "config"
        ? yamlOf(name).trimEnd().split("\n")
        : [
            `docker compose --file /srv/compose/${name}/${name}.yml ${command}`,
            ...(next === "down" ? [` Network ${name}_default  Removed`] : []),
            ...names.map((n) => ` Container ${n}  ${done}`),
          ];
  return commandTask(state, lines, () => {
    if (next !== null) {
      state.state[name] = next;
    }
  });
}

/** Compose's answer, or undefined for a method the plugin does not have. */
export function composeAnswer(
  state: ComposeMockState,
  method: string,
  params: unknown,
): ComposeAnswer | undefined {
  const p = paramsOf(params);
  switch (method) {
    case "get":
      return ok(structuredClone(state.settings));
    case "set": {
      const { dockerStatus, dockerVersion, composeVersion } = state.settings;
      state.settings = {
        ...state.settings,
        ...p,
        dockerStatus,
        dockerVersion,
        composeVersion,
      };
      return ok(structuredClone(state.settings));
    }
    case "getContainers":
      // The dashboard items' read (containers.yaml, containers_grid.yaml): the container service's
      // own row first, as the plugin answers, then a row per container.
      return ok([
        { image: "", name: "Docker", status: "running" },
        ...containers(state).map((c) => ({
          image: c.image,
          name: c.name,
          status: c.status,
        })),
      ]);
    case "getGlobalEnv":
      return ok(structuredClone(state.globalEnv));
    case "setGlobalEnv":
      state.globalEnv = { ...state.globalEnv, ...p };
      return ok(structuredClone(state.globalEnv));
    case "getFileListBg":
      return listTask(state, fileList(state));
    case "getContainerListBg":
      return listTask(state, containers(state));
    case "getServicesListBg":
      return listTask(state, servicesList(state));
    case "getStatsBg":
      return listTask(state, statsList(state));
    case "getImagesBg":
      return listTask(state, state.images);
    case "getNetworksBg":
      return listTask(state, state.networks);
    case "getVolumesBg":
      return listTask(state, state.volumes);
    case "getUsedPortsBg":
      return listTask(state, usedPorts(state));
    case "getConfigList":
      return ok(listOf(state.configs.map((r) => withoutText(r, ["body"]))));
    case "getDockerfileList":
      return ok(listOf(state.dockerfiles));
    case "getJobList":
      return ok(
        listOf(
          state.jobs.map((j) => ({
            ...j,
            excludes: String(j.excludes).replaceAll(",", "<br />"),
            _minute: j.minute,
            _hour: j.hour,
            _dayofmonth: j.dayofmonth,
          })),
        ),
      );
    case "getRepoList":
      return ok(listOf(state.repos));
    case "getRestoreList":
      return ok(listOf(state.backups));
    case "getFile": {
      const row = byUuid(state.files, p.uuid);
      return row === undefined ? noObject(p.uuid) : ok(structuredClone(row));
    }
    case "setFile": {
      const saved = save(state.files, { ...p, filedate: now() }, "file");
      state.state[String(saved.name)] ??= "down";
      return ok(structuredClone(saved));
    }
    case "deleteFile":
      return remove(state.files, p.uuid) ? ok(null) : noObject(p.uuid);
    case "getConfig": {
      const row = byUuid(state.configs, p.uuid);
      return row === undefined ? noObject(p.uuid) : ok(structuredClone(row));
    }
    case "setConfig": {
      const ref = byUuid(state.files, p.fileref);
      const saved = save(
        state.configs,
        {
          ...p,
          composefile: ref?.name ?? "",
          fullpath: `/srv/compose/${String(ref?.name ?? "")}/${String(p.name)}`,
        },
        "config",
      );
      return ok(structuredClone(saved));
    }
    case "deleteConfig":
      return remove(state.configs, p.uuid) ? ok(null) : noObject(p.uuid);
    case "getDockerfile": {
      const row = byUuid(state.dockerfiles, p.uuid);
      return row === undefined ? noObject(p.uuid) : ok(structuredClone(row));
    }
    case "setDockerfile":
      return ok(structuredClone(save(state.dockerfiles, p, "dockerfile")));
    case "deleteDockerfile":
      return remove(state.dockerfiles, p.uuid) ? ok(null) : noObject(p.uuid);
    case "getJob": {
      const row = byUuid(state.jobs, p.uuid);
      if (row === undefined) {
        return noObject(p.uuid);
      }
      const split = (v: unknown) => String(v).split(",");
      return ok({
        ...structuredClone(row),
        maintenance:
          row.backup === true || row.update === true || row.prune === true,
        cstate: row.filestart === true || row.filestop === true,
        cbuild:
          row.filebuild === true ||
          row.filepull === true ||
          row.filenocache === true ||
          row.fileprunebuilder === true,
        minute: split(row.minute),
        hour: split(row.hour),
        dayofmonth: split(row.dayofmonth),
        month: split(row.month),
      });
    }
    case "setJob": {
      const join = (v: unknown) => (Array.isArray(v) ? v.join(",") : v);
      return ok(
        structuredClone(
          save(
            state.jobs,
            {
              ...p,
              minute: join(p.minute),
              hour: join(p.hour),
              dayofmonth: join(p.dayofmonth),
              month: join(p.month),
            },
            "job",
          ),
        ),
      );
    }
    case "deleteJob":
      return remove(state.jobs, p.uuid) ? ok(null) : noObject(p.uuid);
    case "enumerateFiles":
      return ok(state.files.map((f) => ({ uuid: f.uuid, name: f.name })));
    case "enumerateComposeNames":
      return ok(state.files.map((f) => ({ name: f.name })));
    case "getFileListSuggest":
      return ok(["*", ...state.files.map((f) => f.name)]);
    case "enumerateContainers":
      return ok(
        containers(state).map((c) => ({
          name: c.name,
          desc: `${String(c.name)} (${String(c.image)})`,
        })),
      );
    case "enumerateNetworkList":
      return ok({ total: 1, data: ["enp1s0"] });
    case "doCommand": {
      const row = byUuid(state.files, p.uuid);
      return row === undefined
        ? noObject(p.uuid)
        : compose(state, String(row.name), String(p.command));
    }
    case "doCommandList": {
      const uuids = Array.isArray(p.uuids) ? p.uuids : [];
      const names = uuids
        .map((u) => byUuid(state.files, u)?.name)
        .filter((n): n is string => typeof n === "string");
      const command = String(p.command);
      return commandTask(
        state,
        names.map((n) => ` Project ${n}  ${command}`),
        () => {
          for (const n of names) {
            const next =
              command === "up"
                ? "up"
                : command === "stop"
                  ? "stopped"
                  : command === "down"
                    ? "down"
                    : null;
            if (next !== null) {
              state.state[n] = next;
            }
          }
        },
      );
    }
    case "doDownAll":
      return commandTask(
        state,
        state.files.map((f) => ` Project ${String(f.name)}  Removed`),
        () => {
          for (const f of state.files) {
            state.state[String(f.name)] = "down";
          }
        },
      );
    case "doContainerCommand":
    case "doServiceCommand":
    case "doDockerCmd":
      return commandTask(state, [
        `docker ${String(p.command ?? p.cmd)} ${String(p.id ?? p.service ?? "")}`,
        "Done.",
      ]);
    case "doFindFreePorts": {
      const from = Number(p.startPort) || 8000;
      const used = new Set(
        usedPorts(state).map((r) => Number(r.host_port_label)),
      );
      const free: number[] = [];
      for (let port = from; free.length < 5 && port < 65536; port += 1) {
        if (!used.has(port)) {
          free.push(port);
        }
      }
      return commandTask(state, [
        `Free ports from ${from}:`,
        ...free.map(String),
      ]);
    }
    case "doPreviewImportFolder":
    case "doImportExistingFolder":
    case "doImportExistingOne":
      return commandTask(state, [
        `Scanning ${String(p.path)} ...`,
        "No new compose files found.",
      ]);
    case "doPrune":
      return commandTask(state, [
        `docker ${String(p.command)} prune --force`,
        "Total reclaimed space: 0B",
      ]);
    case "doAutocompose":
    case "importChanges":
    case "importConfig":
    case "importDockerfile":
    case "setUrl":
    case "setNetwork":
    case "setVolume":
    case "createBindPath":
    case "doNetworkConnect":
    case "repoLogin":
    case "repoLogout":
    case "restartDocker":
    case "clearCacheFiles":
    case "restoreGlobalEnv":
      return ok(null);
    default:
      return method.startsWith("do") ||
        method === "deleteBackup" ||
        method === "reinstallDocker" ||
        method === "enableDockerRepo"
        ? commandTask(state, [`${method}: done.`])
        : undefined;
  }
}

/** Whether Exec is asked about one of Compose's tasks. */
export const isComposeHandle = (state: ComposeMockState, filename: unknown) =>
  typeof filename === "string" && state.tasks.has(filename);

/** Exec for Compose's tasks: one more part of the output with each poll, then the end. */
export function composeExecAnswer(
  state: ComposeMockState,
  method: string,
  params: unknown,
): ComposeAnswer | undefined {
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
      return ok(null);
    default:
      return undefined;
  }
}

/**
 * FolderBrowser.get on the mock: the folders of the system drive's tree below one path, as OMV
 * lists them (names only, sorted by the page). A path the tree does not have lists nothing.
 */
const FOLDER_TREE: Readonly<Record<string, readonly string[]>> = {
  "/": ["srv", "etc", "home", "opt", "var"],
  "/srv/": [
    "compose",
    "media",
    "photos",
    "dev-disk-by-uuid-00000000-0000-4000-8000-000000000001",
  ],
  "/srv/compose/": ["web", "media", "photos", "dns", "portainer-old"],
  "/srv/compose/portainer-old/": ["nextcloud", "paperless"],
  "/srv/media/": ["films", "music", "series"],
  "/srv/photos/": ["library"],
  "/opt/": ["stacks"],
  "/opt/stacks/": ["homeassistant", "vaultwarden"],
  "/home/": ["alex", "sam"],
};

export function folderBrowserAnswer(params: unknown): ComposeAnswer {
  const p = paramsOf(params);
  const path = String(p.path ?? "");
  if (path.includes("..")) {
    return { status: 400, message: "Invalid RPC parameters." };
  }
  const key = `/${path
    .split("/")
    .filter((s) => s !== "")
    .join("/")}/`.replace("//", "/");
  return ok([...(FOLDER_TREE[key] ?? [])]);
}
