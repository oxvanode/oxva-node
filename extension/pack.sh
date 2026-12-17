#!/bin/sh
# Pack the Oxva Node extension.
#   ./pack.sh                      dev build  -> web/oxva-node.zip (has the Server field, localhost + tunnels allowed)
#   ./pack.sh store https://x.y    store build -> dist/oxva-node-store-<version>.zip (fixed server, narrow hosts, no Server field)
set -e
cd "$(dirname "$0")"
FILES="background.js config.js consent.js popup.html popup.css popup.js welcome.html welcome.js ai.html ai.js vendor icons"
if [ "$1" = "store" ]; then
  ORIGIN="${2:?give the public https origin, e.g. ./pack.sh store https://oxva.cloud}"
  case "$ORIGIN" in https://*) ;; *) echo "origin must be https" >&2; exit 1;; esac
  ORIGIN="${ORIGIN%/}"
  B=$(mktemp -d); trap 'rm -rf "$B"' EXIT
  cp -R $FILES "$B"/
  printf '// Store build.\nexport const ORIGIN = "%s";\nexport const DEV = false;\n' "$ORIGIN" > "$B/config.js"
  node -e '
    const fs = require("fs"); const m = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
    m.host_permissions = [process.argv[1] + "/*", "https://robinhood.drpc.org/*"];
    m.externally_connectable = { matches: [process.argv[1] + "/*"] };
    fs.writeFileSync(process.argv[2] + "/manifest.json", JSON.stringify(m, null, 2));
    console.log("version " + m.version);' "$ORIGIN" "$B" > "$B/.v"
  V=$(sed 's/version //' "$B/.v"); rm "$B/.v"
  mkdir -p dist; OUT="$PWD/dist/oxva-node-store-$V.zip"; rm -f "$OUT"
  (cd "$B" && zip -qr "$OUT" manifest.json $FILES)
  echo "packed $(du -h "$OUT" | cut -f1) -> extension/dist/$(basename "$OUT") (server $ORIGIN)"
else
  rm -f ../web/oxva-node.zip
  zip -qr ../web/oxva-node.zip manifest.json $FILES
  echo "packed $(du -h ../web/oxva-node.zip | cut -f1) -> web/oxva-node.zip"
fi
