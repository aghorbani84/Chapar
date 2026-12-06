import { writable } from "svelte/store";
import { newId } from "#lib/utils/id.ts";
import type {
  ApiRequest,
  HttpMethod,
  KeyValueEntry,
  RequestBodyKind
} from "#lib/types/api.ts";

export interface RequestEditorState {
  id: string;
  name: string;
  collectionId: string | null;
  method: HttpMethod;
  url: string;
  environmentId: string;
  params: KeyValueEntry[];
  headers: KeyValueEntry[];
  bodyKind: RequestBodyKind;
  bodyText: string;
  bodyForm: KeyValueEntry[];
  timeoutMs: string;
  followRedirects: boolean;
  maxRedirects: string;
  allowedSecretIds: string[];
  position: number;
  createdAt: string;
  updatedAt: string;
}

export function newRequestDraft(collectionId: string | null): RequestEditorState {
  const now = new Date().toISOString();

  return {
    id: newId(),
    name: "New Request",
    collectionId,
    method: "GET",
    url: "https://api.github.com/zen",
    environmentId: "",
    params: [],
    headers: [],
    bodyKind: "none",
    bodyText: "",
    bodyForm: [],
    timeoutMs: "",
    followRedirects: true,
    maxRedirects: "10",
    allowedSecretIds: [],
    position: 0,
    createdAt: now,
    updatedAt: now
  };
}

export function requestToEditor(request: ApiRequest): RequestEditorState {
  return {
    id: request.id,
    name: request.name,
    collectionId: request.collectionId,
    method: request.method,
    url: request.url,
    environmentId: "",
    params: structuredClone(request.params ?? []),
    headers: structuredClone(request.headers ?? []),
    bodyKind: request.body.kind,
    bodyText: request.body.text ?? "",
    bodyForm: structuredClone(request.body.form ?? []),
    timeoutMs:
      request.timeoutMs === null || request.timeoutMs === undefined
        ? ""
        : String(request.timeoutMs),
    followRedirects: request.followRedirects ?? true,
    maxRedirects: "10",
    allowedSecretIds: [...(request.allowedSecretIds ?? [])],
    position: request.position,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt
  };
}

function extractSecretIds(input: string): string[] {
  const ids: string[] = [];
  const regex = /{{\s*secret:\s*([A-Za-z0-9_:.-]+)\s*}}/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    const id = match[1];
    if (id) {
      ids.push(id.trim());
    }
  }

  return ids;
}

function collectSecretsFromEntries(
  entries: KeyValueEntry[],
  allowed: Set<string>
): void {
  for (const entry of entries) {
    if (entry.secretId) {
      allowed.add(entry.secretId);
    }
    for (const id of extractSecretIds(entry.key)) {
      allowed.add(id);
    }
    for (const id of extractSecretIds(entry.value)) {
      allowed.add(id);
    }
  }
}

function computeAllowedSecretIds(state: RequestEditorState): string[] {
  const allowed = new Set<string>(state.allowedSecretIds);

  collectSecretsFromEntries(state.params, allowed);
  collectSecretsFromEntries(state.headers, allowed);
  collectSecretsFromEntries(state.bodyForm, allowed);

  for (const id of extractSecretIds(state.url)) {
    allowed.add(id);
  }

  for (const id of extractSecretIds(state.bodyText)) {
    allowed.add(id);
  }

  return Array.from(allowed);
}

export function editorToRequest(state: RequestEditorState): ApiRequest {
  const timeoutValue =
    state.timeoutMs.trim() === "" ? null : Number(state.timeoutMs);

  return {
    id: state.id,
    collectionId: state.collectionId,
    name: state.name.trim() === "" ? "Untitled" : state.name.trim(),
    method: state.method,
    url: state.url.trim(),
    params: state.params,
    headers: state.headers,
    body: {
      kind: state.bodyKind,
      text: state.bodyText,
      form: state.bodyForm
    },
    allowedSecretIds: computeAllowedSecretIds(state),
    timeoutMs:
      timeoutValue !== null && Number.isFinite(timeoutValue) && timeoutValue > 0
        ? Math.round(timeoutValue)
        : null,
    followRedirects: state.followRedirects,
    position: state.position,
    createdAt: state.createdAt,
    updatedAt: new Date().toISOString()
  };
}

export function generateCurlSnippet(state: RequestEditorState): string {
  const parts: string[] = [`curl -X ${state.method}`];

  const enabledParams = state.params.filter((p) => p.enabled && p.key.trim());
  let fullUrl = state.url.trim() || "https://example.com";
  if (enabledParams.length > 0) {
    const qs = enabledParams
      .map(
        (p) =>
          `${encodeURIComponent(p.key.trim())}=${encodeURIComponent(
            p.secretId ? `{{secret:${p.secretId}}}` : p.value
          )}`
      )
      .join("&");
    fullUrl += (fullUrl.includes("?") ? "&" : "?") + qs;
  }
  parts.push(`'${fullUrl.replace(/'/g, "'\\''")}'`);

  for (const h of state.headers) {
    if (!h.enabled || !h.key.trim()) continue;
    const val = h.secretId ? `{{secret:${h.secretId}}}` : h.value;
    parts.push(`-H '${h.key.trim()}: ${val.replace(/'/g, "'\\''")}'`);
  }

  if (state.bodyKind === "json" && state.bodyText.trim()) {
    if (!state.headers.some((h) => h.enabled && h.key.toLowerCase() === "content-type")) {
      parts.push(`-H 'Content-Type: application/json'`);
    }
    parts.push(`--data-raw '${state.bodyText.replace(/'/g, "'\\''")}'`);
  } else if ((state.bodyKind === "text" || state.bodyKind === "raw") && state.bodyText) {
    parts.push(`--data-raw '${state.bodyText.replace(/'/g, "'\\''")}'`);
  } else if (state.bodyKind === "formUrlEncoded") {
    for (const f of state.bodyForm) {
      if (!f.enabled || !f.key.trim()) continue;
      const val = f.secretId ? `{{secret:${f.secretId}}}` : f.value;
      parts.push(
        `--data-urlencode '${f.key.trim()}=${val.replace(/'/g, "'\\''")}'`
      );
    }
  }

  if (state.followRedirects) {
    parts.push("-L");
  }

  return parts.join(" \\\n  ");
}

function createRequestEditorStore() {
  const { subscribe, set, update } = writable<RequestEditorState>(
    newRequestDraft(null)
  );

  return {
    subscribe,
    set,
    update
  };
}

export const requestEditor = createRequestEditorStore();
