# Security

Found a vulnerability? Please tell us privately first: **hello@oxva.cloud**, with "Security" in the
subject. Please do not open a public issue or post about it before it is fixed.

## What to include

- What is affected: the extension (with its version), the site, the API or the contract
- Steps to reproduce it, or a proof of concept
- What an attacker could do with it

Never send private keys, seed phrases or other people's data. We will never ask for them.

## In scope

- The Oxva Node extension (`extension/`): node keys, signed check-ins, permissions, Local AI
- The site and dashboard at oxva.cloud (`web/`): wallet linking, sessions, reward claims
- The node API and developer API at oxva.cloud (its source is not in this repository)
- The rewards contract (`contracts/src/OxvaRewards.sol`)

## Testing rules

- Use your own nodes, wallets and API keys
- Do not overload the service, and do not touch other people's data or funds
- Test the contract on a local fork, not on the live one

Problems in Chrome, Robinhood Chain, wallets or other third-party services belong with their own teams.

Only the latest version on the Chrome Web Store gets fixes.
