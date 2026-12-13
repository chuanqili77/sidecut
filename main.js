import { address, read, submit, final, receipt } from "./chain.js";
import {
  wallet as w,
  init,
  disconnect,
  choices,
  connect,
  short,
  signer,
  switchChain,
} from "./wallet.js";
import { isAddress } from "viem";
import { findReceipts } from "./history.js";
import proofs from "./proofs.json";
const $ = (s) => document.querySelector(s),
  el = (id) => $("#" + id);
const modal = el("modal"),
  panel = el("panel"),
  progress = el("progress");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const explorer = "https://explorer-studio.genlayer.com/";
const link = (h) =>
  /^0x[a-fA-F0-9]{64}$/.test(h)
    ? '<a target="_blank" href="' + explorer + "tx/" + h + '">View receipt</a>'
    : "";
const time = (n) =>
  [Math.floor(n / 60000), Math.floor(n / 1000) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":") +
  "." +
  String(n % 1000).padStart(3, "0");
let show,
  count,
  busy = false,
  lastIdentity = "",
  pending = null,
  loading = false;
let refs = JSON.parse(localStorage.getItem("receipts") || "{}");
const proof = (n, i) => link(proofs[n]?.[i] || refs[n + "-" + i]);
el("contract").href = explorer + "tx/" + proofs.deploy;
el("contract").title = address;
function message(text, hash, again) {
  progress.hidden = false;
  progress.innerHTML =
    esc(text) +
    " " +
    link(hash) +
    (again ? "<button>Retry check</button>" : "");
  if (again) progress.querySelector("button").onclick = again;
}
function open(html) {
  panel.innerHTML = html;
  modal.showModal();
}
el("close").onclick = () => modal.close();
const onChain = () => w.address && w.network === 61999;
const role = () =>
  !w.address
    ? "Visitor"
    : show?.dj === w.address.toLowerCase()
      ? "Assigned DJ"
      : show?.producer === w.address.toLowerCase()
        ? "Producer"
        : "Listener";
