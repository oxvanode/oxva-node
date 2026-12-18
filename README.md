<p align="center"><img src="brand/oxva-logo.png" width="120" alt="Oxva"></p>

# Oxva Node

[![Tests](https://github.com/oxvanode/oxva-node/actions/workflows/tests.yml/badge.svg)](https://github.com/oxvanode/oxva-node/actions/workflows/tests.yml)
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
- HEY records, checked by nodes: https://oxva.cloud/checks/hey (every deploy and verified-source record HEY publishes on Robinhood Chain, read back from the chain, then confirmed by three nodes)

## What the extension does

- Creates a P-256 node key, stored in `chrome.storage`; every check-in is signed.
- Signed check-in (roll call) every 10 minutes; each minute online earns points. Answers to tasks
  are sent as soon as they are ready.
- Shows the linked wallet, counted hours, estimated USDG, the $OXVA rule and the node's latest checks
  ("PONS liquidity add, 3 of 3 agree"). These are estimates until the month's list is published.
- Switch wallet or log out from the popup or the dashboard. Hours and points already counted stay with
  the old wallet; the new wallet gets a new node key.
- Lets `https://oxva.cloud`, and no other site, see the node's id, shortened wallet, status and version,
  and pause it, log it out or move it to another wallet (`externally_connectable`). The site never gets the key.
- Tasks are read-only Robinhood Chain checks: `rpc` (a timed `eth_blockNumber` read, judged against
  the chain head at the moment the node read it: about 5 s behind to 10 s ahead counts) and `block`
  (the hash of an older, settled block; the majority answer counts).
  Hash-based compute tasks were dropped before the Chrome Web Store release, so the extension
  never does mining-like work. With Local AI on, a node can also take `embed` tasks.
- Local AI (optional): runs a small model in the browser with transformers.js + onnxruntime-web
  (`vendor/`), WebGPU when available.
- `block` tasks include liquidity added to partner pools, with partners taking turns. Only part of those
  adds is checked; https://oxva.cloud/partners shows which.
- Wallet linking signs a text message only. No transactions, no wallet keys.

It never reads your pages, tabs, history, passwords or cookies, and never mines.

This is version 0.4.0. The Chrome Web Store may still serve an earlier one while Google reviews it.

## Track record

Every node builds a track record from its own history, shown on the dashboard's Nodes page:

| Part | Weight | Full marks |
|---|---|---|
| Accuracy on verified tasks | 45 | matching the network average, after 50 judged answers |
| Uptime, last 30 days | 35 | 240 hours |
| Node age | 10 | 60 days |
| Lifetime hours | 10 | 500 hours |

Tiers: New, Building (25+), Proven (55+, 50 judged answers), Trusted (80+, 200 judged answers,
14 days). A snapshot is saved daily, so the record is kept from day one. The track record will
decide who gets heavier paid tasks in Stage 2. Task routing and points do not use it yet.

## Rewards

USDG on Robinhood Chain for running a node. The rule changes on January 1, 2027.
Announcement: https://oxva.cloud/docs#announcement

![New rewards from January 1: 10M $OXVA up to $5 a month, 20M up to $10, 50M up to $25](web/assets/rewards-2027.jpg)

### December 2026

| Rule | |
|---|---|
| Each hour | $0.05 for every counted hour, up to $30 for 600 hours (about 20 a day) |
| Snapshot | December 24, 00:00 UTC: to be paid for December, a wallet needs a node with at least 1 counted hour and 100,000 $OXVA before then. Hours keep counting until December 31 |
| Minimum | 20 counted hours |
| Holding | hours count from the minute the wallet holds 100,000 $OXVA; hours before buying never count, and it stops when the balance drops below |
| Several nodes | one wallet counts once per 10-minute window, however many nodes it runs |
| Quality | a wallet whose answers that month are mostly wrong (under 60% right) is not paid |
| Pool | if the pool holds less than everyone earned, every amount shrinks by the same share |

### From January 1, 2027

USDG is worked out per day (UTC), by the $OXVA a wallet holds and its counted hours that day:

| You hold | Full day | Full month |
|---|---|---|
| 10,000,000 $OXVA | about $0.17 | up to $5 |
| 20,000,000 $OXVA | about $0.33 | up to $10 |
| 50,000,000 $OXVA | about $0.83 | up to $25 |

- A full day is 20 counted hours; fewer hours earn the same share. There is no monthly minimum.
- The lowest balance of the day sets that day's tier. Sell and that day drops with it; buy back and
  it counts from the next day.
- The one-count-per-window, quality and pool rules stay the same.

Amounts depend on the reward pool and are not guaranteed. Points do not decide USDG; they rank the leaderboard. After a month ends, each wallet's amount is
published to the `OxvaRewards` contract and the wallet claims it from the dashboard.

### Partner pools

A partner project can add its own reward pool, on top of Oxva rewards. A node runner picks that partner
and holds both tokens (US dollar values):

| $OXVA | Partner's token | From the partner pool |
|---|---|---|
| $50 | $100 | up to $5 a month |
| $100 | $100 | up to $10 a month |
| $150 | $100 | up to $25 a month |

Not open yet: it starts when a first partner funds a pool, January 1, 2027 at the earliest. It is worked
out per day like the tiers above, shrinks by the same share for everyone if the pool is too small, and
is claimed after the pool ends. What is left goes back to the partner.

The contract is [`OxvaPartnerPools.sol`](contracts/src/OxvaPartnerPools.sol). It is tested and **not deployed yet**;
it has not had an outside audit.

1. Oxva opens a pool with fixed terms: partner wallet, token, length, and the most one wallet can get.
2. The partner funds it once. It starts at the next UTC midnight; until then the partner can cancel.
3. While it runs, nobody can take tokens out.
4. After it ends, the list of wallets and amounts is published once, and those wallets claim. Claims have no deadline.
5. What was not earned goes back to the partner. If no list comes within 14 days, the partner can take the whole pool back.

No function sends a partner's tokens to Oxva. The list itself is worked out by Oxva from node hours, so partners and
node runners rely on Oxva for who is on it. It is public on chain.

- **Stock Tokens:** a reward can be swapped from your own wallet into NVDA, AAPL or AMZN Stock
  Tokens through LI.FI (not for U.S. persons or some regions). Oxva never holds Stock Tokens.
- **Holder boosts (points only):** 500,000 $OXVA adds +5% time points; a partner token or a Stock
  Token (0.05 of NVDA, AAPL or AMZN) adds +5% more, counted once. At most +10%. From January 1 the partner or Stock Token part is +15% (at most +20%)
  and needs $100 worth of the token; it stops when the value falls under $80, or when you sell below $100.
  Balances are read once a day while a node runs; from January 1 this bonus follows every transfer within seconds.

## Developers

Projects can send checks to the network and get back answers that several nodes agree on.

- Docs and quickstart (curl, JavaScript, Python): https://oxva.cloud/developers
- API keys: sign in with a wallet at oxva.cloud, Dashboard → Developers
- `POST /v1/tasks`, `GET /v1/tasks/:id`, `GET /v1/tasks`, `GET /v1/usage`
- Task types: `rpc_check` (Robinhood Chain RPC height and settled block hash, timed from real
  browsers in several countries) and `embed` (text to a 384-number vector on Local AI nodes)
- Each task runs on 3 nodes from 3 different wallets; agreement decides, and the response shows
  every node's answer, verdict, latency and country
- Free to use, with daily limits. Paid tasks for heavier work arrive in Stage 2.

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
web/         the site at oxva.cloud: landing, dashboard, docs, privacy and terms (static, no build step)
  checks/          pages that show public on-chain transactions next to the answers nodes gave
contracts/   OxvaRewards.sol (Foundry): USDG reward pool; the owner funds it, a poster publishes each month's wallets and amounts once (each capped), wallets claim
             OxvaPartnerPools.sol: a partner's own reward pool (not deployed yet)
tests/       extension tests
brand/       logo and mark
```

The node API (roll call, task routing, points) runs on our own server and is not in this repository.

## Tests

```sh
node --test --test-force-exit tests/*.test.mjs   # the extension; needs Node 22+ and no packages
cd contracts && forge test                       # both contracts; needs Foundry
```

Both run on GitHub for every push. The extension tests run the real `background.js` against a fake
browser and network. They check that nothing is sent before consent, check-ins are signed and the key
never leaves, Pause and Turn off really stop the node, tasks for other hosts or methods are refused,
only oxva.cloud can talk to the node, logging out and switching wallet do what they say,
and the store package asks for no extra permissions.

## Partnerships

Oxva is open to working with projects on Robinhood Chain.

- **Holder boost:** holders of your token (and 500,000 $OXVA) earn +5% more time points on Oxva (balance read on Robinhood Chain daily; from January 1 the $100 bonus follows transfers within seconds)
- **Community board:** your own partner link and a leaderboard for your users, at oxva.cloud/partners
- **Joint rewards:** add your token or USDG for the top nodes from your community
- **Compute:** small AI and data tasks for your agents and apps

Reach us: [x.com/oxvanode_](https://x.com/oxvanode_) · hello@oxva.cloud

## Security

Please report vulnerabilities privately: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The Oxva name and logo, and partner logos, are not covered by the license. Third-party
libraries keep their own licenses.

Built for the Arbitrum Open House São Paulo Buildathon, with Robinhood Chain.
