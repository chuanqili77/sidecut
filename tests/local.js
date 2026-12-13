import { createAccount } from "genlayer-js";
import { selectLocal, disconnect } from "../wallet.js";
export function setup() {
  let roles;
  const lab = document.querySelector("#lab");
  function reset() {
    disconnect();
    roles = [createAccount(), createAccount()];
    lab.innerHTML =
      "<button>Producer</button><button>DJ</button><button>Disconnect</button><button>Reset</button><code>" +
      roles[1].address +
      "</code>";
    const b = lab.querySelectorAll("button");
    b[0].onclick = () => selectLocal(roles[0], "Producer");
    b[1].onclick = () => selectLocal(roles[1], "DJ");
    b[2].onclick = disconnect;
    b[3].onclick = reset;
  }
  reset();
}
