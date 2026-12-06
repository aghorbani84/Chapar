<script lang="ts">
  import { onMount } from "svelte";
  import {
    Check,
    Copy,
    Database,
    FileText,
    Folder,
    HardDrive,
    History,
    Pencil,
    Plus,
    Search,
    Send,
    ShieldCheck,
    Trash2,
    X
  } from "@lucide/svelte";
  import { appView, type AppView } from "#lib/stores/ui.ts";
  import {
    collections,
    createCollection,
    deleteCollectionById,
    loadCollections,
    renameCollectionById,
    selectedCollectionId
  } from "#lib/stores/collections.ts";
  import {
    deleteRequestById,
    duplicateRequestById,
    loadRequests,
    newRequest,
    requests,
    selectRequestById,
    selectedRequestId
  } from "#lib/stores/requests.ts";
  import {
    activeEnvironmentId,
    environments,
    setActiveEnvironment
  } from "#lib/stores/environments.ts";
  import type { HttpMethod } from "#lib/types/api.ts";

  let newCollectionName = $state("");
  let searchQuery = $state("");
  let editingCollectionId = $state<string | null>(null);
  let editingCollectionName = $state("");

  const items: Array<{
    id: AppView;
    label: string;
    icon: typeof Send;
  }> = [
    { id: "requests", label: "Requests", icon: Send },
    { id: "environments", label: "Environments", icon: Database },
    { id: "secrets", label: "Secrets Vault", icon: ShieldCheck },
    { id: "history", label: "History", icon: History },
    { id: "data", label: "Export / Import", icon: HardDrive }
  ];

  const methodColors: Record<HttpMethod, string> = {
    GET: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    POST: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    PUT: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    PATCH: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    DELETE: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    HEAD: "text-teal-400 bg-teal-500/10 border-teal-500/20",
    OPTIONS: "text-neutral-300 bg-neutral-500/10 border-neutral-500/20"
  };

  let filteredRequests = $derived(
    searchQuery.trim() === ""
      ? $requests
      : $requests.filter(
          (req) =>
            req.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
            req.url.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
            req.method.toLowerCase().includes(searchQuery.trim().toLowerCase())
        )
  );

  onMount(() => {
    loadCollections();

    const unsubscribe = selectedCollectionId.subscribe((collectionId) => {
      loadRequests(collectionId);
    });

    return unsubscribe;
  });

  async function onCreateCollection() {
    if (!newCollectionName.trim()) return;
    await createCollection(newCollectionName);
    newCollectionName = "";
  }

  function startRenameCollection(id: string, currentName: string) {
    editingCollectionId = id;
    editingCollectionName = currentName;
  }

  async function commitRenameCollection() {
    if (!editingCollectionId) return;
    if (editingCollectionName.trim()) {
      await renameCollectionById(editingCollectionId, editingCollectionName);
    }
    editingCollectionId = null;
    editingCollectionName = "";
  }

  async function onDeleteCollection(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this collection?")
    ) {
      return;
    }

    await deleteCollectionById(id);
  }

  async function onDeleteRequest(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this request?")
    ) {
      return;
    }

    await deleteRequestById(id);
  }

  async function onActiveEnvironmentChange(event: Event) {
    const val = (event.currentTarget as HTMLSelectElement).value;
    await setActiveEnvironment(val === "" ? null : val);
  }
</script>

