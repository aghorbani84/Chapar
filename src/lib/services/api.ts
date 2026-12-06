import { invokeCommand } from "#lib/tauri.ts";
import type {
  ApiRequest,
  Collection,
  CreateCollectionPayload,
  Environment,
  ExportBundle,
  HistoryEntry,
  RequestPayload,
  ResponsePayload,
  SaveEnvironmentPayload,
  SaveRequestPayload,
  SecretMetadata,
  StoreSecretPayload,
  UpdateCollectionPayload
} from "#lib/types/api.ts";

export const api = {
  listEnvironments() {
    return invokeCommand<Environment[]>("list_environments");
  },

  saveEnvironment(payload: SaveEnvironmentPayload) {
    return invokeCommand<Environment>("save_environment", { payload });
  },

  deleteEnvironment(id: string) {
    return invokeCommand<void>("delete_environment", { id });
  },

  setActiveEnvironment(id: string | null) {
    return invokeCommand<void>("set_active_environment", { id });
  },

  getActiveEnvironmentId() {
    return invokeCommand<string | null>("get_active_environment_id");
  },

  executeRequest(payload: RequestPayload) {
    return invokeCommand<ResponsePayload>("execute_request", { payload });
  },

  listCollections() {
    return invokeCommand<Collection[]>("list_collections");
  },

  createCollection(payload: CreateCollectionPayload) {
    return invokeCommand<Collection>("create_collection", { payload });
  },

  updateCollection(payload: UpdateCollectionPayload) {
    return invokeCommand<Collection>("update_collection", { payload });
  },

  deleteCollection(id: string) {
    return invokeCommand<void>("delete_collection", { id });
  },

  listRequests(collectionId: string | null) {
    return invokeCommand<ApiRequest[]>("list_requests", { collectionId });
  },

  saveRequest(payload: SaveRequestPayload) {
    return invokeCommand<ApiRequest>("save_request", { payload });
  },

  deleteRequest(id: string) {
    return invokeCommand<void>("delete_request", { id });
  },

  listSecretMetadata() {
    return invokeCommand<SecretMetadata[]>("list_secret_metadata");
  },

  saveSecret(payload: StoreSecretPayload) {
    return invokeCommand<SecretMetadata>("save_secret", { payload });
  },

  deleteSecret(id: string) {
    return invokeCommand<void>("delete_secret", { id });
  },

  secretExists(id: string) {
    return invokeCommand<boolean>("secret_exists", { id });
  },

  listHistory(limit?: number) {
    return invokeCommand<HistoryEntry[]>("list_history", {
      limit: limit ?? null
    });
  },

  clearHistory() {
    return invokeCommand<void>("clear_history");
  },

  exportData() {
    return invokeCommand<ExportBundle>("export_data");
  },

  importData(bundle: ExportBundle) {
    return invokeCommand<string>("import_data", { bundle });
  }
};
