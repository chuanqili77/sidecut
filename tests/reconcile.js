// Read-only verification of archived calls against Stable Studionet.
import { address, read, rpc } from "../chain.js";
import assert from "node:assert/strict";
import script from "../evidence/session-1.json" with { type: "json" };
import browser from "../evidence/browser-2.json" with { type: "json" };

assert.equal(await rpc.getChainId(), 61999);
const rows = await rpc.request({
  method: "sim_getTransactionsForAddress",
  params: [address],
});
for (const series of [script, browser]) {
  let before;
  for (const event of series) {
    const t = rows.find((row) => row.hash === event.hash);
    assert.equal(t.status, "FINALIZED");
    assert.equal(t.from_address.toLowerCase(), event.from.toLowerCase());
    assert.equal(t.to_address.toLowerCase(), address.toLowerCase());
    assert.equal(
      t.consensus_data.leader_receipt[0].execution_result,
      event.execution,
    );
    const detail = await rpc.getTransaction({ hash: event.hash });
    assert.equal(detail.result_name, event.consensus);
    assert.equal(t.num_of_initial_validators, event.validators);
    assert.equal(event.consensus, "MAJORITY_AGREE");
    assert.deepEqual(t.consensus_data.votes, event.votes);
    if (event.execution === "ERROR")
      assert.deepEqual(event.latestFinal, before);
    else assert.equal(event.execution, "SUCCESS");
    before = event.latestFinal;
    console.log(event.hash, t.status, event.execution, before.state);
  }
  assert.deepEqual(await read(address, before.number), before);
  assert.equal(before.state, "LOCKED");
  for (const take of before.takes)
    assert.equal(
      take.total,
      take.tracks.reduce((n, row) => n + row[3], 0),
    );
}
