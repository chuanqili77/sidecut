# Sidecut verification

Stable Studionet, chain 61999. All writes targeted the contract in [deploy.json](deploy.json). The deployment plus six successful business calls returned FINALIZED and SUCCESS. Four additional calls returned FINALIZED and ERROR with the previous state intact. All eleven received MAJORITY_AGREE. Each vote map records three agree and two idle entries.

## Reproduction without sending transactions

Run npm ci with Node 24. Run `node tests/verify.js` to compare deployed code and SHA-256, `node tests/reconcile.js` for receipt votes, execution and final slot reads, and `node tests/history.js` to match booking and revision links. Run the [root checks](../README.md#build-and-verify) to reproduce [AST lint](ast.json) and [semantic validation](lint.json) against the declared runner. SHA-256 of sidecut.py is `a1e8118a45ca9073d1eff05792f06b058109b0fe39a84a80ce7eae71304fcad6`.

## Signed runs

| Signer environment | Slot | First take | Sealed take | Host break |
| --- | --- | --- | --- | --- |
| [Node SDK, temporary accounts](session-1.json) | 1 | 12:06.267 | 05:51.400 | 01:08.600 |
| [Chromium SDK, temporary accounts](browser-2.json) | 2 | 07:46.187 | 06:08.026 | 00:51.974 |

The producer reserved 07:00.000. In each run an independent DJ signature submitted the overrun, then a revised sequence. A successful overrun transaction records an unusable version without locking it. Every step includes the latest-final read. The Node run also exercises duplicate, unauthorized, missing song and post-lock submissions. The browser run checked the producer's disabled arrangement control, switched roles, downloaded sidecut-2.txt, disconnected and reset. Keys existed only in memory. No extension signed these calls.

The acceptance build exercised the shared signing, submission and readback flow before the final styling, optional preview and receipt discovery changes. Its signed calls were not replayed. The final public build was checked separately. Local-only tests cover HTTP 503, malformed JSON, two conflicting observations, exact fit, stale versions and invalid IDs. No live outage or validator split was induced.

## Public site

[Pages release](https://github.com/chuanqili77/sidecut/actions/runs/49136101495) · [Browser checks](../tests/views.py)

| Chromium viewport | Programme | Wallet choice | Account | Before signing |
| --- | --- | --- | --- | --- |
| 1440 × 960 | [Guest](guest-1440.jpg) | [Picker](picker-1440.jpg) | [Menu](account-1440.jpg) | [Review](review-1440.jpg) |
| 390 × 844 | [Guest](guest-390.jpg) | [Picker](picker-390.jpg) | [Menu](account-390.jpg) | [Review](review-390.jpg) |

Full-page captures extend below the stated viewport. Guest checks use live final reads, receipt and catalogue links, and cue export. Controlled EIP-6963 announcements and EIP-1193 account events exercise discovery, rejection and retry, duplicate OKX announcements, address and role changes, wrong-network blocking, switch, disconnect and reload. Balances come from Studionet. This harness cannot sign. Both layouts are simulated browser viewports. No physical handset, mobile wallet or installed extension was exercised.
