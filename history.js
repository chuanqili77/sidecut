import { abi } from "genlayer-js";
import { address, rpc } from "./chain.js";
export async function findReceipts(show) {
  const rows = await rpc.request({
    method: "sim_getTransactionsForAddress",
    params: [address],
  });
  const found = {};
  for (const tx of rows) {
    if (
      tx.status !== "FINALIZED" ||
      tx.consensus_data?.leader_receipt?.[0]?.execution_result !== "SUCCESS" ||
      !tx.data?.calldata ||
      tx.to_address?.toLowerCase() !== address.toLowerCase()
    )
      continue;
    try {
      const decoded = abi.calldata.decode(
        Uint8Array.from(atob(tx.data.calldata), (c) => c.charCodeAt(0)),
      );
      const fn = decoded.get(""),
        [a, b, c, d] = decoded.get("args"),
        actor = tx.from_address.toLowerCase();
      if (
        fn === "book" &&
        Number(d) === show.number &&
        actor === show.producer &&
        a.trim() === show.title &&
        b.toLowerCase() === show.dj &&
        Number(c) * 1000 === show.limit
      )
        found[0] = tx.hash;
      if (
        fn === "cut" &&
        Number(a) === show.number &&
        actor === show.dj &&
        show.takes[Number(b)]?.ids === c
      )
        found[Number(b) + 1] = tx.hash;
    } catch {
      continue;
    }
  }
  return found;
}