<aside class="flex h-full w-72 shrink-0 flex-col border-r border-neutral-800/90 bg-neutral-950">
  <div class="flex items-center gap-3 border-b border-neutral-800/90 px-4 py-3.5">
    <img
      src="./logo.png"
      alt="Chapar"
      class="h-9 w-9 rounded-xl border border-emerald-500/20 shadow-sm shadow-emerald-950/60"
    />
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <p class="truncate text-sm font-semibold tracking-wide text-neutral-100">
          Chapar
        </p>
        <span class="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
          v0.2
        </span>
      </div>
      <p class="truncate text-[11px] text-neutral-500">
        Local-first courier API client
      </p>
    </div>
  </div>

  <div class="border-b border-neutral-800/90 px-3 py-2.5">
    <label class="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500" for="sidebar-env-select">
      Active Environment
    </label>
    <select
      id="sidebar-env-select"
      class="w-full rounded-lg border border-neutral-800 bg-neutral-900/90 px-2.5 py-1.5 text-xs text-neutral-200 transition focus:border-emerald-500/60 focus:outline-none"
      value={$activeEnvironmentId ?? ""}
      onchange={onActiveEnvironmentChange}
    >
      <option value="">No active environment</option>
      {#each $environments as env (env.id)}
        <option value={env.id}>{env.name}</option>
      {/each}
    </select>
  </div>

  <nav class="space-y-0.5 border-b border-neutral-800/90 p-2">
    {#each items as item}
      <button
        class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors {$appView ===
        item.id
          ? 'bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-500/25'
          : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200'}"
        onclick={() => appView.set(item.id)}
      >
        <item.icon size={15} />
        <span>{item.label}</span>
      </button>
    {/each}
  </nav>

  {#if $appView === "requests"}
    <div class="flex flex-1 flex-col overflow-hidden p-3">
      <div class="flex gap-1.5">
        <input
          class="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-900/90 px-2.5 py-1.5 text-xs text-neutral-100 placeholder-neutral-500 focus:border-emerald-500/60 focus:outline-none"
          placeholder="New collection…"
          bind:value={newCollectionName}
          onkeydown={(e) => e.key === "Enter" && onCreateCollection()}
        />

        <button
          class="flex items-center justify-center rounded-lg bg-emerald-600 px-2.5 py-1.5 text-white transition hover:bg-emerald-500 disabled:opacity-40"
          title="Create collection"
          disabled={!newCollectionName.trim()}
          onclick={onCreateCollection}
        >
          <Plus size={15} />
        </button>
      </div>

      <div class="mt-3 max-h-40 space-y-0.5 overflow-y-auto pr-0.5">
        <button
          class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition {$selectedCollectionId ===
          null
            ? 'bg-neutral-800/90 font-medium text-white'
            : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200'}"
          onclick={() => selectedCollectionId.set(null)}
        >
          <FileText size={13} class="shrink-0 text-emerald-400" />
          <span class="truncate">All Requests</span>
        </button>

        {#each $collections as collection (collection.id)}
          <div
            class="group flex items-center gap-1 rounded-lg transition {$selectedCollectionId ===
            collection.id
              ? 'bg-neutral-800/90 text-white'
              : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200'}"
          >
            {#if editingCollectionId === collection.id}
              <div class="flex flex-1 items-center gap-1 px-2 py-1">
                <input
                  class="min-w-0 flex-1 rounded border border-emerald-500/50 bg-neutral-950 px-2 py-0.5 text-xs text-white focus:outline-none"
                  bind:value={editingCollectionName}
                  onkeydown={(e) => {
                    if (e.key === "Enter") commitRenameCollection();
                    if (e.key === "Escape") editingCollectionId = null;
                  }}
                />
                <button
                  class="p-1 text-emerald-400 hover:text-emerald-300"
                  title="Save"
                  onclick={commitRenameCollection}
                >
                  <Check size={12} />
                </button>
                <button
                  class="p-1 text-neutral-400 hover:text-neutral-200"
                  title="Cancel"
                  onclick={() => (editingCollectionId = null)}
                >
                  <X size={12} />
                </button>
              </div>
            {:else}
              <button
                class="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left text-xs"
                onclick={() => selectedCollectionId.set(collection.id)}
              >
                <Folder size={13} class="shrink-0 text-amber-400/80" />
                <span class="truncate">{collection.name}</span>
              </button>

              <button
                class="p-1.5 text-neutral-500 opacity-0 transition group-hover:opacity-100 hover:text-neutral-200"
                title="Rename collection"
                onclick={() =>
                  startRenameCollection(collection.id, collection.name)}
              >
                <Pencil size={12} />
              </button>

              <button
                class="p-1.5 text-neutral-500 opacity-0 transition group-hover:opacity-100 hover:text-rose-400"
                title="Delete collection"
                onclick={() => onDeleteCollection(collection.id)}
              >
                <Trash2 size={12} />
              </button>
            {/if}
          </div>
        {/each}
      </div>

      <div class="mt-3 flex items-center gap-1.5 border-t border-neutral-800/80 pt-3">
        <div class="relative flex-1">
          <Search
            size={13}
            class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-neutral-500"
          />
          <input
            class="w-full rounded-lg border border-neutral-800 bg-neutral-900/90 py-1.5 pr-2.5 pl-7 text-xs text-neutral-200 placeholder-neutral-500 focus:border-emerald-500/60 focus:outline-none"
            placeholder="Filter requests…"
            bind:value={searchQuery}
          />
        </div>

        <button
          class="flex shrink-0 items-center gap-1 rounded-lg border border-neutral-700/80 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-emerald-500/50 hover:bg-neutral-800"
          title="New request"
          onclick={newRequest}
        >
          <Plus size={13} />
          New
        </button>
      </div>

      <div class="mt-2.5 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {#each filteredRequests as request (request.id)}
          <div
            class="group flex items-center gap-1 rounded-lg border transition {$selectedRequestId ===
            request.id
              ? 'border-neutral-700 bg-neutral-900 text-white'
              : 'border-transparent hover:bg-neutral-900/70'}"
          >
            <button
              class="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-xs"
              onclick={() => selectRequestById(request.id)}
            >
              <span
                class=" shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold {methodColors[
                  request.method
                ]}"
              >
                {request.method}
              </span>
              <span class="truncate text-neutral-200">{request.name}</span>
            </button>

            <button
              class="p-1.5 text-neutral-500 opacity-0 transition group-hover:opacity-100 hover:text-emerald-400"
              title="Duplicate request"
              onclick={() => duplicateRequestById(request.id)}
            >
              <Copy size={12} />
            </button>

            <button
              class="mr-1 p-1.5 text-neutral-500 opacity-0 transition group-hover:opacity-100 hover:text-rose-400"
              title="Delete request"
              onclick={() => onDeleteRequest(request.id)}
            >
              <Trash2 size={12} />
            </button>
          </div>
        {:else}
          <div class="mt-6 rounded-lg border border-dashed border-neutral-800/80 p-4 text-center">
            <p class="text-xs text-neutral-500">
              {searchQuery.trim() ? "No matching requests." : "No saved requests yet."}
            </p>
          </div>
        {/each}
      </div>
    </div>
  {:else}
    <div class="flex-1 p-4 text-xs leading-relaxed text-neutral-500">
      {#if $appView === "environments"}
        Manage reusable <code class="text-emerald-400">{"{{variable}}"}</code> sets and switch active environments without editing requests.
      {:else if $appView === "secrets"}
        Secrets are stored in your OS keychain and resolved exclusively in the Rust backend at dispatch time.
      {:else if $appView === "history"}
        Inspect recent executions, status codes, timings, and reload any snapshot back into the request builder.
      {:else if $appView === "data"}
        Export or restore portable JSON workspace bundles. Secret values never leave your OS keychain.
      {/if}
    </div>
  {/if}
</aside>
