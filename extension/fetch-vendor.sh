#!/bin/sh
# Download the third-party files the local AI uses into extension/vendor/.
# They are not kept in git (large, and minified code trips secret scanners).
set -e
cd "$(dirname "$0")"
TF=4.3.2
ORT=1.31.0-dev.20260914-8d85527a0
mkdir -p vendor
curl -fsSL -o vendor/transformers.min.js "https://cdn.jsdelivr.net/npm/@huggingface/transformers@$TF/dist/transformers.min.js"
for f in ort-wasm-simd-threaded.asyncify.mjs ort-wasm-simd-threaded.asyncify.wasm; do
  curl -fsSL -o "vendor/$f" "https://cdn.jsdelivr.net/npm/onnxruntime-web@$ORT/dist/$f"
done
curl -fsSL -o vendor/LICENSE-transformers.txt "https://cdn.jsdelivr.net/npm/@huggingface/transformers@$TF/LICENSE"
curl -fsSL -o vendor/LICENSE-onnxruntime.txt "https://raw.githubusercontent.com/microsoft/onnxruntime/main/LICENSE" 2>/dev/null || true
echo "vendor ready: transformers.js $TF, onnxruntime-web $ORT"
