export const TAURI_COMMANDS = {
  initDb: "init_db",

  listCollections: "list_collections",
  createCollection: "create_collection",
  updateCollection: "update_collection",
  deleteCollection: "delete_collection",

  listRequests: "list_requests",
  saveRequest: "save_request",
  deleteRequest: "delete_request",

  listEnvironments: "list_environments",
  saveEnvironment: "save_environment",
  deleteEnvironment: "delete_environment",
  setActiveEnvironment: "set_active_environment",
  getActiveEnvironmentId: "get_active_environment_id",

  listSecretMetadata: "list_secret_metadata",
  saveSecret: "save_secret",
  deleteSecret: "delete_secret",
  secretExists: "secret_exists",

  listHistory: "list_history",
  clearHistory: "clear_history",

  exportData: "export_data",
  importData: "import_data",

  executeRequest: "execute_request"
} as const;
