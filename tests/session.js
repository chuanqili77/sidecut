import { createAccount } from "genlayer-js";
import { client, address, read, submit, final, receipt } from "../chain.js";
import fs from "node:fs";
import assert from "node:assert/strict";
const owner = createAccount(),
  dj = createAccount();
const n = (await read(address, 0)) + 1;
const log = [],
  file = "evidence/session-" + n + ".json";
assert(!fs.existsSync(file));
const save = () => fs.writeFileSync(file, JSON.stringify(log, null, 2));
async function run(name, user, args, state, ok = true) {
  const hash = await submit(
    client(user),
    name === "book" ? "book" : "cut",
    args,
  );
  const item = { name, args, hash };
  console.log(name, hash);
  log.push(item);
  save();
  const tx = await final(hash);
  Object.assign(item, receipt(tx));
  save();
  item.latestFinal = await read(address, n);
  save();
  console.log(
    item.status,
    item.execution,
    item.latestFinal.state,
    JSON.stringify(item.reason)?.slice(0, 250),
  );
  assert.equal(item.status, "FINALIZED");
  assert.equal(item.execution, ok ? "SUCCESS" : "ERROR");
  assert.equal(item.latestFinal.state, state);
  if (!ok) assert.deepEqual(item.latestFinal, log.at(-2).latestFinal);
}
const long = "1441164430,1441164587",
  fit = "1441164589,1441164590";
await run("book", owner, ["After the Rain", dj.address, 420, n], "OPEN");
await run("overrun", dj, [n, 0, long], "OVERRUN");
await run("duplicate", dj, [n, 1, long], "OVERRUN", false);
await run("wrong role", owner, [n, 1, fit], "OVERRUN", false);
await run("missing", dj, [n, 1, "1441164589,1"], "OVERRUN", false);
await run("lock", dj, [n, 1, fit], "LOCKED");
await run("sealed", dj, [n, 2, long], "LOCKED", false);
