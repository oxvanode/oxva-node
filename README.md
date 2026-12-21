<p align="center"><img src="brand/oxva-logo.png" width="120" alt="Oxva"></p>

<h1 align="center">Oxva</h1>

<p align="center">A shared computer made of browsers, on Robinhood Chain.</p>

<p align="center">
  <a href="https://github.com/oxvanode/oxva-node/actions/workflows/tests.yml"><img src="https://github.com/oxvanode/oxva-node/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/oxva-node/hfggckmdgiopmhhcminpeplloijbcinb">Install Oxva Node</a> ·
  <a href="https://oxva.cloud">oxva.cloud</a> ·
  <a href="https://oxva.cloud/ask">Ask</a> ·
  <a href="https://oxva.cloud/docs">Docs</a> ·
  <a href="https://x.com/oxvanode_">X</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://heyresearch.xyz/project/oxva-0eefdb?utm_source=badge&utm_medium=readme"><img src="https://heyresearch.xyz/api/badge/oxva-0eefdb" alt="OXVA on HEY Research Lab" width="330"></a>
</p>

---

Oxva Node is a Chrome extension. Keep the browser open and it becomes a node: it checks in every
10 minutes, runs small read-only checks on Robinhood Chain, and earns points for the wallet it is
linked to. Several nodes answer each check, and the answers they agree on are shown in public.

## What is in this repository

| Folder | What it is |
|---|---|
| [`extension/`](extension) | Oxva Node 0.4.0 (Chrome MV3), the same code as on the Chrome Web Store |
| [`web/`](web) | The pages served at oxva.cloud: home, Ask, Checks, Docs, Dashboard, Telegram Mini App |
| [`contracts/`](contracts) | `OxvaRewards.sol` (monthly reward claims) and `OxvaPartnerPools.sol` (not deployed yet), with Foundry tests |
| [`tests/`](tests) | Extension tests: the real `background.js` against a fake browser and network |
| [`brand/`](brand) | Logo and mark |

The server behind oxva.cloud (roll call, task routing, points, the Ask and MCP back end) runs on our
own machine and is not in this repository.

## The extension

- Makes a P-256 node key that never leaves `chrome.storage`; every check-in is signed with it.
- Runs only read-only Robinhood Chain checks: RPC height and timing, settled block hashes, and
  liquidity, lock and burn records of partner projects. With Local AI on, it can also make text
  embeddings with a small in-browser model.
- Links a wallet by signing a text message. It never asks for a transaction or a wallet key.
- Lets only `https://oxva.cloud` see the node's status and pause, log out or switch wallet.
- Never reads your pages, tabs, history, passwords or cookies, and never mines.

## On oxva.cloud

- **[Ask](https://oxva.cloud/ask):** type a token name, ticker or address. You get its chart with every
  dev move on it (buys, sells, transfers, burns, locks, liquidity), dex-paid status, where the dev's
  tokens went and whether those wallets sold. Every line links to its transaction.
- **[Checks](https://oxva.cloud/checks):** public records of partner projects on Robinhood Chain, read
  from the chain and confirmed by three nodes.
- **[Developers](https://oxva.cloud/developers):** an HTTP API for checks answered by several nodes.
- **AI agents:** the same answers as Ask over MCP at `https://oxva.cloud/mcp`
  (seven read-only tools; see [the docs](https://oxva.cloud/docs#agents)).
- **Rewards:** the current rules are in [the docs](https://oxva.cloud/docs#rewards).

## Run it locally

```sh
./extension/fetch-vendor.sh   # transformers.js and onnxruntime-web into extension/vendor/ (not in git)
```

Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick `extension/`.
The dev build talks to `http://localhost:8830`; the popup's Server field points it elsewhere.

Store build:

```sh
cd extension && ./pack.sh store https://oxva.cloud   # -> dist/oxva-node-store-<version>.zip
```

## Tests

```sh
node --test --test-force-exit tests/*.test.mjs   # the extension; Node 22+, no packages
cd contracts && forge test                       # the contracts; needs Foundry
```

Both run on every push. They check that nothing is sent before consent, check-ins are signed and the
key never leaves, Pause and Turn off really stop the node, tasks for other hosts are refused, only
oxva.cloud can talk to the node, and the store package asks for no extra permissions.

## Security

Report vulnerabilities privately: see [SECURITY.md](SECURITY.md). Contact: hello@oxva.cloud

## License

[MIT](LICENSE). The Oxva name and logo, and partner logos, are not covered by the license.
Third-party libraries keep their own licenses.

Built for the Arbitrum Open House São Paulo Buildathon, with Robinhood Chain.