async function authorize(entry) {
  modal.close();
  try {
    await connect(entry);
    if (!pending && !progress.querySelector("a")) progress.hidden = true;
  } catch {
    message("Authorization declined or unavailable. Connect again when ready.");
  }
}
function menu() {
  if (!w.address) {
    const list = choices();
    if (!list.length)
      return open(
        "<h2>No wallet detected</h2><p>Enable MetaMask or OKX Wallet, then refresh.</p>",
      );
    if (list.length === 1) return authorize(list[0]);
    open(
      "<h2>Choose wallet</h2>" +
        list.map((x) => "<button>" + esc(x.brand) + "</button>").join(" "),
    );
    panel
      .querySelectorAll("button")
      .forEach((b, i) => (b.onclick = () => authorize(list[i])));
  } else {
    open(
      "<small>" +
        role() +
        "</small><h2>" +
        esc(w.name) +
        "</h2><code>" +
        esc(w.address) +
        "</code><p>Network · " +
        (onChain() ? "Stable Studionet 61999" : w.network) +
        '</p><p>Studionet balance · <span id="balance">' +
        esc(w.balance) +
        '</span></p><button id="copy">Copy address</button> <button id="out">Disconnect</button>',
    );
    el("copy").onclick = async () => {
      await navigator.clipboard.writeText(w.address);
      el("copy").textContent = "Copied";
    };
    el("out").onclick = () => {
      modal.close();
      disconnect();
    };
  }
}
function identity() {
  const id = w.address + w.network + w.name;
  el("account").innerHTML =
    (w.address && !onChain()
      ? '<button id="switch">Switch network</button>'
      : "") +
    '<button id="wallet" ' +
    (w.busy ? "disabled" : "") +
    ">" +
    (w.busy
      ? "Connecting…"
      : w.address
        ? short(w.address) + " ▾"
        : "Connect Wallet") +
    "</button>";
  el("wallet").onclick = menu;
  if (el("switch"))
    el("switch").onclick = () =>
      switchChain().catch(() =>
        message("Network switch declined. Select Stable Studionet 61999."),
      );
  if (id !== lastIdentity) {
    modal.close();
    lastIdentity = id;
    render();
  }
  if (el("balance")) el("balance").textContent = w.balance;
  controls();
}
function controls() {
  el("new").disabled =
    busy || loading || count === undefined || (!!w.address && !onChain());
  el("reload").disabled = loading || busy;
  el("number").disabled = loading || busy;
  if (el("edit"))
    el("edit").disabled =
      !onChain() || role() !== "Assigned DJ" || busy || loading;
}
async function load(n) {
  loading = true;
  controls();
  try {
    const size = await read(address, 0);
    n = Number.isInteger(n) && n > 0 && n <= size ? n : size;
    const data = n ? await read(address, n) : null;
    count = size;
    show = data;
    if (data && !proofs[n]) {
      findReceipts(data)
        .then((found) => {
          for (const [i, h] of Object.entries(found)) refs[n + "-" + i] = h;
          if (show === data)
            for (const slot of document.querySelectorAll("[data-proof]"))
              slot.innerHTML = proof(n, +slot.dataset.proof);
        })
        .catch(() => {
          /* Evidence lookup is optional. Final state is authoritative. */
        });
    }
    if (n) history.replaceState(null, "", "#" + n);
    el("number").innerHTML = Array.from(
      { length: size },
      (_, i) =>
        '<option value="' +
        (size - i) +
        '">Slot ' +
        String(size - i).padStart(2, "0") +
        "</option>",
    ).join("");
    el("number").value = n;
    render();
  } finally {
    loading = false;
    controls();
  }
}
function refresh(n) {
  message("Reading latest-final…");
  load(n)
    .then(() => {
      progress.hidden = true;
    })
    .catch(() =>
      message(
        "Schedule unavailable. Last loaded data may be stale.",
        null,
        () => refresh(n),
      ),
    );
}
el("reload").onclick = () => refresh(show?.number);
el("number").onchange = (e) => refresh(+e.target.value);
function render() {
  if (count === undefined) return;
  const desk = el("desk");
  if (!show) {
    desk.innerHTML = "<h1>Book your first radio slot</h1>";
    return;
  }
  const { number: n, title, producer, dj, limit, state, takes } = show;
  const t = takes.at(-1),
    delta = limit - (t?.total || 0),
    sealed = state === "LOCKED";
  let cursor = 0;
  const rows = (t?.tracks || [])
    .map(([id, artist, name, d], i) => {
      const start = cursor;
      cursor += d;
      return (
        '<div class="row"><small>' +
        String(i + 1).padStart(2, "0") +
        "</small><div><b>" +
        esc(name) +
        "</b><br>" +
        esc(artist) +
        "</div><code>" +
        time(start) +
        " → " +
        time(cursor) +
        "</code><b>" +
        time(d) +
        "</b></div>"
      );
    })
    .join("");
  const hint = sealed
    ? "Running order sealed. Export the cues for playout."
    : delta < 0
      ? "Too long. The assigned DJ must shorten the set and resubmit."
      : "Only the assigned DJ can submit the running order.";
  desk.innerHTML = `<section class="hero"><div><small class="badge">${state} · SLOT ${n}</small><h1>${esc(title)}</h1><p>Radio running order · ${time(limit)} slot</p>
 <div class="clock">${time(Math.abs(delta))}</div><small>${delta < 0 ? "OVER LIMIT" : sealed ? "TALK BREAK" : "AVAILABLE AIRTIME"}</small></div>
 <div class="tape" aria-hidden="true"><div class="label"><strong>SC</strong> <span>SIDE A &nbsp; / &nbsp; ${String(n).padStart(2, "0")}</span></div><div class="window"><i></i><em></em><i></i></div><small>STEREO &nbsp; • &nbsp; NORMAL POSITION &nbsp; / &nbsp; TYPE I</small></div></section>
 <section class="strip"><div class="timeline">${(t?.tracks || []).map((r, i) => '<div style="flex:' + r[3] + '">' + String(i + 1).padStart(2, "0") + "</div>").join("")}${delta > 0 ? '<div class="gap" style="flex:' + delta + '"></div>' : ""}</div><div class="ends"><span>00:00</span><span>${time(Math.max(cursor, limit))}</span></div></section>
 <div class="spread"><section><small>TAKE ${takes.length} / ${t?.tracks.length || 0} SONGS</small><h2>Running order</h2>${rows || "<p>No tracks submitted yet. Prepare 2–10 Apple Music US song IDs.</p>"}
 ${sealed ? '<div class="row"><small>MIC</small><b>Talk break</b><code>' + time(cursor) + " → " + time(limit) + "</code><b>" + time(delta) + "</b></div>" : ""}
 <p>${hint}</p><button class="primary" id="${sealed ? "export" : "edit"}">${sealed ? "↓ Export cue sheet" : "Arrange tracks →"}</button></section>
 <section class="notes"><small>YOUR ROLE / ${role()}</small><h2>Session notes</h2>
 Producer · <span data-proof="0">${proof(n, 0)}</span><code>${producer}</code>Guest DJ<code>${dj}</code>
 <p>Validators independently match Apple US song IDs and durations. A set at or below the slot limit locks automatically.</p>
 </section></div><section class="history"><h2>Take history</h2>${
   takes
     .map(
       (a, i) =>
         `<details><summary>Take ${i + 1} · ${time(a.total)} · ${a.total > limit ? "Over by " + time(a.total - limit) : "Locked"} </summary><p>${a.tracks.map((x) => esc(x[2]) + " · " + time(x[3])).join("<br>")}</p><a href="https://itunes.apple.com/lookup?id=${a.ids}" target="_blank">Apple lookup</a> <span data-proof="${i + 1}">${proof(n, i + 1)}</span></details>`,
     )
     .reverse()
     .join("") || "Waiting for the DJ."
 }</section>`;
  if (sealed)
    el("export").onclick = () => {
      let ms = 0;
      const cues = t.tracks
        .concat([["", "Host", "Talk break", delta]])
        .map(([id, a, b, d]) => {
          const start = ms;
          ms += d;
          return (
            time(start) + " – " + time(ms) + "  " + a + " / " + b + "  " + id
          );
        });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([[title, address, "Slot " + n, ...cues].join("\n")], {
          type: "text/plain",
        }),
      );
      a.download = "sidecut-" + n + ".txt";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 500);
    };
  else
    el("edit").onclick = () => arrange(t?.tracks.map((x) => x[0]) || ["", ""]);
  controls();
}
el("new").onclick = () => {
  if (!w.address) return menu();
  open(
    '<small>PRODUCER / NEW SLOT</small><h2>Book airtime</h2><form><label>Programme<input required id="title" maxlength="64" placeholder="Sunday Selects"></label><label>Duration in seconds · 60–7200<input required type="number" min="60" max="7200" value="420" id="seconds"></label><label>Guest DJ wallet<input required id="dj" placeholder="0x…"></label><p id="error">The DJ assignment and slot length are permanent.</p><button class="primary">Review slot</button></form>',
  );
  panel.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const dj = el("dj").value.trim(),
      title = el("title").value.trim();
    if (
      !title ||
      !isAddress(dj) ||
      dj.toLowerCase() === w.address.toLowerCase() ||
      /^0x0+$/.test(dj)
    ) {
      el("error").textContent =
        "Use a title and a different, valid DJ address.";
      return;
    }
    review("book", [title, dj, +el("seconds").value, count + 1]);
  };
};
function arrange(ids) {
  open(
    "<small>GUEST DJ / SLOT " +
      show.number +
      "</small><h2>Arrange tracks</h2><p>Enter 2–10 unique Apple Music US song IDs or paste track links with ?i=. A fitting set locks immediately.</p><form>" +
      ids
        .map(
          (id, i) =>
            '<div class="inputrow"><input required aria-label="Song ' +
            (i + 1) +
            '" placeholder="Song ID" value="' +
            esc(id) +
            '"><button type="button" data-up="' +
            i +
            '" ' +
            (!i ? "disabled" : "") +
            '>↑</button><button type="button" data-remove="' +
            i +
            '" ' +
            (ids.length <= 2 ? "disabled" : "") +
            ">−</button></div>",
        )
        .join("") +
      '<button id="add" type="button" ' +
      (ids.length === 10 ? "disabled" : "") +
      '>＋ Song</button> <button type="button" id="preview">Preview timings</button><p id="error"></p><button class="primary">Review take</button></form>',
  );
  const values = () =>
    Array.from(
      panel.querySelectorAll("input"),
      (x) => x.value.trim().match(/[?&]i=(\d+)/)?.[1] || x.value.trim(),
    );
  const area = el("error");
  panel.querySelector("form").oninput = () => (area.textContent = "");
  el("preview").onclick = async () => {
    const v = values();
    if (
      v.some((x) => !/^[1-9]\d{0,11}$/.test(x)) ||
      new Set(v).size !== v.length
    ) {
      area.textContent = "Enter unique song IDs first.";
      return;
    }
    area.textContent = "Checking Apple US…";
    try {
      const r = await fetch(
        "https://itunes.apple.com/lookup?id=" + v.join(","),
        { signal: AbortSignal.timeout(15000) },
      );
      const data = await r.json();
      if (!area.isConnected || v.join() !== values().join()) return;
      const rows = v.map((id) =>
        data.results.find((x) => String(x.trackId) === id && x.kind === "song"),
      );
      const diff = show.limit - rows.reduce((a, x) => a + x.trackTimeMillis, 0);
      area.innerHTML =
        rows
          .map((x) => esc(x.trackName) + " · " + time(x.trackTimeMillis))
          .join("<br>") +
        "<br><b>Preview only · " +
        time(Math.abs(diff)) +
        (diff < 0 ? " over" : " left") +
        "</b>";
    } catch {
      area.textContent =
        "Preview unavailable. Check your Apple US song IDs. Consensus checks again on submission.";
    }
  };
  el("add").onclick = () => arrange(values().concat(""));
  panel.querySelectorAll("[data-up]").forEach(
    (b, i) =>
      (b.onclick = () => {
        const v = values();
        [v[i - 1], v[i]] = [v[i], v[i - 1]];
        arrange(v);
      }),
  );
  panel
    .querySelectorAll("[data-remove]")
    .forEach(
      (b, i) => (b.onclick = () => arrange(values().filter((_, j) => i !== j))),
    );
  panel.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const v = values();
    if (
      v.some((x) => !/^[1-9]\d{0,11}$/.test(x)) ||
      new Set(v).size !== v.length ||
      show.takes.some((t) => t.ids === v.join(","))
    ) {
      el("error").textContent = "Use unique numeric song IDs and a new order.";
      return;
    }
    review("cut", [show.number, show.takes.length, v.join(",")]);
  };
}
function review(fn, args) {
  const user = w.address,
    n = fn === "book" ? args[3] : args[0],
    i = fn === "book" ? 0 : args[1] + 1;
  open(
    "<small>STABLE STUDIONET / 61999</small><h2>" +
      (i ? "Submit take " + i : "Book slot " + n) +
      "</h2><code>" +
      user +
      "</code><p>" +
      esc(
        i
          ? show.title + " · " + args[2]
          : args[0] + " · " + args[2] + "s · DJ " + args[1],
      ) +
      "</p><p>" +
      (i
        ? "If it fits, no further edits will be possible."
        : "Only this DJ may submit tracks.") +
      '</p><button class="primary" id="confirm">Confirm & sign</button>',
  );
  el("confirm").onclick = async () => {
    modal.close();
    busy = true;
    controls();
    message("Waiting for signature…");
    try {
      const hash = await submit(await signer(user), fn, args);
      pending = { hash, n, i, fn, args, user };
      sessionStorage.setItem("pending", JSON.stringify(pending));
      message("Submitted", hash);
      await check();
    } catch (e) {
      busy = false;
      controls();
      message(
        /reject|denied|4001/i.test(e.message)
          ? "Signature declined. No take submitted."
          : "Submission unavailable. " + e.message.slice(0, 180),
      );
    }
  };
}
async function check() {
  const { hash, n, i, args, fn } = pending;
  let r;
  busy = true;
  controls();
  try {
    message("Submitted · Waiting for consensus and finality…", hash);
    r = receipt(await final(hash));
    if (r.status !== "FINALIZED" || !r.execution) throw Error();
  } catch {
    return message(
      "Final result unavailable. Check again before submitting.",
      hash,
      check,
    );
  }
  const ok = r.execution === "SUCCESS";
  if (ok) {
    refs[n + "-" + i] = hash;
    localStorage.setItem("receipts", JSON.stringify(refs));
  }
  async function reread() {
    try {
      await load(n);
      if (
        ok &&
        (show?.number !== n ||
          (i
            ? show.takes[i - 1]?.ids !== args[2]
            : show.dj !== args[1].toLowerCase()))
      )
        throw Error();
      if (import.meta.env.MODE === "acceptance")
        window.dispatchEvent(
          new CustomEvent("verified", {
            detail: { ...r, args, fn, latestFinal: show },
          }),
        );
      pending = null;
      sessionStorage.removeItem("pending");
      busy = false;
      controls();
      message(
        ok
          ? "FINALIZED · SUCCESS · " +
              show.state +
              " · Final schedule verified."
          : "Execution failed. " +
              (typeof r.reason?.payload === "string"
                ? r.reason.payload.slice(0, 140)
                : "Check the song IDs and assigned wallet."),
        hash,
      );
    } catch {
      message(
        (ok ? "Execution succeeded." : "Execution failed.") +
          " Final read unavailable. Retry reading only.",
        hash,
        reread,
      );
    }
  }
  await reread();
}
init(identity);
identity();
if (import.meta.env.MODE === "acceptance")
  import("./tests/local.js").then((m) => m.setup());
pending = JSON.parse(sessionStorage.getItem("pending") || "null");
if (pending) check();
else refresh(Number(location.hash.slice(1)));
