// Oxva Local AI, in an offscreen page the extension opens only while it has AI work.
// One small open model (all-MiniLM-L6-v2, 8-bit, about 23 MB) turns public text into embeddings.
// The model is fetched from the Oxva server once and kept in this extension's cache.
// The runtime (transformers.js + ONNX Runtime) is bundled in vendor/; no code is loaded from anywhere else.
import { pipeline, env } from "./vendor/transformers.min.js";

const MODEL = "Xenova/all-MiniLM-L6-v2";
const DTYPE = "q8";

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = {
  mjs: chrome.runtime.getURL("vendor/ort-wasm-simd-threaded.asyncify.mjs"),
  wasm: chrome.runtime.getURL("vendor/ort-wasm-simd-threaded.asyncify.wasm"),
};
// offscreen pages are not cross-origin isolated, so ONNX Runtime runs single-threaded on the CPU
env.backends.onnx.wasm.numThreads = 1;
// the engine ships inside the extension: no point caching it, and the Cache API refuses chrome-extension:// URLs (Chrome lists that warning under Errors)
env.useWasmCache = false;

let pipe = null, backend = null, loading = null;

async function hasWebGPU() {
  try { return !!(navigator.gpu && (await navigator.gpu.requestAdapter())); } catch { return false; }
}

function progress(p) {
  if (p.status === "progress" && p.file?.endsWith(".onnx")) {
    chrome.runtime.sendMessage({ type: "ai-progress", pct: Math.round(p.progress ?? 0) }).catch(() => {});
  }
}

async function load(origin) {
  if (pipe) return { backend };
  loading ??= (async () => {
    env.remoteHost = origin.replace(/\/$/, "") + "/models/";
    env.remotePathTemplate = "{model}/";
    const tries = (await hasWebGPU()) ? ["webgpu", "wasm"] : ["wasm"];
    let last;
    for (const device of tries) {
      try {
        pipe = await pipeline("feature-extraction", MODEL, { device, dtype: DTYPE, progress_callback: progress });
        // a first run proves the backend works on this machine
        await pipe(["warm up"], { pooling: "mean", normalize: true });
        backend = device;
        return { backend };
      } catch (e) {
        last = e; pipe = null;
      }
    }
    throw last;
  })();
  try { return await loading; } finally { loading = null; }
}

async function embed(texts) {
  const out = await pipe(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}

chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg?.target !== "ai") return;
  (async () => {
    if (msg.type === "load") return { ok: true, ...(await load(msg.origin)) };
    if (msg.type === "embed") {
      await load(msg.origin);
      const t0 = performance.now();
      const vectors = await embed(msg.texts);
      return { ok: true, backend, vectors, ms: Math.round(performance.now() - t0) };
    }
    return { ok: false, error: "unknown" };
  })().then(reply, (e) => reply({ ok: false, error: String(e?.message ?? e).slice(0, 200) }));
  return true;
});
