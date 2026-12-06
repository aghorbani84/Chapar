import type {
  ApiRequest,
  Collection,
  CreateCollectionPayload,
  Environment,
  ExportBundle,
  HistoryEntry,
  KeyValueEntry,
  RequestPayload,
  ResponsePayload,
  SaveEnvironmentPayload,
  SaveRequestPayload,
  SecretMetadata,
  StoreSecretPayload,
  UpdateCollectionPayload
} from "#lib/types/api.ts";

const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const STORAGE_KEY = "chapar_web_demo_v2";

interface DemoState {
  collections: Collection[];
  requests: ApiRequest[];
  environments: Environment[];
  activeEnvironmentId: string | null;
  secretMetadata: SecretMetadata[];
  secretValues: Record<string, string>;
  history: HistoryEntry[];
}

function defaultDemoState(): DemoState {
  const now = new Date().toISOString();
  const envId = "env-local-default";
  const colId = "col-quickstart";

  return {
    collections: [
      {
        id: colId,
        name: "Quickstart APIs",
        parentId: null,
        position: 0,
        createdAt: now,
        updatedAt: now
      }
    ],
    requests: [
      {
        id: "req-get-github-zen",
        collectionId: colId,
        name: "GitHub API Status",
        method: "GET",
        url: "{{api_host}}/zen",
        params: [],
        headers: [
          {
            id: "hdr-accept",
            key: "Accept",
            value: "application/vnd.github+json",
            enabled: true,
            secretId: null
          }
        ],
        body: {
          kind: "none",
          text: "",
          form: []
        },
        allowedSecretIds: [],
        timeoutMs: 10000,
        followRedirects: true,
        position: 0,
        createdAt: now,
        updatedAt: now
      },
      {
        id: "req-post-echo",
        collectionId: colId,
        name: "Create Webhook Event",
        method: "POST",
        url: "{{api_host}}/events",
        params: [
          {
            id: "prm-dry-run",
            key: "dry_run",
            value: "true",
            enabled: true,
            secretId: null
          }
        ],
        headers: [
          {
            id: "hdr-auth",
            key: "Authorization",
            value: "",
            enabled: true,
            secretId: "demo-api-token"
          }
        ],
        body: {
          kind: "json",
          text: JSON.stringify(
            {
              service: "chapar-courier",
              event: "deployment.verified",
              region: "eu-central"
            },
            null,
            2
          ),
          form: []
        },
        allowedSecretIds: ["demo-api-token"],
        timeoutMs: 15000,
        followRedirects: true,
        position: 1,
        createdAt: now,
        updatedAt: now
      }
    ],
    environments: [
      {
        id: envId,
        name: "Production",
        variables: [
          {
            id: "var-api-host",
            key: "api_host",
            value: "https://api.github.com",
            enabled: true
          }
        ],
        createdAt: now,
        updatedAt: now
      }
    ],
    activeEnvironmentId: envId,
    secretMetadata: [
      {
        id: "demo-api-token",
        label: "Demo Bearer Token",
        createdAt: now
      }
    ],
    secretValues: {
      "demo-api-token": "Bearer chp_live_demo_secret_9f8a7b"
    },
    history: []
  };
}

function loadDemoState(): DemoState {
  if (typeof localStorage === "undefined") {
    return defaultDemoState();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = defaultDemoState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as DemoState;
  } catch {
    return defaultDemoState();
  }
}

function saveDemoState(state: DemoState): void {
  if (typeof localStorage === "undefined") {
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in browser preview
  }
}

function resolveDemoTokens(
  input: string,
  envMap: Map<string, string>,
  allowedSecretIds: string[],
  secretValues: Record<string, string>,
  unresolved: Set<string>
): string {
  return input.replace(/{{\s*([^}]+?)\s*}}/g, (full, rawToken: string) => {
    const token = rawToken.trim();

    if (token.startsWith("secret:")) {
      const secretId = token.slice("secret:".length).trim();
      if (!secretId) {
        unresolved.add("secret:");
        return "";
      }
      if (!allowedSecretIds.includes(secretId)) {
        unresolved.add(`unauthorized-secret:${secretId}`);
        return "";
      }
      const val = secretValues[secretId];
      if (val === undefined) {
        unresolved.add(`secret:${secretId}`);
        return "";
      }
      return val;
    }

    const val = envMap.get(token);
    if (val === undefined) {
      unresolved.add(token);
      return full;
    }
    return val;
  });
}

