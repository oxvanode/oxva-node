<p align="center"><img src="brand/oxva-logo.png" width="120" alt="Oxva"></p>

# Oxva Node

[![OXVA on HEY Research Lab](https://heyresearch.xyz/api/badge/oxva-0eefdb)](https://heyresearch.xyz/project/oxva-0eefdb?utm_source=badge&utm_medium=readme)

Turn an idle browser into a node on a shared computer, running on Robinhood Chain.

Oxva Node is a Chrome (MV3) extension. Keep the browser open and the node checks in every 10
minutes, runs small verified tasks and, when the device allows, on-device AI jobs with a small
local model. Link a wallet on Robinhood Chain and the node earns points for uptime and work.

- Install: [Oxva Node on the Chrome Web Store](https://chromewebstore.google.com/detail/oxva-node/hfggckmdgiopmhhcminpeplloijbcinb)
- Site and dashboard: https://oxva.cloud
- X: https://x.com/oxvanode_
- Contact: hello@oxva.cloud
- Builder page: [HEY Research Lab](https://heyresearch.xyz/project/oxva-0eefdb)

## What the extension does

- Creates a P-256 node key, stored in `chrome.storage`; every check-in is signed.
- Signed check-in (roll call) every 10 minutes; each minute online earns points.
- Tasks are read-only Robinhood Chain checks: `rpc` (a timed `eth_blockNumber` read; the median
  across nodes counts) and `block` (the hash of an older block; the majority answer counts).
  Hash-based compute tasks were dropped before the Chrome Web Store release, so the extension
  never does mining-like work. With Local AI on, a node can also take `embed` tasks.
- Local AI (optional): runs a small model in the browser with transformers.js + onnxruntime-web
  (`vendor/`), WebGPU when available.
- Wallet linking signs a text message only. No transactions, no wallet keys.

It never reads your pages, tabs, history, passwords or cookies, and never mines.

## Run it locally

1. `./extension/fetch-vendor.sh` (downloads transformers.js and onnxruntime-web into `extension/vendor/`).
2. Open `chrome://extensions`, turn on Developer mode.
3. Load unpacked → choose the `extension/` folder.
4. The dev build talks to `http://localhost:8830` (see `extension/config.js`); the popup has a
   Server field to point it at another node API.

## Build

```sh
cd extension
./fetch-vendor.sh
./pack.sh store https://oxva.cloud   # store build -> dist/oxva-node-store-<version>.zip
```

The store build fixes the server origin, removes the Server field and narrows host permissions.

## Layout

```
extension/   Oxva Node (MV3): background.js, popup, consent, welcome, local AI (ai.html/ai.js)
  fetch-vendor.sh  downloads transformers.js 4.3.2 and onnxruntime-web into vendor/ (not in git)
web/         the site at oxva.cloud: landing, dashboard, privacy and terms (static, no build step)
contracts/   OxvaRewards.sol (Foundry): reward pool in USDG; the owner funds it, a poster publishes the winners, winners claim
brand/       logo and mark
```

The node API (roll call, task routing, points) runs on our own server and is not in this repository.

## Contracts

```sh
cd contracts
forge test
```

## Partnerships

Oxva is open to working with projects on Robinhood Chain.

- **Holder boost:** holders of your token earn more points on Oxva (balance read on Robinhood Chain daily)
- **Community board:** your own partner link and a leaderboard for your users, at oxva.cloud/partners
- **Joint rewards:** add your token or USDG for the top nodes from your community
- **Compute:** small AI and data tasks for your agents and apps

Reach us: [x.com/oxvanode_](https://x.com/oxvanode_) · hello@oxva.cloud

Built for the Arbitrum Open House São Paulo Buildathon, with Robinhood Chain.
