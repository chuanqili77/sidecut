# Sidecut

[Open the radio desk](https://chuanqili77.github.io/sidecut/) · [Deployment](https://explorer-studio.genlayer.com/tx/0x681de57514c8873019de263cd4fd98af187674215fc5326844dbfde91cd24ad8)

A community station gives a guest DJ a fixed slot. Sidecut turns the DJ's sequence of Apple Music US song IDs into a sealed, timed running order. Producers cannot edit submitted durations. Over-limit takes are recorded as OVERRUN but cannot seal the slot. Only a fitting take locks the running order, after which neither the producer nor the DJ can replace it.

## Use the desk

1. Without a wallet, choose Slot 1 or 2. Expand Take history for catalogue lookups and transaction links. Export the locked cue sheet as plain text.
2. Connect a MetaMask or OKX account on Stable Studionet (61999). Choose New slot, give it a title, enter 60–7200 seconds and assign a **different** DJ address. Verify the address carefully. Assignments are permanent.
3. From the DJ wallet, open the slot and arrange 2–10 distinct Apple Music US song IDs. For a 420-second slot try 1441164430 and 1441164585, then replace them with 1441164582 and 1441164589. Preview is advisory. Review and sign the ordered IDs.
4. An overrun records the take and allows a different submission. A fitting sequence immediately closes the slot. Remaining milliseconds become a host talk break.

## Trust and limits

Contract `0x8978a6D94A5e75d8df3C58E880ECe118f6570E11` uses a numbered TreeMap. The next number prevents replayed bookings. A revision index protects against stale edits. Only the assigned DJ can call cut. The contract fixes the Apple lookup endpoint, checks completeness, type, ID uniqueness and duration bounds, then restores the requested ordering. GenLayer strict equality compares independently fetched normalized tuples including title, artist and duration. The deterministic transition uses integer milliseconds. A missing song, bad response or failed agreement cannot seal a take.

The US catalogue remains a common source of trust. Durations exclude crossfades, edits and station processing. Sidecut does not play audio or grant rights. A lost DJ key requires a new slot. Unbounded programme and revision growth can increase read costs. Slot numbers compete globally. Refresh if another producer booked first. The two published examples have curated receipt links. For other slots, the desk queries Studionet history and matches finalized, successful calls to the recorded actor and arguments. Hashes are also cached by the submitting browser. The history endpoint can become slow or unavailable. Run `node tests/history.js` to check both examples against the live index. The contract remains the source of the running order.

## Operating Model

Sidecut is designed for recurring community-radio programming. Producers create a new slot for each programme, assign guest DJs, and export sealed cue sheets into their existing playout workflows.

The project is MIT-licensed and can be self-hosted by participating stations. The current release does not provide subscriptions, advertising, payments, escrow, audio streaming or music licensing. Ongoing operation relies on participating radio communities and open-source maintainers.

## Build and verify

Use Node 24 and npm ci. Run npm run dev locally or npm run build for the relative-path production bundle. GitHub Pages publishes dist. The pinned genlayer-js client routes eth_sendTransaction to the selected EIP-1193 wallet, estimates fees and waits for finality. Reads use latest-final at https://studio.genlayer.com/api.

- Install genvm-linter==0.11.0. Run `genvm-lint setup -c sidecut.py`, `genvm-lint lint sidecut.py --json` and `genvm-lint check sidecut.py --json`. See [checks](evidence/lint.json). The declared runner has an update advisory.
- `node tests/verify.js` checks the finalized deployment, byte equality and SHA-256. Deployment is guarded by the existing evidence file.
- `python tests/boundaries.py` isolates exact fit, invalid requests, outages and mismatched observations with local fixtures.
- [Script signatures](evidence/session-1.json) cover booking, overrun, duplicate, wrong role, missing song, lock and attempted revision after lock. [Browser signatures](evidence/browser-2.json) cover both roles, overrun and lock. Each record includes the final read. The SDK recovered from an HTTP error during gas estimation on the last rejected write using its default gas limit.
- For a **new** live run only, `node tests/session.js` creates a slot. For browser signing build with `npm run build -- --mode acceptance --outDir .browser`, install Python Playwright and Chromium, then run `python tests/browser.py`. Both use fresh in-memory SDK accounts and send real testnet transactions. The production bundle excludes the local signer module.

MIT. Dependencies retain their respective licenses.

[Signed runs, verification commands and public interface captures](evidence/README.md)