function resolveEntryValue(
  entry: KeyValueEntry,
  envMap: Map<string, string>,
  allowedSecretIds: string[],
  secretValues: Record<string, string>,
  unresolved: Set<string>
): string {
  if (entry.secretId) {
    const secretId = entry.secretId.trim();
    if (!secretId) {
      unresolved.add("secret:");
      return "";
    }
    if (!allowedSecretIds.includes(secretId)) {
      unresolved.add(`unauthorized-secret:${secretId}`);
      return "";
    }
    const val = secretValues[secretId];
    if (val === undefined) {
      unresolved.add(`secret:${secretId}`);
      return "";
    }
    return val;
  }

  return resolveDemoTokens(
    entry.value,
    envMap,
    allowedSecretIds,
    secretValues,
    unresolved
  );
}

async function executeDemoRequest(payload: RequestPayload): Promise<ResponsePayload> {
  const state = loadDemoState();
  const { request, environmentId } = payload;
  const envMap = new Map<string, string>();

  if (environmentId) {
    const env = state.environments.find((item) => item.id === environmentId);
    if (env) {
      for (const variable of env.variables) {
        if (variable.enabled && variable.key.trim() !== "") {
          envMap.set(variable.key.trim(), variable.value);
        }
      }
    }
  }

  const unresolved = new Set<string>();
  const resolvedUrl = resolveDemoTokens(
    request.url,
    envMap,
    request.allowedSecretIds,
    state.secretValues,
    unresolved
  );

  const queryParams = new URLSearchParams();
  for (const param of request.params) {
    if (!param.enabled || !param.key.trim()) continue;
    const k = resolveDemoTokens(
      param.key,
      envMap,
      request.allowedSecretIds,
      state.secretValues,
      unresolved
    );
    const v = resolveEntryValue(
      param,
      envMap,
      request.allowedSecretIds,
      state.secretValues,
      unresolved
    );
    queryParams.append(k, v);
  }

  const resolvedHeaders: Record<string, string> = {};
  for (const header of request.headers) {
    if (!header.enabled || !header.key.trim()) continue;
    const k = resolveDemoTokens(
      header.key,
      envMap,
      request.allowedSecretIds,
      state.secretValues,
      unresolved
    );
    const v = resolveEntryValue(
      header,
      envMap,
      request.allowedSecretIds,
      state.secretValues,
      unresolved
    );
    resolvedHeaders[k] = v;
  }

  let bodyPayload: string | undefined;
  if (request.body.kind === "formUrlEncoded") {
    const form = new URLSearchParams();
    for (const field of request.body.form) {
      if (!field.enabled || !field.key.trim()) continue;
      const k = resolveDemoTokens(
        field.key,
        envMap,
        request.allowedSecretIds,
        state.secretValues,
        unresolved
      );
      const v = resolveEntryValue(
        field,
        envMap,
        request.allowedSecretIds,
        state.secretValues,
        unresolved
      );
      form.append(k, v);
    }
    bodyPayload = form.toString();
  } else if (request.body.kind !== "none" && request.body.text) {
    bodyPayload = resolveDemoTokens(
      request.body.text,
      envMap,
      request.allowedSecretIds,
      state.secretValues,
      unresolved
    );
  }

  if (unresolved.size > 0) {
    const message = "request contains unresolved or unauthorized variables";
    return {
      requestId: request.id,
      status: 0,
      statusText: "",
      httpVersion: "",
      latencyMs: 0,
      sizeBytes: 0,
      headers: [],
      body: {
        kind: "text",
        text: message,
        base64: null
      },
      unresolvedVariables: Array.from(unresolved),
      error: message
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(resolvedUrl);
    queryParams.forEach((value, key) => {
      parsedUrl.searchParams.append(key, value);
    });
  } catch {
    const message = "invalid URL";
    return {
      requestId: request.id,
      status: 0,
      statusText: "",
      httpVersion: "",
      latencyMs: 0,
      sizeBytes: 0,
      headers: [],
      body: { kind: "text", text: message, base64: null },
      unresolvedVariables: [],
      error: message
    };
  }

  const started = performance.now();
  let responsePayload: ResponsePayload;

  try {
    const controller = new AbortController();
    const timeout = payload.timeoutMs ?? request.timeoutMs;
    const timer =
      timeout && timeout > 0
        ? setTimeout(() => controller.abort(), timeout)
        : null;

    const res = await fetch(parsedUrl.toString(), {
      method: request.method,
      headers: resolvedHeaders,
      body:
        request.method === "GET" || request.method === "HEAD"
          ? undefined
          : bodyPayload,
      redirect: payload.followRedirects ? "follow" : "manual",
      signal: controller.signal
    });

    if (timer) clearTimeout(timer);

    const text = await res.text();
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const sizeBytes = new TextEncoder().encode(text).byteLength;

    let kind: "json" | "text" = "text";
    let formatted = text;
    try {
      const parsed = JSON.parse(text);
      formatted = JSON.stringify(parsed, null, 2);
      kind = "json";
    } catch {
      // Plain text response
    }

    const headers: Array<{ name: string; value: string }> = [];
    res.headers.forEach((value, name) => {
      headers.push({ name, value });
    });

    responsePayload = {
      requestId: request.id,
      status: res.status,
      statusText: res.statusText || (res.ok ? "OK" : ""),
      httpVersion: "HTTP/2.0",
      latencyMs,
      sizeBytes,
      headers,
      body: {
        kind,
        text: formatted,
        base64: null
      },
      unresolvedVariables: [],
      error: null
    };
  } catch {
    // Browser preview fallback when CORS or network sandboxing blocks direct fetch
    const latencyMs = Math.max(18, Math.round(performance.now() - started));
    const simulatedBody = JSON.stringify(
      {
        mode: "Chapar Web Preview Simulation",
        note: "In the native Tauri desktop app, Rust executes this request directly without browser CORS limits.",
        dispatched: {
          method: request.method,
          url: parsedUrl.toString(),
          headersCount: Object.keys(resolvedHeaders).length,
          bodyKind: request.body.kind,
          hasBody: Boolean(bodyPayload)
        },
        timestamp: new Date().toISOString()
      },
      null,
      2
    );

    responsePayload = {
      requestId: request.id,
      status: 200,
      statusText: "OK (Simulated)",
      httpVersion: "HTTP/1.1",
      latencyMs,
      sizeBytes: new TextEncoder().encode(simulatedBody).byteLength,
      headers: [
        { name: "content-type", value: "application/json; charset=utf-8" },
        { name: "x-chapar-runtime", value: "web-preview-sandbox" }
      ],
      body: {
        kind: "json",
        text: simulatedBody,
        base64: null
      },
      unresolvedVariables: [],
      error: null
    };
  }

  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    requestId: request.id,
    environmentId,
    requestSnapshot: structuredClone(request),
    status: responsePayload.status,
    latencyMs: responsePayload.latencyMs,
    sizeBytes: responsePayload.sizeBytes,
    response: responsePayload,
    createdAt: new Date().toISOString().replace("T", " ").slice(0, 19)
  };

  state.history = [entry, ...state.history].slice(0, 200);
  saveDemoState(state);

  return responsePayload;
}

