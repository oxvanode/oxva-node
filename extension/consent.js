// The disclosure shown before the node does anything. Used by the popup and by welcome.html.
import { ORIGIN } from "./config.js";

const host = new URL(ORIGIN).host;

export function consentHtml() {
  return `
  <h2>Before the node starts</h2>
  <p>While Chrome is open, Oxva Node will:</p>
  <ul>
    <li>Every 10 minutes, send a signed check-in to <b>${host}</b>: this node's id, the extension version and your browser name. The answers to its tasks follow as soon as they are ready.</li>
    <li>Show your reward progress here, and let the <b>${host}</b> page see this node's id, status and version, so your dashboard can manage it.</li>
    <li>Run small read-only requests to Robinhood Chain (latest block number, the hash of one past block) through <b>robinhood.drpc.org</b>. A few kilobytes, almost no CPU.</li>
    <li>Only if you turn on <b>Local AI</b>: download a 23 MB open model from <b>${host}</b> once, and while you are away, turn public text sent by Oxva into numbers (embeddings) on this computer.</li>
    <li>Let Oxva see your IP address at each check-in. Only a salted hash of it is kept, to count one node per connection.</li>
  </ul>
  <p>It never reads your pages, tabs, history, passwords or cookies, never mines, and never asks for a wallet key. Linking a wallet signs a text message only, no transaction.</p>
  <p>Points are not a token and have no cash value. Pause or remove the extension at any time.</p>
  <p><a href="${ORIGIN}/privacy" target="_blank">Privacy policy</a> · <a href="${ORIGIN}/terms" target="_blank">Terms</a></p>
  <div class="act"><button class="b solid" data-agree>Agree and start</button><button class="b line" data-later>Not now</button></div>`;
}

export function mountConsent(el, done) {
  el.innerHTML = consentHtml();
  el.querySelector("[data-agree]").addEventListener("click", async () => {
    await chrome.runtime.sendMessage({ type: "consent", agree: true });
    done?.(true);
  });
  el.querySelector("[data-later]").addEventListener("click", () => done?.(false));
}
