<script lang="ts">
  import { onMount } from "svelte";
  import {
    Check,
    Code2,
    Loader2,
    Play,
    Plus,
    Save,
    Settings2,
    Sparkles,
    Trash2
  } from "@lucide/svelte";
  import { get } from "svelte/store";
  import MonacoEditor from "#lib/components/MonacoEditor.svelte";
  import KeyValueEditor from "#lib/components/KeyValueEditor.svelte";
  import {
    requestEditor,
    editorToRequest,
    generateCurlSnippet,
    newRequestDraft
  } from "#lib/stores/requestEditor.ts";
  import { responseStore } from "#lib/stores/response.ts";
  import {
    activeEnvironmentId,
    environments,
    loadEnvironments
  } from "#lib/stores/environments.ts";
  import {
    collections,
    selectedCollectionId
  } from "#lib/stores/collections.ts";
  import { loadRequests, selectedRequestId } from "#lib/stores/requests.ts";
  import { loadHistory } from "#lib/stores/history.ts";
  import { loadSecrets, secretMetadata } from "#lib/stores/secrets.ts";
  import { api } from "#lib/services/api.ts";
  import type {
    HttpMethod,
    KeyValueEntry,
    RequestBodyKind,
    RequestPayload
  } from "#lib/types/api.ts";

  type EditorTab = "params" | "headers" | "body" | "options";

  let activeTab = $state<EditorTab>("params");
  let name = $state("New Request");
  let collectionId = $state<string | null>(null);
  let method = $state<HttpMethod>("GET");
  let url = $state("https://api.github.com/zen");
  let environmentId = $state("");
  let params = $state<KeyValueEntry[]>([]);
  let headers = $state<KeyValueEntry[]>([]);
  let bodyKind = $state<RequestBodyKind>("none");
  let bodyText = $state("");
  let bodyForm = $state<KeyValueEntry[]>([]);
  let timeoutMs = $state("");
  let followRedirects = $state(true);
  let maxRedirects = $state("10");
  let saveStatus = $state("");
  let curlCopied = $state(false);

  const methodColors: Record<HttpMethod, string> = {
    GET: "text-emerald-400",
    POST: "text-sky-400",
    PUT: "text-amber-400",
    PATCH: "text-violet-400",
    DELETE: "text-rose-400",
    HEAD: "text-teal-400",
    OPTIONS: "text-neutral-300"
  };

  let enabledParamsCount = $derived(
    params.filter((item) => item.enabled && item.key.trim() !== "").length
  );
  let enabledHeadersCount = $derived(
    headers.filter((item) => item.enabled && item.key.trim() !== "").length
  );

  onMount(() => {
    loadEnvironments();
    loadSecrets();

    const unsubscribe = requestEditor.subscribe((state) => {
      name = state.name;
      collectionId = state.collectionId;
      method = state.method;
      url = state.url;
      environmentId = state.environmentId;
      params = state.params;
      headers = state.headers;
      bodyKind = state.bodyKind;
      bodyText = state.bodyText;
      bodyForm = state.bodyForm;
      timeoutMs = state.timeoutMs;
      followRedirects = state.followRedirects;
      maxRedirects = state.maxRedirects;
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (url.trim() !== "" && !get(responseStore).busy) {
          execute();
        }
      } else if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault();
        save();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      unsubscribe();
      window.removeEventListener("keydown", onKeyDown);
    };
  });

  function syncStore() {
    requestEditor.update((current) => ({
      ...current,
      name,
      collectionId,
      method,
      url,
      environmentId,
      params,
      headers,
      bodyKind,
      bodyText,
      bodyForm,
      timeoutMs,
      followRedirects,
      maxRedirects
    }));
  }

  $effect(() => {
    bodyText;
    syncStore();
  });

  function newDraft() {
    requestEditor.set(newRequestDraft(get(selectedCollectionId)));
    selectedRequestId.set(null);
    saveStatus = "";
  }

  function formatJsonBody() {
    if (!bodyText.trim()) return;
    try {
      const parsed = JSON.parse(bodyText);
      bodyText = JSON.stringify(parsed, null, 2);
      syncStore();
      saveStatus = "JSON formatted.";
    } catch {
      saveStatus = "Invalid JSON syntax.";
    }
  }

  async function copyCurl() {
    syncStore();
    try {
      const snippet = generateCurlSnippet(get(requestEditor));
      await navigator.clipboard.writeText(snippet);
      curlCopied = true;
      setTimeout(() => {
        curlCopied = false;
      }, 2000);
    } catch {
      saveStatus = "Clipboard copy unavailable.";
    }
  }

  async function save() {
    syncStore();

    try {
      const state = get(requestEditor);
      const request = editorToRequest(state);
      const saved = await api.saveRequest({ request });

      requestEditor.update((current) => ({
        ...current,
        id: saved.id,
        name: saved.name,
        collectionId: saved.collectionId,
        position: saved.position,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt
      }));

      selectedRequestId.set(saved.id);
      await loadRequests(get(selectedCollectionId));

      saveStatus = "Saved";
      setTimeout(() => {
        if (saveStatus === "Saved") saveStatus = "";
      }, 2500);
    } catch (error) {
      saveStatus = String(error);
    }
  }

  async function remove() {
    syncStore();

    const state = get(requestEditor);
    if (!state.id) {
      return;
    }

    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this saved request?")
    ) {
      return;
    }

    try {
      await api.deleteRequest(state.id);

      if (get(selectedRequestId) === state.id) {
        selectedRequestId.set(null);
      }

      requestEditor.set(newRequestDraft(get(selectedCollectionId)));
      await loadRequests(get(selectedCollectionId));

      saveStatus = "Deleted";
    } catch (error) {
      saveStatus = String(error);
    }
  }

  async function execute() {
    syncStore();
    responseStore.start();

    try {
      const state = get(requestEditor);
      const request = editorToRequest(state);

      const selectedEnvironmentId =
        state.environmentId.trim() === ""
          ? get(activeEnvironmentId)
          : state.environmentId.trim();

      const parsedMaxRedirects = Number(state.maxRedirects);

      const payload: RequestPayload = {
        request,
        environmentId: selectedEnvironmentId,
        timeoutMs: request.timeoutMs,
        followRedirects: request.followRedirects,
        maxRedirects:
          Number.isFinite(parsedMaxRedirects) && parsedMaxRedirects >= 0
            ? Math.round(parsedMaxRedirects)
            : 10
      };

      const response = await api.executeRequest(payload);
      responseStore.success(response);
      loadHistory();
    } catch (error) {
      responseStore.failure(error);
    }
  }

  function onCollectionSelect(event: Event) {
    const val = (event.currentTarget as HTMLSelectElement).value;
    collectionId = val === "" ? null : val;
    syncStore();
  }
