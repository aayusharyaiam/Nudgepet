"use strict";

// Runs in a utility process so speech generation never freezes the pet.
const fs = require("node:fs");
const sherpa = require("sherpa-onnx-node");

let tts = null;
let loadedModel = null;

process.parentPort.on("message", ({ data }) => {
  const { id, text, model, tokens, dataDir, out } = data;
  try {
    if (loadedModel !== model) {
      tts = new sherpa.OfflineTts({
        model: { vits: { model, tokens, dataDir }, numThreads: 4, provider: "cpu" },
        maxNumSentences: 1,
      });
      loadedModel = model;
    }
    // Electron forbids external buffers, so ask for a copy.
    const audio = tts.generate({ text, sid: 0, speed: 1.0, enableExternalBuffer: false });
    sherpa.writeWave(out, audio);
    const wav = fs.readFileSync(out);
    fs.rmSync(out, { force: true });
    process.parentPort.postMessage({ id, wav });
  } catch (error) {
    process.parentPort.postMessage({ id, error: String(error && error.message) });
  }
});
