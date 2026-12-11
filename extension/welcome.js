import { mountConsent } from "./consent.js";

mountConsent(document.getElementById("consent"), (agreed) => {
  if (!agreed) return window.close();
  document.getElementById("consent").hidden = true;
  document.getElementById("done").hidden = false;
});
