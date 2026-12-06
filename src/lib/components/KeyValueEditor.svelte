<script lang="ts">
  import { KeyRound, Plus, Trash2 } from "@lucide/svelte";
  import { newId } from "#lib/utils/id.ts";
  import type { KeyValueEntry, SecretMetadata } from "#lib/types/api.ts";

  let {
    entries = [],
    onChange,
    secrets = [],
    keyPlaceholder = "Key",
    valuePlaceholder = "Value"
  }: {
    entries: KeyValueEntry[];
    onChange: (entries: KeyValueEntry[]) => void;
    secrets?: SecretMetadata[];
    keyPlaceholder?: string;
    valuePlaceholder?: string;
  } = $props();

  function addEntry() {
    onChange([
      ...entries,
      {
        id: newId(),
        key: "",
        value: "",
        enabled: true,
        secretId: null
      }
    ]);
  }

  function removeEntry(id: string) {
    onChange(entries.filter((entry) => entry.id !== id));
  }

  function updateEntry(id: string, patch: Partial<KeyValueEntry>) {
    onChange(
      entries.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              ...patch
            }
          : entry
      )
    );
  }

  function onKey(id: string, event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    updateEntry(id, { key: target.value });
  }

  function onValue(id: string, event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    updateEntry(id, { value: target.value });
  }

  function onEnabled(id: string, event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    updateEntry(id, { enabled: target.checked });
  }

  function onSecret(id: string, event: Event) {
    const target = event.currentTarget as HTMLSelectElement;
    const value = target.value;

    updateEntry(id, {
      secretId: value === "" ? null : value
    });
  }
</script>

<div class="space-y-2">
  {#each entries as entry (entry.id)}
    <div class="flex items-center gap-2 rounded-lg border border-neutral-800/70 bg-neutral-900/40 p-1.5">
      <input
        type="checkbox"
        class="ml-1 h-4 w-4 rounded border-neutral-700 accent-emerald-500"
        checked={entry.enabled}
        onchange={(event) => onEnabled(entry.id, event)}
      />

      <input
        class="w-1/3 rounded-md border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
        placeholder={keyPlaceholder}
        value={entry.key}
        oninput={(event) => onKey(entry.id, event)}
      />

      <input
        class="flex-1 rounded-md border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none disabled:cursor-not-allowed disabled:text-emerald-400/70 disabled:opacity-75"
        placeholder={entry.secretId
          ? `Injected from keychain: ${entry.secretId}`
          : valuePlaceholder}
        value={entry.secretId ? "" : entry.value}
        disabled={entry.secretId !== null}
        oninput={(event) => onValue(entry.id, event)}
      />

      <div class="relative flex items-center">
        <KeyRound
          size={12}
          class="pointer-events-none absolute left-2.5 {entry.secretId
            ? 'text-emerald-400'
            : 'text-neutral-500'}"
        />
        <select
          class="w-44 rounded-md border py-1.5 pr-2.5 pl-7 text-xs focus:outline-none {entry.secretId
            ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
            : 'border-neutral-800 bg-neutral-950 text-neutral-300'}"
          value={entry.secretId ?? ""}
          onchange={(event) => onSecret(entry.id, event)}
        >
          <option value="">Plain / Variable</option>

          {#if entry.secretId && !secrets.some((secret) => secret.id === entry.secretId)}
            <option value={entry.secretId}>{entry.secretId}</option>
          {/if}

          {#each secrets as secret (secret.id)}
            <option value={secret.id}>{secret.label}</option>
          {/each}
        </select>
      </div>

      <button
        class="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-800 hover:text-rose-400"
        title="Remove row"
        onclick={() => removeEntry(entry.id)}
      >
        <Trash2 size={14} />
      </button>
    </div>
  {:else}
    <div class="rounded-lg border border-dashed border-neutral-800/80 py-5 text-center text-xs text-neutral-500">
      No entries configured. Click Add below to insert a row.
    </div>
  {/each}

  <button
    class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-emerald-500/40 hover:bg-neutral-800 hover:text-white"
    onclick={addEntry}
  >
    <Plus size={13} />
    Add Row
  </button>
</div>
