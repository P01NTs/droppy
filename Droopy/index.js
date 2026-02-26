const MAX = 10;

// Example data (replace with API later)
let availablePlayers = [
  "Player 1",
  "Player 2",
  "Player 3",
  "Player 4",
  "Player 5",
  "Player 6",
  "Player 7",
  "Player 8",
  "Player 9",
  "Player 10",
  "Player 11",
  "Player 12",
  "Player 13",
];

let slots = Array(MAX).fill(null); // null = free spot

const $slots = document.getElementById("slots");
const $available = document.getElementById("available");
const $nextBtn = document.getElementById("nextBtn");

function firstFreeIndex() {
  return slots.findIndex((s) => s === null);
}

function allFilled() {
  return slots.every((s) => s !== null);
}

function render() {
  // slots
  $slots.innerHTML = "";
  slots.forEach((name, i) => {
    const div = document.createElement("div");
    if (name) {
      div.className = "slot filled";
      div.textContent = name;
      div.title = "Click to remove";
      div.onclick = () => {
        // remove: put back into available (keep sorted optional)
        availablePlayers.push(name);
        availablePlayers.sort((a, b) => a.localeCompare(b));
        slots[i] = null;
        render();
      };
    } else {
      div.className = "slot";
      div.textContent = "Free spot";
      div.title = "Free spot";
    }
    $slots.appendChild(div);
  });

  // available list
  $available.innerHTML = "";
  availablePlayers.forEach((name) => {
    const div = document.createElement("div");
    div.className = "item";
    div.textContent = name;
    div.onclick = () => {
      const idx = firstFreeIndex();
      if (idx === -1) return; // no free slots
      slots[idx] = name;
      availablePlayers = availablePlayers.filter((p) => p !== name);
      render();
    };
    $available.appendChild(div);
  });

  // button
  $nextBtn.disabled = !allFilled();
}

$nextBtn.addEventListener("click", () => {
  // store selection and go next page
  localStorage.setItem("selectedPlayers", JSON.stringify(slots));
  window.location.href = "game.html";
});

render();
