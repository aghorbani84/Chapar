<p align="center">
  <img src="app-icon.png" alt="Chapar icon" width="108" />
</p>

<h1 align="center">Chapar</h1>

<p align="center">
  <b>A local-first, security-focused desktop API client — built with Tauri 2, Rust, SvelteKit 3 &amp; Svelte 5.</b>
</p>

<p align="center">
  <a href="https://github.com/aghorbani84/Chapar/actions/workflows/ci.yml"><img src="https://github.com/aghorbani84/Chapar/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI" /></a>
  <a href="https://github.com/aghorbani84/Chapar/releases"><img src="https://img.shields.io/github/v/release/aghorbani84/Chapar" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Rust-backend-DEA584?logo=rust&logoColor=black" alt="Rust" />
  <img src="https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white" alt="SvelteKit 3" />
  <img src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white" alt="Svelte 5" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" /></a>
</p>

---

## Overview

**Chapar** (چاپار, Persian for *"swift courier"*) is a desktop HTTP &amp; API client in the spirit of Bruno, Insomnia, and Postman—designed from the ground up to keep everything on your machine. Requests are executed natively by the Rust backend rather than the WebView, eliminating CORS restrictions while keeping sensitive credentials inside your operating system's native keychain instead of plaintext app databases.

## Highlights in v0.2

- **Collections &amp; Requests** — organize saved requests into collections, rename collections inline, filter/search requests, and duplicate requests in one click
- **Full Request Builder** — `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS` with dedicated tabs for **Query Params**, **Headers**, **Body** (`none`, `JSON` with one-click Prettify, `form-urlencoded`, `text`, `raw`), and **Options** (environment override, timeout, redirect toggle, and max redirect hops)
- **Keyboard Shortcuts &amp; cURL Export** — send with `Ctrl/Cmd + Enter`, save with `Ctrl/Cmd + S`, and copy ready-to-run `curl` snippets
- **Environments** — switch active environments directly from the sidebar or override per request using `{{variable}}` placeholders
- **OS Keychain Secret Vault** — secrets live in macOS Keychain, Windows Credential Manager, or Linux Secret Service; SQLite only stores non-sensitive IDs and labels
- **Zero-Leak Secret Injection** — bind secrets to headers, query params, or form fields, or reference `{{secret:id}}` inline; values are resolved strictly in Rust against the request's allowlist and never returned to the UI
- **Pre-Flight Validation** — requests with missing or unauthorized variables are blocked before any network packet leaves your machine
- **Response Inspector** — inspect formatted JSON, plaintext, or base64 binary payloads in Monaco Editor alongside HTTP status badges, latency, byte size, and a structured **Response Headers** table
- **Execution History** — inspect the 200 most recent request/response snapshots and restore any entry into the editor
- **Portable Workspace Bundles** — export or import `.json` workspace backups (collections, requests, environments, secret metadata) via clipboard or file download/upload without exposing secret values

## Tech Stack

| Layer | Technology |
| --- | --- |
| Desktop shell | [Tauri 2](https://v2.tauri.app/) |
| Backend | Rust · `reqwest` · `rusqlite` (bundled SQLite) · `keyring` (OS keychain) · `thiserror 2` |
| Frontend | SvelteKit 3 (static SPA) · Svelte 5 Runes · TypeScript 6 · Vite 8 |
| Styling | Tailwind CSS 4 |
| Code editor | Monaco Editor |
| Icons | Lucide Svelte + custom Chapar falcon courier emblem |

## Getting Started

### Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) (stable)
- [Node.js](https://nodejs.org/) 22+ and npm
- [Tauri 2 system prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS (on Ubuntu/Debian: `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev`, `libsoup-3.0-dev`)

### Run in development

```bash
git clone https://github.com/aghorbani84/Chapar.git
cd Chapar
npm install
npm run tauri dev        # starts Vite on port 1420 and opens the native Chapar window
```

You can also preview the frontend in a browser with stateful local demo persistence:

```bash
npm run dev
```

### Build native bundles

```bash
npm run tauri build
```

Pre-built Linux packages (`.deb`, `.rpm`) are automatically built and attached to [GitHub Releases](https://github.com/aghorbani84/Chapar/releases).

### Regenerate platform icons

```bash
npx tauri icon ./app-icon.png --ios-color "#0a0a0a"
```

### Verification checks

```bash
npm run check                         # SvelteKit sync + svelte-check / TypeScript
npm run build                         # Production static SPA build
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## Using Variables and Secrets

```text
# Environment variable
base_url = https://api.example.com

# Request URL
{{base_url}}/v1/users     →  https://api.example.com/v1/users

# Secret reference in a header, param, or body
Authorization: Bearer {{secret:prod-api-key}}
```

Unresolved variables or unauthorized secrets immediately halt execution before sending.

## Project Structure

```text
Chapar/
├── app-icon.png             # Master 1024×1024 Chapar app icon
├── static/                  # Web favicon & sidebar logo assets
├── src/                     # SvelteKit 3 + Svelte 5 frontend
│   ├── lib/components/      # RequestPane, ResponsePane, Sidebar, Vault, History, Data…
│   ├── lib/stores/          # Reactive stores (collections, requests, environments, secrets…)
│   ├── lib/services/        # Typed Tauri command bridge
│   └── routes/              # SPA entry layout & page
├── src-tauri/               # Rust backend & native desktop configuration
│   ├── icons/               # Generated multi-platform bundle icons (.icns, .ico, PNGs)
│   ├── migrations/          # SQLite schema
│   └── src/
│       ├── commands/        # Tauri command handlers
│       ├── http.rs          # HTTP execution & secret/variable injection (reqwest)
│       ├── env.rs           # Template token parser & allowlist validator
│       ├── vault.rs         # OS keychain integration
│       └── db.rs            # SQLite persistence & workspace import/export
├── docs/                    # Standalone HTML documentation
└── .github/workflows/       # CI and Linux release workflows
```

## Security

See [SECURITY.md](SECURITY.md) for the security policy and vulnerability reporting guidelines.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Released under the [MIT License](LICENSE).

## Author

Built by [@aghorbani84](https://github.com/aghorbani84).
