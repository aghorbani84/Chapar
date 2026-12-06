<script lang="ts">
  import { onMount } from "svelte";
  import { Check, Database, Plus, Save, Trash2 } from "@lucide/svelte";
  import {
    activeEnvironmentId,
    createEmptyEnvironment,
    deleteEnvironment,
    environments,
    loadEnvironments,
    saveEnvironment,
    setActiveEnvironment
  } from "#lib/stores/environments.ts";
  import { newId } from "#lib/utils/id.ts";
  import type { Environment, EnvironmentVariable } from "#lib/types/api.ts";

  let newName = $state("");
  let draft = $state<Environment | null>(null);
  let saveStatus = $state("");

  onMount(() => {
    loadEnvironments();
  });

  function selectEnvironment(environment: Environment) {
    draft = structuredClone(environment);
    saveStatus = "";
  }

  async function createEnvironment() {
    if (!newName.trim()) {
      return;
    }

    try {
      const environment = createEmptyEnvironment(newName.trim());
      const saved = await saveEnvironment(environment);

      newName = "";
      draft = structuredClone(saved);
      saveStatus = "Environment created.";
    } catch (error) {
      saveStatus = String(error);
    }
  }

  async function removeEnvironment(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this environment?")
    ) {
      return;
    }

    try {
      await deleteEnvironment(id);

      if (draft?.id === id) {
        draft = null;
      }

      saveStatus = "";
    } catch (error) {
      saveStatus = String(error);
    }
  }

  async function toggleActive(id: string) {
    try {
      const next = $activeEnvironmentId === id ? null : id;
      await setActiveEnvironment(next);
      saveStatus = next
        ? "Active environment updated."
        : "Active environment cleared.";
    } catch (error) {
      saveStatus = String(error);
    }
  }

  function addVariable() {
    if (!draft) {
      return;
    }

    draft.variables = [
      ...draft.variables,
      {
        id: newId(),
        key: "",
        value: "",
        enabled: true
      }
    ];
  }

  function removeVariable(id: string) {
    if (!draft) {
      return;
    }

    draft.variables = draft.variables.filter((variable) => variable.id !== id);
  }

  function updateVariable(id: string, patch: Partial<EnvironmentVariable>) {
    if (!draft) {
      return;
    }

    draft.variables = draft.variables.map((variable) =>
      variable.id === id
        ? {
            ...variable,
            ...patch
          }
        : variable
    );
  }

  function onDraftName(event: Event) {
    if (!draft) {
      return;
    }

    draft.name = (event.currentTarget as HTMLInputElement).value;
  }

  function onVariableKey(id: string, event: Event) {
    updateVariable(id, {
      key: (event.currentTarget as HTMLInputElement).value
    });
  }

  function onVariableValue(id: string, event: Event) {
    updateVariable(id, {
      value: (event.currentTarget as HTMLInputElement).value
    });
  }

  function onVariableEnabled(id: string, event: Event) {
    updateVariable(id, {
      enabled: (event.currentTarget as HTMLInputElement).checked
    });
  }

  async function saveDraft() {
    if (!draft) {
      return;
    }

    try {
      const saved = await saveEnvironment(draft);
      draft = structuredClone(saved);
      saveStatus = "Environment saved.";
      await loadEnvironments();
    } catch (error) {
      saveStatus = String(error);
    }
  }
</script>

