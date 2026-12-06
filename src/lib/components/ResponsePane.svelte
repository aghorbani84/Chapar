<script lang="ts">
  import {
    Activity,
    AlertTriangle,
    Check,
    Clock,
    Copy,
    HardDrive,
    Loader2
  } from "@lucide/svelte";
  import MonacoEditor from "#lib/components/MonacoEditor.svelte";
  import { responseStore } from "#lib/stores/response.ts";
  import type { ResponsePayload } from "#lib/types/api.ts";

  type ResponseTab = "body" | "headers";

  let activeTab = $state<ResponseTab>("body");
  let busy = $state(false);
  let statusText = $state("Idle");
  let response = $state<ResponsePayload | null>(null);
  let copied = $state(false);

  $effect(() => {
    const unsubscribe = responseStore.subscribe((state) => {
      busy = state.busy;
      statusText = state.statusText;
      response = state.response;
    });
    return unsubscribe;
  });

  let responseBodyText = $derived(
    response?.body.text ?? response?.body.base64 ?? ""
  );
  let responseLanguage = $derived(
    response?.body.kind === "json" ? "json" : "plaintext"
  );

  function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function statusBadgeClass(status: number): string {
    if (status >= 200 && status < 300) {
      return "border-emerald-500/30 bg-emerald-500/15 text-emerald-300";
    }
    if (status >= 300 && status < 400) {
      return "border-sky-500/30 bg-sky-500/15 text-sky-300";
    }
    if (status >= 400 && status < 500) {
      return "border-amber-500/30 bg-amber-500/15 text-amber-300";
    }
    if (status >= 500) {
      return "border-rose-500/30 bg-rose-500/15 text-rose-300";
    }
    return "border-neutral-700 bg-neutral-800 text-neutral-300";
  }

  async function copyBody() {
    if (!responseBodyText) return;
    try {
      await navigator.clipboard.writeText(responseBodyText);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      // Ignore clipboard failures
    }
  }
</script>

<section class="flex h-full flex-col border-t border-neutral-800/90 bg-neutral-950">
  <div class="flex flex-wrap items-center gap-3 border-b border-neutral-800/90 px-4 py-2 text-xs">
    <div class="flex items-center gap-1">
      <button
        class="rounded-md px-2.5 py-1 font-medium transition {activeTab ===
        'body'
          ? 'bg-neutral-800 text-white'
          : 'text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "body")}
      >
        Response Body
      </button>

      <button
        class="rounded-md px-2.5 py-1 font-medium transition {activeTab ===
        'headers'
          ? 'bg-neutral-800 text-white'
          : 'text-neutral-400 hover:text-neutral-200'}"
        onclick={() => (activeTab = "headers")}
      >
        Headers
        {#if response && response.headers.length > 0}
          <span class="ml-1 rounded-full bg-neutral-700/80 px-1.5 py-0.5 text-[10px] text-neutral-200">
            {response.headers.length}
          </span>
        {/if}
      </button>
    </div>

    {#if response && response.status > 0}
      <span
        class="rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold {statusBadgeClass(
          response.status
        )}"
      >
        {response.status} {response.statusText}
      </span>

      <span class="flex items-center gap-1 font-mono text-[11px] text-neutral-400">
        <Clock size={12} />
        {response.latencyMs} ms
      </span>

      <span class="flex items-center gap-1 font-mono text-[11px] text-neutral-400">
        <HardDrive size={12} />
        {formatBytes(response.sizeBytes)}
      </span>

      {#if response.httpVersion}
        <span class="font-mono text-[11px] text-neutral-500">
          {response.httpVersion}
        </span>
      {/if}
    {:else}
      <span class="flex items-center gap-1.5 text-neutral-400">
        <Activity size={13} />
        {statusText}
      </span>
    {/if}

    {#if response && responseBodyText}
      <button
        class="ml-auto flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
        onclick={copyBody}
      >
        {#if copied}
          <Check size={12} class="text-emerald-400" />
          <span class="text-emerald-400">Copied</span>
        {:else}
          <Copy size={12} />
          <span>Copy</span>
        {/if}
      </button>
    {/if}
  </div>

  {#if response?.error}
    <div class="flex items-center gap-2 border-b border-rose-900/60 bg-rose-950/35 px-4 py-2 text-xs text-rose-300">
      <AlertTriangle size={14} class="shrink-0" />
      <span>{response.error}</span>
    </div>
  {/if}

  {#if response && response.unresolvedVariables.length > 0}
    <div class="border-b border-amber-900/60 bg-amber-950/30 px-4 py-2 text-xs text-amber-300">
      Unresolved or unauthorized variables:
      <span class="font-mono">{response.unresolvedVariables.join(", ")}</span>
    </div>
  {/if}

  <div class="flex-1 overflow-hidden p-3">
    {#if busy}
      <div class="flex h-full items-center justify-center gap-2 text-xs text-neutral-400">
        <Loader2 size={16} class="animate-spin text-emerald-400" />
        Dispatching request…
      </div>
    {:else if response}
      {#if activeTab === "body"}
        <MonacoEditor
          value={responseBodyText}
          language={responseLanguage}
          readOnly={true}
          height="100%"
        />
      {:else}
        <div class="h-full overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900/40">
          {#if response.headers.length > 0}
            <table class="w-full border-collapse text-left text-xs">
              <thead>
                <tr class="border-b border-neutral-800 bg-neutral-900/80 text-[11px] uppercase tracking-wider text-neutral-500">
                  <th class="w-1/3 px-3 py-2 font-semibold">Header</th>
                  <th class="px-3 py-2 font-semibold">Value</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-800/70 font-mono">
                {#each response.headers as header}
                  <tr class="hover:bg-neutral-900/60">
                    <td class="px-3 py-2 text-emerald-300">{header.name}</td>
                    <td class="px-3 py-2 break-all text-neutral-200">{header.value}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else}
            <div class="flex h-full items-center justify-center text-xs text-neutral-500">
              No response headers returned.
            </div>
          {/if}
        </div>
      {/if}
    {:else}
      <div class="flex h-full items-center justify-center rounded-xl border border-dashed border-neutral-800/70 text-xs text-neutral-500">
        Send a request (or press Ctrl/Cmd+Enter) to inspect the response.
      </div>
    {/if}
  </div>
</section>
