"use strict";

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// Puts the speech bubble right beside the pet: above, below, left, then right,
// skipping spots taken by an Allow/Deny popup.
function placeBeside(pet, size, area, taken = []) {
  const clamp = (value, low, high) => Math.round(Math.min(high, Math.max(low, value)));
  const spot = (x, y) => ({
    x: clamp(x, area.x, area.x + area.width - size.width),
    y: clamp(y, area.y, area.y + area.height - size.height),
    width: size.width,
    height: size.height,
  });
  const centred = pet.x + pet.width / 2 - size.width / 2;
  const middle = pet.y + pet.height / 2 - size.height / 2;
  const spots = [
    spot(centred, pet.y - size.height),
    spot(centred, pet.y + pet.height),
    spot(pet.x - size.width, middle),
    spot(pet.x + pet.width, middle),
  ];
  return spots.find((s) => !overlaps(s, pet) && !taken.some((t) => overlaps(s, t))) || spots[0];
}

module.exports = { placeBeside };
