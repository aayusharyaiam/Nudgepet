"use strict";

let player = null;

window.petAPI.onBubble(({ name, text, wav }) => {
  document.getElementById("name").textContent = name;
  document.getElementById("text").textContent = text;
  if (player) player.pause();
  if (!wav) return;
  player = new Audio(URL.createObjectURL(new Blob([wav], { type: "audio/wav" })));
  player.onended = () => URL.revokeObjectURL(player.src);
  player.play();
});

window.petAPI.onSystemVoice((text) => {
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
});