</script>

<section class="flex h-full flex-col overflow-hidden bg-neutral-950">
  <div class="border-b border-neutral-800/90 px-4 py-3">
    <div class="flex flex-wrap items-center gap-2">
      <input
        class="w-56 rounded-lg border border-neutral-800 bg-neutral-900/80 px-3 py-1.5 text-xs font-medium text-neutral-100 placeholder-neutral-500 focus:border-emerald-500/60 focus:outline-none"
        placeholder="Request name"
        bind:value={name}
        oninput={syncStore}
      />

      <select
        class="rounded-lg border border-neutral-800 bg-neutral-900/80 px-2.5 py-1.5 text-xs text-neutral-300 focus:border-emerald-500/60 focus:outline-none"
        value={collectionId ?? ""}
        onchange={onCollectionSelect}
        title="Target collection"
      >
        <option value="">Unassigned</option>
        {#each $collections as col (col.id)}
          <option value={col.id}>{col.name}</option>
        {/each}
      </select>

      <div class="ml-auto flex items-center gap-1.5">
        {#if saveStatus}
          <span class="mr-2 text-xs text-emerald-400/90">{saveStatus}</span>
        {/if}

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-300 transition hover:border-neutral-700 hover:bg-neutral-800 hover:text-white"
          title="Copy as cURL"
          onclick={copyCurl}
        >
          {#if curlCopied}
            <Check size={13} class="text-emerald-400" />
            <span class="text-emerald-400">Copied cURL</span>
          {:else}
            <Code2 size={13} />
            <span>cURL</span>
          {/if}
        </button>

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
          onclick={newDraft}
        >
          <Plus size={13} />
          New
        </button>

        <button
          class="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
          title="Save request (Ctrl/Cmd+S)"
          onclick={save}
        >
          <Save size={13} />
          Save
        </button>

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-400 transition hover:border-rose-900/60 hover:text-rose-400"
          title="Delete request"
          onclick={remove}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>

    <div class="mt-2.5 flex items-center gap-2">
      <select
        class="w-28 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 font-mono text-xs font-bold focus:border-emerald-500/60 focus:outline-none {methodColors[
          method
        ]}"
        bind:value={method}
        onchange={syncStore}
      >
        <option value="GET">GET</option>
        <option value="POST">POST</option>
        <option value="PUT">PUT</option>
        <option value="PATCH">PATCH</option>
        <option value="DELETE">DELETE</option>
        <option value="HEAD">HEAD</option>
        <option value="OPTIONS">OPTIONS</option>
      </select>

      <input
        class="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3.5 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-500 focus:border-emerald-500/60 focus:outline-none"
        placeholder={"https://api.example.com/v1/users or {{base_url}}/users"}
        bind:value={url}
        oninput={syncStore}
        onkeydown={(e) => {
          if (e.key === "Enter" && url.trim() !== "" && !$responseStore.busy) {
            execute();
          }
        }}
      />

      <button
        class="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-950 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
        title="Send Request (Ctrl/Cmd+Enter)"
        onclick={execute}
        disabled={url.trim() === "" || $responseStore.busy}
      >
        {#if $responseStore.busy}
          <Loader2 size={14} class="animate-spin" />
          Sending…
        {:else}
          <Play size={14} />
          Send
        {/if}
      </button>
    </div>
  </div>

  <div class="flex items-center justify-between border-b border-neutral-800/90 px-4">
    <div class="flex items-center gap-1">
      <button
        class="border-b-2 px-3 py-2.5 text-xs font-medium transition {activeTab ===
        'params'
          ? 'border-emerald-400 text-emerald-300'
          : 'border-transparent text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "params")}
      >
        Query Params
        {#if enabledParamsCount > 0}
          <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
            {enabledParamsCount}
          </span>
        {/if}
      </button>

      <button
        class="border-b-2 px-3 py-2.5 text-xs font-medium transition {activeTab ===
        'headers'
          ? 'border-emerald-400 text-emerald-300'
          : 'border-transparent text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "headers")}
      >
        Headers
        {#if enabledHeadersCount > 0}
          <span class="ml-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
            {enabledHeadersCount}
          </span>
        {/if}
      </button>

      <button
        class="border-b-2 px-3 py-2.5 text-xs font-medium transition {activeTab ===
        'body'
          ? 'border-emerald-400 text-emerald-300'
          : 'border-transparent text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "body")}
      >
        Body
        {#if bodyKind !== "none"}
          <span class="ml-1 rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[10px] uppercase text-sky-400">
            {bodyKind === "formUrlEncoded" ? "form" : bodyKind}
          </span>
        {/if}
      </button>

      <button
        class="flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition {activeTab ===
        'options'
          ? 'border-emerald-400 text-emerald-300'
          : 'border-transparent text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "options")}
      >
        <Settings2 size={13} />
        Options
      </button>
    </div>

    {#if activeTab === "body"}
      <div class="flex items-center gap-2 py-1.5">
        <select
          class="rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 focus:border-emerald-500/60 focus:outline-none"
          bind:value={bodyKind}
          onchange={syncStore}
        >
          <option value="none">None</option>
          <option value="json">JSON</option>
          <option value="formUrlEncoded">Form URL-Encoded</option>
          <option value="text">Plain Text</option>
          <option value="raw">Raw</option>
        </select>

        {#if bodyKind === "json"}
          <button
            class="flex items-center gap-1 rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
            onclick={formatJsonBody}
          >
            <Sparkles size={12} />
            Prettify
          </button>
        {/if}
      </div>
    {/if}
  </div>

  <div class="flex-1 overflow-y-auto p-4">
    {#if activeTab === "params"}
      <KeyValueEditor
        entries={params}
        secrets={$secretMetadata}
        keyPlaceholder="Parameter name (e.g. page)"
        valuePlaceholder={"Parameter value or {{variable}}"}
        onChange={(next) => {
          params = next;
          syncStore();
        }}
      />
    {:else if activeTab === "headers"}
      <KeyValueEditor
        entries={headers}
        secrets={$secretMetadata}
        keyPlaceholder="Header name (e.g. Authorization)"
        valuePlaceholder={"Header value or {{secret:id}}"}
        onChange={(next) => {
          headers = next;
          syncStore();
        }}
      />
    {:else if activeTab === "body"}
      {#if bodyKind === "none"}
        <div class="flex h-full min-h-36 items-center justify-center rounded-xl border border-dashed border-neutral-800/80 text-xs text-neutral-500">
          This request does not send a body payload. Choose JSON, Form URL-Encoded, Text, or Raw above.
        </div>
      {:else if bodyKind === "formUrlEncoded"}
        <KeyValueEditor
          entries={bodyForm}
          secrets={$secretMetadata}
          keyPlaceholder="Form field key"
          valuePlaceholder="Form field value"
          onChange={(next) => {
            bodyForm = next;
            syncStore();
          }}
        />
      {:else}
        <div class="h-full min-h-48">
          <MonacoEditor
            bind:value={bodyText}
            language={bodyKind === "json" ? "json" : "plaintext"}
            height="100%"
          />
        </div>
      {/if}
    {:else if activeTab === "options"}
      <div class="grid max-w-2xl gap-4 sm:grid-cols-2">
        <div class="rounded-xl border border-neutral-800/80 bg-neutral-900/40 p-3.5">
          <label class="block text-xs font-medium text-neutral-300" for="req-env-override">
            Environment Override
          </label>
          <p class="mt-0.5 text-[11px] text-neutral-500">
            Override the sidebar active environment for this request.
          </p>
          <select
            id="req-env-override"
            class="mt-2.5 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-200 focus:border-emerald-500/60 focus:outline-none"
            bind:value={environmentId}
            onchange={syncStore}
          >
            <option value="">Use active environment</option>
            {#each $environments as environment (environment.id)}
              <option value={environment.id}>{environment.name}</option>
            {/each}
          </select>
        </div>

        <div class="rounded-xl border border-neutral-800/80 bg-neutral-900/40 p-3.5">
          <label class="block text-xs font-medium text-neutral-300" for="req-timeout-ms">
            Timeout (ms)
          </label>
          <p class="mt-0.5 text-[11px] text-neutral-500">
            Abort if the remote host does not respond in time.
          </p>
          <input
            id="req-timeout-ms"
            type="number"
            min="0"
            class="mt-2.5 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-200 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
            placeholder="Default (no custom limit)"
            bind:value={timeoutMs}
            oninput={syncStore}
          />
        </div>

        <div class="rounded-xl border border-neutral-800/80 bg-neutral-900/40 p-3.5">
          <div class="flex items-center justify-between">
            <div>
              <label class="block text-xs font-medium text-neutral-300" for="req-follow-redirects">
                Follow HTTP Redirects
              </label>
              <p class="mt-0.5 text-[11px] text-neutral-500">
                Automatically follow 3xx Location responses.
              </p>
            </div>
            <input
              id="req-follow-redirects"
              type="checkbox"
              class="h-4 w-4 accent-emerald-500"
              bind:checked={followRedirects}
              onchange={syncStore}
            />
          </div>
        </div>

        <div class="rounded-xl border border-neutral-800/80 bg-neutral-900/40 p-3.5">
          <label class="block text-xs font-medium text-neutral-300" for="req-max-redirects">
            Max Redirect Hops
          </label>
          <p class="mt-0.5 text-[11px] text-neutral-500">
            Maximum redirect chain depth when redirects are enabled.
          </p>
          <input
            id="req-max-redirects"
            type="number"
            min="0"
            max="50"
            disabled={!followRedirects}
            class="mt-2.5 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-200 focus:border-emerald-500/60 focus:outline-none disabled:opacity-40"
            bind:value={maxRedirects}
            oninput={syncStore}
          />
        </div>
      </div>
    {/if}
  </div>
</section>
