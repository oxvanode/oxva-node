import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { EXT } from "./harness.mjs";

const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8"));

test("the extension asks for no more than these permissions", () => {
  assert.deepEqual([...manifest.permissions].sort(), ["alarms", "idle", "offscreen", "storage"]);
  assert.equal(manifest.content_scripts, undefined, "it must never run inside web pages");
  assert.equal(manifest.optional_permissions, undefined);
  assert.equal(manifest.optional_host_permissions, undefined);
  for (const h of manifest.host_permissions) assert.ok(!["<all_urls>", "*://*/*", "https://*/*", "http://*/*"].includes(h), h);
});

test("every file the manifest names exists", () => {
  for (const f of [manifest.background.service_worker, manifest.action.default_popup, ...Object.values(manifest.icons)]) assert.ok(fs.existsSync(path.join(EXT, f)), f);
});

test("the store package is locked to oxva.cloud and the chain's RPC", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "oxva-pack-"));
  try {
    const dir = path.join(tmp, "extension");
    fs.cpSync(EXT, dir, { recursive: true, filter: (p) => !/[/\\](vendor|dist)$/.test(p) });
    fs.mkdirSync(path.join(dir, "vendor")); fs.writeFileSync(path.join(dir, "vendor", "stub.txt"), "the AI runtime is not needed here");
    execFileSync("sh", ["pack.sh", "store", "https://oxva.cloud/"], { cwd: dir });
    const read = (f) => execFileSync("unzip", ["-p", path.join(dir, "dist", `oxva-node-store-${manifest.version}.zip`), f], { encoding: "utf8" });
    const m = JSON.parse(read("manifest.json")), config = read("config.js");
    assert.deepEqual(m.host_permissions, ["https://oxva.cloud/*", "https://robinhood.drpc.org/*"]);
    assert.deepEqual(m.externally_connectable, { matches: ["https://oxva.cloud/*"] }, "only our own site may talk to the node");
    assert.equal(m.version, manifest.version);
    assert.match(config, /ORIGIN = "https:\/\/oxva\.cloud"/);
    assert.match(config, /DEV = false/);
    assert.throws(() => execFileSync("sh", ["pack.sh", "store", "http://oxva.cloud"], { cwd: dir, stdio: "ignore" }), "plain http must be refused");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