<div class="flex h-full overflow-hidden">
  <div class="w-80 shrink-0 overflow-y-auto border-r border-neutral-800/90 p-4">
    <div class="mb-3 flex items-center gap-2">
      <Database size={16} class="text-emerald-400" />
      <h2 class="text-xs font-semibold uppercase tracking-wider text-neutral-300">
        Environments
      </h2>
    </div>

    <div class="flex gap-1.5">
      <input
        class="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-100 placeholder-neutral-500 focus:border-emerald-500/60 focus:outline-none"
        placeholder="Environment name…"
        bind:value={newName}
        onkeydown={(e) => e.key === "Enter" && createEnvironment()}
      />

      <button
        class="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-white transition hover:bg-emerald-500 disabled:opacity-40"
        disabled={!newName.trim()}
        onclick={createEnvironment}
      >
        <Plus size={15} />
      </button>
    </div>

    <div class="mt-4 space-y-1.5">
      {#each $environments as environment (environment.id)}
        <div
          class="flex items-center gap-1.5 rounded-lg border px-2.5 py-2 transition {draft?.id ===
          environment.id
            ? 'border-emerald-500/40 bg-neutral-900 text-white'
            : 'border-neutral-800/80 bg-neutral-900/30 text-neutral-300 hover:bg-neutral-900/80'}"
        >
          <button
            class="min-w-0 flex-1 truncate text-left text-xs font-medium"
            onclick={() => selectEnvironment(environment)}
          >
            {environment.name}
          </button>

          <button
            class="rounded p-1 transition {$activeEnvironmentId ===
            environment.id
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'text-neutral-500 hover:text-emerald-400'}"
            title={$activeEnvironmentId === environment.id
              ? "Active environment (click to deactivate)"
              : "Set as active environment"}
            onclick={() => toggleActive(environment.id)}
          >
            {#if $activeEnvironmentId === environment.id}
              <Check size={13} />
            {:else}
              <span class="block h-3 w-3 rounded-full border border-neutral-600"></span>
            {/if}
          </button>

          <button
            class="rounded p-1 text-neutral-500 transition hover:text-rose-400"
            title="Delete environment"
            onclick={() => removeEnvironment(environment.id)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      {:else}
        <p class="mt-4 text-center text-xs text-neutral-500">
          No environments yet.
        </p>
      {/each}
    </div>
  </div>

  <div class="flex-1 overflow-y-auto p-6">
    {#if draft}
      <div class="mx-auto max-w-3xl">
        <div class="flex items-center gap-2">
          <input
            class="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3.5 py-2 text-sm font-medium text-neutral-100 focus:border-emerald-500/60 focus:outline-none"
            value={draft.name}
            oninput={onDraftName}
          />

          <button
            class="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            onclick={saveDraft}
          >
            <Save size={14} />
            Save Changes
          </button>
        </div>

        <p class="mt-6 text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Variables — reference as <code class="text-emerald-400">{"{{key}}"}</code>
        </p>

        <div class="mt-3 space-y-2">
          {#each draft.variables as variable (variable.id)}
            <div class="flex items-center gap-2 rounded-lg border border-neutral-800/70 bg-neutral-900/40 p-1.5">
              <input
                type="checkbox"
                class="ml-1 h-4 w-4 accent-emerald-500"
                checked={variable.enabled}
                onchange={(event) => onVariableEnabled(variable.id, event)}
              />

              <input
                class="w-1/3 rounded-md border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
                placeholder="base_url"
                value={variable.key}
                oninput={(event) => onVariableKey(variable.id, event)}
              />

              <input
                class="flex-1 rounded-md border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 font-mono text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500/60 focus:outline-none"
                placeholder="https://api.example.com"
                value={variable.value}
                oninput={(event) => onVariableValue(variable.id, event)}
              />

              <button
                class="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-800 hover:text-rose-400"
                onclick={() => removeVariable(variable.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          {:else}
            <div class="rounded-lg border border-dashed border-neutral-800/80 py-6 text-center text-xs text-neutral-500">
              No variables defined in this environment.
            </div>
          {/each}
        </div>

        <div class="mt-3 flex items-center justify-between">
          <button
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-300 transition hover:border-emerald-500/40 hover:bg-neutral-800 hover:text-white"
            onclick={addVariable}
          >
            <Plus size={13} />
            Add Variable
          </button>

          {#if saveStatus}
            <p class="text-xs text-emerald-400">{saveStatus}</p>
          {/if}
        </div>
      </div>
    {:else}
      <div class="flex h-full items-center justify-center text-xs text-neutral-500">
        Select an environment on the left or create a new one.
      </div>
    {/if}
  </div>
</div>
