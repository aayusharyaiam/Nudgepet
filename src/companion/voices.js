"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const base = "https://huggingface.co/csukuangfj";

// ljspeech is public domain. ryan is CC BY-NC-SA 4.0: non-commercial, credited.
const VOICES = {
  female: {
    label: "Female (LJSpeech)",
    file: "en_US-ljspeech-high.onnx",
    url: `${base}/vits-piper-en_US-ljspeech-high/resolve/main/en_US-ljspeech-high.onnx`,
    bytes: 114199139,
    sha256: "fea8faae21240174e972568a004f1d7afb01a93dbc7b3a58c36ecdc1bae82e33",
  },
  male: {
    label: "Male (Ryan)",
    file: "en_US-ryan-high.onnx",
    url: `${base}/vits-piper-en_US-ryan-high/resolve/main/en_US-ryan-high.onnx`,
    bytes: 120786923,
    sha256: "4343c10fd88301574d2012b3d006fa5fc8fdf18d04ca9564ef399eed180d8788",
  },
};

function voicePath(dir, id) {
  return path.join(dir, VOICES[id].file);
}

function isInstalled(dir, id) {
  try {
    return fs.statSync(voicePath(dir, id)).size === VOICES[id].bytes;
  } catch {
    return false;
  }
}

// Downloads one voice, checks it, then deletes the other to save space.
async function download(dir, id, { fetchImpl, onProgress = () => {} }) {
  const voice = VOICES[id];
  if (!isInstalled(dir, id)) {
    fs.mkdirSync(dir, { recursive: true });
    const partial = `${voicePath(dir, id)}.part`;
    const response = await fetchImpl(voice.url);
    if (!response.ok) throw new Error(`Download failed (HTTP ${response.status})`);
    const hash = crypto.createHash("sha256");
    const handle = await fs.promises.open(partial, "w");
    let received = 0;
    try {
      for await (const chunk of response.body) {
        hash.update(chunk);
        await handle.write(chunk);
        received += chunk.length;
        onProgress(Math.min(100, Math.floor((received / voice.bytes) * 100)));
      }
    } finally {
      await handle.close();
    }
    if (hash.digest("hex") !== voice.sha256) {
      fs.rmSync(partial, { force: true });
      throw new Error("The downloaded voice failed its checksum. Please try again.");
    }
    fs.renameSync(partial, voicePath(dir, id));
  }
  for (const other of Object.keys(VOICES)) {
    if (other !== id) fs.rmSync(voicePath(dir, other), { force: true });
  }
}

module.exports = { VOICES, voicePath, isInstalled, download };