export async function invokeCommand<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (isTauri) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<T>(command, args);
  }

  const state = loadDemoState();
  const now = new Date().toISOString();

  switch (command) {
    case "list_environments":
      return structuredClone(state.environments) as T;

    case "get_active_environment_id":
      return state.activeEnvironmentId as T;

    case "set_active_environment": {
      const id = (args?.id as string | null) ?? null;
      state.activeEnvironmentId = id;
      saveDemoState(state);
      return undefined as T;
    }

    case "save_environment": {
      const { environment } = args?.payload as SaveEnvironmentPayload;
      const saved: Environment = {
        ...structuredClone(environment),
        id: environment.id.trim() || crypto.randomUUID(),
        name: environment.name.trim(),
        variables: environment.variables.filter((v) => v.key.trim() !== ""),
        createdAt: environment.createdAt || now,
        updatedAt: now
      };
      const idx = state.environments.findIndex((e) => e.id === saved.id);
      if (idx >= 0) {
        state.environments[idx] = saved;
      } else {
        state.environments.push(saved);
      }
      saveDemoState(state);
      return saved as T;
    }

    case "delete_environment": {
      const id = args?.id as string;
      state.environments = state.environments.filter((e) => e.id !== id);
      if (state.activeEnvironmentId === id) {
        state.activeEnvironmentId = null;
      }
      saveDemoState(state);
      return undefined as T;
    }

    case "list_collections":
      return structuredClone(state.collections) as T;

    case "create_collection": {
      const payload = args?.payload as CreateCollectionPayload;
      const col: Collection = {
        id: crypto.randomUUID(),
        name: payload.name.trim(),
        parentId: payload.parentId,
        position: payload.position ?? state.collections.length,
        createdAt: now,
        updatedAt: now
      };
      state.collections.push(col);
      saveDemoState(state);
      return col as T;
    }

    case "update_collection": {
      const payload = args?.payload as UpdateCollectionPayload;
      const idx = state.collections.findIndex((c) => c.id === payload.id);
      if (idx < 0) throw new Error("collection not found");
      const updated: Collection = {
        ...state.collections[idx],
        name: payload.name.trim(),
        position: payload.position ?? state.collections[idx].position,
        updatedAt: now
      };
      state.collections[idx] = updated;
      saveDemoState(state);
      return updated as T;
    }

    case "delete_collection": {
      const id = args?.id as string;
      state.collections = state.collections.filter((c) => c.id !== id);
      state.requests = state.requests.map((r) =>
        r.collectionId === id ? { ...r, collectionId: null } : r
      );
      saveDemoState(state);
      return undefined as T;
    }

    case "list_requests": {
      const collectionId = (args?.collectionId as string | null) ?? null;
      const filtered =
        collectionId === null
          ? state.requests
          : state.requests.filter((r) => r.collectionId === collectionId);
      return structuredClone(filtered) as T;
    }

    case "save_request": {
      const { request } = args?.payload as SaveRequestPayload;
      const saved: ApiRequest = {
        ...structuredClone(request),
        id: request.id.trim() || crypto.randomUUID(),
        name: request.name.trim() || "Untitled",
        updatedAt: now,
        createdAt: request.createdAt || now
      };
      const idx = state.requests.findIndex((r) => r.id === saved.id);
      if (idx >= 0) {
        state.requests[idx] = saved;
      } else {
        state.requests.push(saved);
      }
      saveDemoState(state);
      return saved as T;
    }

    case "delete_request": {
      const id = args?.id as string;
      state.requests = state.requests.filter((r) => r.id !== id);
      saveDemoState(state);
      return undefined as T;
    }

    case "list_secret_metadata":
      return structuredClone(state.secretMetadata) as T;

    case "save_secret": {
      const payload = args?.payload as StoreSecretPayload;
      const id = payload.id.trim();
      const label = payload.label?.trim() ? payload.label.trim() : id;
      state.secretValues[id] = payload.value;
      const meta: SecretMetadata = {
        id,
        label,
        createdAt: now
      };
      const idx = state.secretMetadata.findIndex((m) => m.id === id);
      if (idx >= 0) {
        state.secretMetadata[idx] = meta;
      } else {
        state.secretMetadata.push(meta);
      }
      saveDemoState(state);
      return meta as T;
    }

    case "delete_secret": {
      const id = args?.id as string;
      delete state.secretValues[id];
      state.secretMetadata = state.secretMetadata.filter((m) => m.id !== id);
      saveDemoState(state);
      return undefined as T;
    }

    case "secret_exists": {
      const id = args?.id as string;
      return Boolean(state.secretValues[id]) as T;
    }

    case "list_history": {
      const limit = (args?.limit as number | null) ?? 100;
      return structuredClone(state.history.slice(0, limit)) as T;
    }

    case "clear_history": {
      state.history = [];
      saveDemoState(state);
      return undefined as T;
    }

    case "export_data": {
      const bundle: ExportBundle = {
        exportedAt: now,
        collections: structuredClone(state.collections),
        requests: structuredClone(state.requests),
        environments: structuredClone(state.environments),
        secretMetadata: structuredClone(state.secretMetadata)
      };
      return bundle as T;
    }

    case "import_data": {
      const bundle = args?.bundle as ExportBundle;
      for (const col of bundle.collections ?? []) {
        const idx = state.collections.findIndex((c) => c.id === col.id);
        if (idx >= 0) state.collections[idx] = col;
        else state.collections.push(col);
      }
      for (const req of bundle.requests ?? []) {
        const idx = state.requests.findIndex((r) => r.id === req.id);
        if (idx >= 0) state.requests[idx] = req;
        else state.requests.push(req);
      }
      for (const env of bundle.environments ?? []) {
        const idx = state.environments.findIndex((e) => e.id === env.id);
        if (idx >= 0) state.environments[idx] = env;
        else state.environments.push(env);
      }
      for (const meta of bundle.secretMetadata ?? []) {
        const idx = state.secretMetadata.findIndex((m) => m.id === meta.id);
        if (idx >= 0) state.secretMetadata[idx] = meta;
        else state.secretMetadata.push(meta);
      }
      saveDemoState(state);
      return `Imported ${bundle.collections?.length ?? 0} collections, ${bundle.requests?.length ?? 0} requests, ${bundle.environments?.length ?? 0} environments, ${bundle.secretMetadata?.length ?? 0} secret metadata entries.` as T;
    }

    case "execute_request":
      return executeDemoRequest(args?.payload as RequestPayload) as Promise<T>;

    default:
      throw new Error(`Unsupported command: ${command}`);
  }
}

export { isTauri };
