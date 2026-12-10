"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("petAPI", {
  invoke: (action, payload) => ipcRenderer.invoke("pet:invoke", action, payload),
  onProgress: (callback) => ipcRenderer.on("pet:progress", (_event, percent) => callback(percent)),
  onBubble: (callback) => ipcRenderer.on("pet-bubble:show", (_event, data) => callback(data)),
  onSystemVoice: (callback) => ipcRenderer.on("pet-bubble:system-voice", (_event, text) => callback(text)),
});
