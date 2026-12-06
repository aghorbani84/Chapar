<script lang="ts">
  import { onMount } from "svelte";
  import { Check, Copy, KeyRound, ShieldCheck, Trash2 } from "@lucide/svelte";
  import {
    deleteSecretById,
    loadSecrets,
    saveSecret,
    secretMetadata
  } from "#lib/stores/secrets.ts";

  let secretId = $state("");
  let secretLabel = $state("");
  let secretValue = $state("");
  let status = $state("");
  let busy = $state(false);
  let copiedId = $state<string | null>(null);

  onMount(() => {
    loadSecrets();
  });

  async function storeSecret() {
    if (!secretId.trim() || secretValue === "") {
      return;
    }

    busy = true;
    status = "Storing secret…";

    try {
      await saveSecret(secretId.trim(), secretLabel.trim(), secretValue);

      status = "Secret stored securely in OS keychain.";
      secretId = "";
      secretLabel = "";
      secretValue = "";

      await loadSecrets();
    } catch (error) {
      status = String(error);
    } finally {
      busy = false;
    }
  }

  async function removeSecret(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this secret from keychain and workspace?")
    ) {
      return;
    }

    busy = true;
    status = "Deleting secret…";

    try {
      await deleteSecretById(id);
      status = "Secret deleted.";
    } catch (error) {
      status = String(error);
    } finally {
      busy = false;
    }
  }

  async function copyPlaceholder(id: string) {
    try {
      await navigator.clipboard.writeText(`{{secret:${id}}}`);
      copiedId = id;
      setTimeout(() => {
        if (copiedId === id) copiedId = null;
      }, 2000);
    } catch {
      // Ignore clipboard failures
    }
  }
</script>

<div class="h-full overflow-y-auto p-6">
  <div class="mx-auto max-w-2xl">
    <div class="flex items-center gap-2.5">
      <div class="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
        <ShieldCheck size={17} />
      </div>
      <div>
        <h2 class="text-sm font-semibold tracking-wide text-neutral-100">
          OS Keychain Secret Vault
        </h2>
        <p class="text-xs text-neutral-500">
          Values live in your OS keychain and are injected inside Rust—never exposed to SQLite or exports.
        </p>
      </div>
    </div>

    <div class="mt-5 grid gap-3 rounded-xl border border-neutral-800/90 bg-neutral-900/40 p-4">
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="mb-1 block text-[11px] font-medium text-neutral-400" for="vault-secret-id">
            Secret ID
          </label>
          <input
            id="vault-secret-id"
            class="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
            placeholder="prod-api-key"
            bind:value={secretId}
          />
        </div>

        <div>
          <label class="mb-1 block text-[11px] font-medium text-neutral-400" for="vault-secret-label">
            Display Label (Optional)
          </label>
          <input
            id="vault-secret-label"
            class="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
            placeholder="Production Bearer Key"
            bind:value={secretLabel}
          />
        </div>
      </div>

      <div>
        <label class="mb-1 block text-[11px] font-medium text-neutral-400" for="vault-secret-value">
          Secret Value
        </label>
        <input
          id="vault-secret-value"
          class="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
          type="password"
          placeholder="Bearer sk_live_…"
          bind:value={secretValue}
          onkeydown={(e) => e.key === "Enter" && storeSecret()}
        />
      </div>

      <div class="flex items-center justify-between pt-1">
        <p class="text-xs text-emerald-400/90">{status}</p>

        <button
          class="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          onclick={storeSecret}
          disabled={busy || secretId.trim() === "" || secretValue === ""}
        >
          Store in Keychain
        </button>
      </div>
    </div>

    <div class="mt-6 space-y-2">
      <p class="text-xs font-semibold uppercase tracking-wider text-neutral-500">
        Registered Secrets ({$secretMetadata.length})
      </p>

      {#each $secretMetadata as secret (secret.id)}
        <div class="flex items-center gap-3 rounded-xl border border-neutral-800/90 bg-neutral-900/30 px-4 py-3">
          <KeyRound size={15} class="shrink-0 text-emerald-400" />

          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-medium text-neutral-100">{secret.label}</p>
            <p class="mt-0.5 truncate font-mono text-[11px] text-neutral-500">
              {"{{secret:"}{secret.id}{"}}"}
            </p>
          </div>

          <button
            class="flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
            title="Copy secret placeholder"
            onclick={() => copyPlaceholder(secret.id)}
          >
            {#if copiedId === secret.id}
              <Check size={12} class="text-emerald-400" />
              <span class="text-emerald-400">Copied</span>
            {:else}
              <Copy size={12} />
              <span>Copy Tag</span>
            {/if}
          </button>

          <button
            class="rounded-lg border border-neutral-800 bg-neutral-900 p-1.5 text-neutral-400 transition hover:border-rose-900/60 hover:text-rose-400"
            title="Delete secret"
            onclick={() => removeSecret(secret.id)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      {:else}
        <div class="rounded-xl border border-dashed border-neutral-800/80 py-8 text-center text-xs text-neutral-500">
          No secrets registered yet.
        </div>
      {/each}
    </div>
  </div>
</div>
