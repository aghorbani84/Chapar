<script lang="ts">
  import { onMount } from "svelte";
  import { Clock, CornerUpLeft, History, Trash2 } from "@lucide/svelte";
  import MonacoEditor from "#lib/components/MonacoEditor.svelte";
  import {
    clearAllHistory,
    historyEntries,
    loadHistory,
    selectedHistory
  } from "#lib/stores/history.ts";
  import { requestEditor, requestToEditor } from "#lib/stores/requestEditor.ts";
  import { appView } from "#lib/stores/ui.ts";
  import type { HistoryEntry } from "#lib/types/api.ts";

  let entries = $state<HistoryEntry[]>([]);
  let selected = $state<HistoryEntry | null>(null);
  let status = $state("");

  onMount(() => {
    loadHistory();

    const unsubscribeEntries = historyEntries.subscribe((value) => {
      entries = value;
    });

    const unsubscribeSelected = selectedHistory.subscribe((value) => {
      selected = value;
    });

    return () => {
      unsubscribeEntries();
      unsubscribeSelected();
    };
  });

  function selectEntry(entry: HistoryEntry) {
    selectedHistory.set(entry);
  }

  function loadIntoEditor(entry: HistoryEntry) {
    requestEditor.set(requestToEditor(entry.requestSnapshot));
    appView.set("requests");
  }

  async function clearHistory() {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Clear all request history?")
    ) {
      return;
    }

    try {
      await clearAllHistory();
      status = "History cleared.";
    } catch (error) {
      status = String(error);
    }
  }

  let responseBody = $derived(
    selected?.response?.body.text ?? selected?.response?.body.base64 ?? ""
  );

  let responseLanguage = $derived(
    selected?.response?.body.kind === "json" ? "json" : "plaintext"
  );
</script>

<div class="flex h-full overflow-hidden">
  <div class="w-96 shrink-0 overflow-y-auto border-r border-neutral-800/90 p-4">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <History size={15} class="text-emerald-400" />
        <p class="text-xs font-semibold uppercase tracking-wider text-neutral-300">
          Execution History
        </p>
      </div>

      <button
        class="flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-400 transition hover:border-rose-900/60 hover:text-rose-400 disabled:opacity-40"
        disabled={entries.length === 0}
        onclick={clearHistory}
      >
        <Trash2 size={12} />
        Clear
      </button>
    </div>

    {#if status}
      <p class="mt-2 text-xs text-emerald-400">{status}</p>
    {/if}

    <div class="mt-3 space-y-2">
      {#each entries as entry (entry.id)}
        <button
          class="w-full rounded-xl border p-3 text-left transition {selected?.id ===
          entry.id
            ? 'border-emerald-500/40 bg-neutral-900'
            : 'border-neutral-800/80 bg-neutral-900/30 hover:bg-neutral-900/80'}"
          onclick={() => selectEntry(entry)}
        >
          <div class="flex items-center gap-2">
            <span class="rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400">
              {entry.requestSnapshot.method}
            </span>

            <span class="font-mono text-xs text-neutral-300">
              {entry.status ?? "ERR"}
            </span>

            <span class="ml-auto flex items-center gap-1 font-mono text-[11px] text-neutral-500">
              <Clock size={11} />
              {entry.latencyMs ?? 0} ms
            </span>
          </div>

          <p class="mt-1.5 truncate font-mono text-xs text-neutral-200">
            {entry.requestSnapshot.url}
          </p>

          <p class="mt-1 text-[11px] text-neutral-500">
            {entry.createdAt}
          </p>
        </button>
      {:else}
        <div class="mt-6 rounded-xl border border-dashed border-neutral-800/80 py-8 text-center text-xs text-neutral-500">
          No executed requests recorded yet.
        </div>
      {/each}
    </div>
  </div>

  <div class="flex flex-1 flex-col overflow-hidden p-4">
    {#if selected}
      <div class="flex flex-wrap items-center gap-3 border-b border-neutral-800/80 pb-3">
        <button
          class="flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
          onclick={() => {
            if (selected) {
              loadIntoEditor(selected);
            }
          }}
        >
          <CornerUpLeft size={13} />
          Restore to Editor
        </button>

        <p class="truncate font-mono text-xs text-neutral-300">
          {selected.requestSnapshot.method} {selected.requestSnapshot.url}
        </p>
      </div>

      {#if selected.response?.error}
        <p class="mt-3 rounded-lg border border-rose-900/60 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
          {selected.response.error}
        </p>
      {/if}

      <div class="mt-3 flex-1 overflow-hidden">
        <MonacoEditor
          value={responseBody}
          language={responseLanguage}
          readOnly={true}
          height="100%"
        />
      </div>
    {:else}
      <div class="flex h-full items-center justify-center text-xs text-neutral-500">
        Select a history entry to inspect its snapshot and response.
      </div>
    {/if}
  </div>
</div>
