// app.js

const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MAX = 10;
const SESSION_KEY = "droopy_session_id";

const $slots = document.getElementById("slots");
const $available = document.getElementById("available");
const $nextBtn = document.getElementById("nextBtn");
const $gameDate = document.getElementById("gameDate");

let sessionId = null;
let availablePlayers = []; // [{id,name}]
let slots = Array(MAX).fill(null); // {player_id,name} or null

function pad2(n) {
  return String(n).padStart(2, "0");
}
function toYYYYMMDD(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

// Next Friday (always future, not today)
function nextFridayYYYYMMDD() {
  const today = new Date();
  const day = today.getDay(); // 0 Sun ... 5 Fri
  let diff = (5 - day + 7) % 7;
  if (diff === 0) diff = 7; // if today is Friday => next Friday
  const nf = new Date(today);
  nf.setDate(today.getDate() + diff);
  return toYYYYMMDD(nf);
}

function firstFreeIndex() {
  return slots.findIndex((s) => s === null);
}
function allFilled() {
  return slots.every((s) => s !== null);
}

async function ensureSession() {
  const stored = localStorage.getItem(SESSION_KEY);

  if (stored) {
    const { data, error } = await sb
      .from("sessions")
      .select("id")
      .eq("id", stored)
      .maybeSingle();
    if (!error && data?.id) {
      sessionId = data.id;
      return;
    }
    localStorage.removeItem(SESSION_KEY);
  }

  // Create new session with default date = next Friday
  const defaultDate = nextFridayYYYYMMDD();
  const { data, error } = await sb
    .from("sessions")
    .insert({ game_date: defaultDate })
    .select("id")
    .single();

  if (error) throw error;

  sessionId = data.id;
  localStorage.setItem(SESSION_KEY, sessionId);

  // create 10 empty rows
  const rows = Array.from({ length: MAX }, (_, i) => ({
    session_id: sessionId,
    slot_index: i,
    player_id: null,
  }));

  const { error: slotError } = await sb.from("session_slots").insert(rows);
  if (
    slotError &&
    !String(slotError.message || "")
      .toLowerCase()
      .includes("duplicate")
  ) {
    throw slotError;
  }
}

async function loadSessionDate() {
  const { data, error } = await sb
    .from("sessions")
    .select("game_date")
    .eq("id", sessionId)
    .single();

  if (error) throw error;

  const dbDate = data?.game_date; // 'YYYY-MM-DD' or null
  const value = dbDate || nextFridayYYYYMMDD();
  $gameDate.value = value;

  // If null in DB, persist the default
  if (!dbDate) {
    await sb.from("sessions").update({ game_date: value }).eq("id", sessionId);
  }
}

async function saveSessionDate(value) {
  const { error } = await sb
    .from("sessions")
    .update({ game_date: value })
    .eq("id", sessionId);
  if (error) alert(error.message);
}

async function loadPlayers() {
  const { data, error } = await sb
    .from("players")
    .select("id,name,is_active")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) throw error;
  availablePlayers = data;
}

async function loadSlots() {
  const { data, error } = await sb
    .from("session_slots")
    .select("slot_index, player_id, players(name)")
    .eq("session_id", sessionId)
    .order("slot_index", { ascending: true });

  if (error) throw error;

  slots = Array(MAX).fill(null);

  for (const row of data) {
    if (row.player_id) {
      slots[row.slot_index] = {
        player_id: row.player_id,
        name: row.players?.name ?? "Player",
      };
    }
  }

  const pickedIds = new Set(slots.filter(Boolean).map((s) => s.player_id));
  availablePlayers = availablePlayers.filter((p) => !pickedIds.has(p.id));
}

async function assignPlayerToFirstFree(player) {
  const idx = firstFreeIndex();
  if (idx === -1) return;

  const { error } = await sb
    .from("session_slots")
    .update({ player_id: player.id })
    .eq("session_id", sessionId)
    .eq("slot_index", idx);

  if (error) return alert(error.message);

  slots[idx] = { player_id: player.id, name: player.name };
  availablePlayers = availablePlayers.filter((p) => p.id !== player.id);
  render();
}

async function removePlayerFromSlot(slotIndex) {
  const current = slots[slotIndex];
  if (!current) return;

  const { error } = await sb
    .from("session_slots")
    .update({ player_id: null })
    .eq("session_id", sessionId)
    .eq("slot_index", slotIndex);

  if (error) return alert(error.message);

  availablePlayers.push({ id: current.player_id, name: current.name });
  availablePlayers.sort((a, b) => a.name.localeCompare(b.name));
  slots[slotIndex] = null;
  render();
}

function render() {
  $slots.innerHTML = "";
  slots.forEach((s, i) => {
    const div = document.createElement("div");
    if (s) {
      div.className = "slot filled";
      div.textContent = s.name;
      div.title = "Click to remove";
      div.onclick = () => removePlayerFromSlot(i);
    } else {
      div.className = "slot";
      div.textContent = "Free spot";
    }
    $slots.appendChild(div);
  });

  $available.innerHTML = "";
  availablePlayers.forEach((p) => {
    const div = document.createElement("div");
    div.className = "item";
    div.textContent = p.name;
    div.onclick = () => assignPlayerToFirstFree(p);
    $available.appendChild(div);
  });

  $nextBtn.disabled = !allFilled();
}

$nextBtn.addEventListener("click", () => {
  window.location.href = `game.html?session=${encodeURIComponent(sessionId)}`;
});

$gameDate.addEventListener("change", () => {
  if ($gameDate.value) saveSessionDate($gameDate.value);
});

(async function init() {
  try {
    await ensureSession();
    await loadSessionDate();
    await loadPlayers();
    await loadSlots();
    render();
  } catch (e) {
    console.error(e);
    alert(e.message || "Initialization error");
  }
})();
