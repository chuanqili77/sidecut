import { findReceipts } from "../history.js";
import { read, address } from "../chain.js";
import proofs from "../proofs.json" with { type: "json" };
import assert from "node:assert/strict";
for (const n of [1, 2]) {
  const s = await read(address, n);
  const actual = await findReceipts(s);
  console.log(n, s.state, actual);
  assert.deepEqual(Object.values(actual), proofs[n]);
}
