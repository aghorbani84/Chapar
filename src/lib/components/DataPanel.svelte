<script lang="ts">
  import { Copy, Download, FileDown, FileUp, HardDrive, Upload } from "@lucide/svelte";
  import { api } from "#lib/services/api.ts";
  import { loadCollections, selectedCollectionId } from "#lib/stores/collections.ts";
  import { loadEnvironments } from "#lib/stores/environments.ts";
  import { loadRequests } from "#lib/stores/requests.ts";
  import { loadSecrets } from "#lib/stores/secrets.ts";
  import { get } from "svelte/store";
  import type { ExportBundle } from "#lib/types/api.ts";

  let exportedJson = $state("");
  let importText = $state("");
  let status = $state("");
  let busy = $state(false);
  let fileInput = $state<HTMLInputElement | null>(null);

  async function exportData() {
    busy = true;
    status = "Generating export bundle…";

    try {
      const bundle = await api.exportData();
      exportedJson = JSON.stringify(bundle, null, 2);
      status = "Workspace export ready. Secret values are excluded by design.";
    } catch (error) {
      status = String(error);
    } finally {
      busy = false;
    }
  }

  async function copyExport() {
    if (!exportedJson) return;

    try {
      await navigator.clipboard.writeText(exportedJson);
      status = "Copied JSON bundle to clipboard.";
    } catch {
      status = "Clipboard unavailable—download or copy manually.";
    }
  }

  function downloadExportFile() {
    if (!exportedJson) return;
    const blob = new Blob([exportedJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chapar-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    status = "Downloaded workspace bundle JSON.";
  }

  async function onUploadFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    importText = await file.text();
    status = `Loaded ${file.name} (${file.size} bytes). Click Import Bundle to apply.`;
    input.value = "";
  }

  async function importData() {
    busy = true;
    status = "Importing workspace bundle…";

    try {
      const bundle = JSON.parse(importText) as ExportBundle;
      const summary = await api.importData(bundle);

      await Promise.all([
        loadCollections(),
        loadRequests(get(selectedCollectionId)),
        loadEnvironments(),
        loadSecrets()
      ]);

      status = summary;
      importText = "";
    } catch (error) {
      status = String(error);
    } finally {
      busy = false;
    }
  }
</script>

<div class="h-full overflow-y-auto p-6">
  <div class="mx-auto max-w-3xl">
    <div class="flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
        <HardDrive size={17} />
      </div>
      <div>
        <h2 class="text-sm font-semibold tracking-wide text-neutral-100">
          Workspace Export & Import
        </h2>
        <p class="text-xs text-neutral-500">
          Portable JSON backup of collections, requests, environments, and secret metadata. Keychain secret values are never exported.
        </p>
      </div>
    </div>

    {#if status}
      <div class="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-3.5 py-2 text-xs text-emerald-300">
        {status}
      </div>
    {/if}

    <div class="mt-5 rounded-xl border border-neutral-800/90 bg-neutral-900/35 p-4">
      <div class="flex flex-wrap items-center gap-2">
        <button
          class="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
          onclick={exportData}
          disabled={busy}
        >
          <Download size={13} />
          Generate Export
        </button>

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-40"
          onclick={copyExport}
          disabled={busy || exportedJson === ""}
        >
          <Copy size={13} />
          Copy JSON
        </button>

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-40"
          onclick={downloadExportFile}
          disabled={busy || exportedJson === ""}
        >
          <FileDown size={13} />
          Save .json File
        </button>
      </div>

      <textarea
        readonly
        class="mt-3 h-48 w-full rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-xs text-neutral-200 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
        placeholder="Click 'Generate Export' to view your workspace JSON bundle…"
        value={exportedJson}
      ></textarea>
    </div>

    <div class="mt-5 rounded-xl border border-neutral-800/90 bg-neutral-900/35 p-4">
      <div class="flex items-center justify-between">
        <p class="text-xs font-semibold uppercase tracking-wider text-neutral-400">
          Restore / Import Bundle
        </p>

        <input
          type="file"
          accept=".json,application/json"
          class="hidden"
          bind:this={fileInput}
          onchange={onUploadFile}
        />

        <button
          class="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
          onclick={() => fileInput?.click()}
        >
          <FileUp size={13} />
          Load .json File
        </button>
      </div>

      <textarea
        class="mt-3 h-48 w-full rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-xs text-neutral-200 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
        placeholder="Paste exported JSON bundle here or load a .json file…"
        bind:value={importText}
      ></textarea>

      <button
        class="mt-3 flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
        onclick={importData}
        disabled={busy || importText.trim() === ""}
      >
        <Upload size={13} />
        Import Bundle
      </button>
    </div>
  </div>
</div>
