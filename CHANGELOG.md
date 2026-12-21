# Changelog

What shipped, newest first. Dates are UTC. Extension versions match the Chrome Web Store.

## 2026-12-22

- **Ask:** search by token name or ticker, not only by address; same-ticker copies are flagged.
- **Ask:** an Ask box on the home page.
- **Ask:** chart icons for each dev move (B buy, S sell, burn, transfer, lock); a red mark when the
  dev sent tokens to a wallet that later sold.
- **Ask:** the chart and the token bar load at once, without waiting for the dev history. Only a
  token never read before counts toward the hourly limit; $OXVA is always free.

## 2026-12-21

- **Ask:** a page to ask about any Robinhood Chain token, with its chart and the dev's buys, sells,
  transfers, burns and locks drawn on it. Drag, zoom and scale the chart.
- **MCP for AI agents:** `https://oxva.cloud/mcp`, seven read-only tools (`token_check`, `dev_check`,
  `dex_paid`, `recent_burns`, `upcoming_unlocks`, `network_status`, `my_access`).

## 2026-12-20

- **Burn watch:** a minimum burn size for Telegram alerts.

## 2026-12-19

- **Cloud Node:** a node that runs on Oxva's server, for people on phones.
- **Checks in Telegram:** a Mini App with every check, and alerts from @oxvagent_bot.
- **Burn watch:** every burn to the dead address on Robinhood Chain, as it happens.
- **HEY checks:** every HEY Research record re-checked on chain and by nodes.

## 2026-12-18 · Oxva Node 0.4.0

- Log out and switch wallet from the popup or the dashboard.
- Checks for every partner, and a working check button on the picked partner card.
- Rewards count from the minute a wallet holds the required $OXVA.

## 2026-12-17

- Developer API out of beta.
- Holding tiers for rewards, worked out per day.
- Partner pools: rules in the docs, and `OxvaPartnerPools.sol` with tests (not deployed yet).

## 2026-12-16

- Extension tests, run with the contract tests on every push.
- MIT license and a security policy.
- Developer beta: API docs and key management.

## 2026-12-15

- Node track record on the dashboard.

## 2026-12-12 to 2026-12-14

- The oxva.cloud front end and `OxvaRewards.sol` join the repository.
- Docs page, partner pages, holder boosts, and a Robinhood Chain RPC status page.

## 2026-12-11 · Oxva Node 0.3.4

- First release on the Chrome Web Store.
