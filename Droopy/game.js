// game.js
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $list = document.getElementById("list");
const sessionId = new URLSearchParams(location.search).get("session");

(async function () {
  if (!sessionId) return ($list.textContent = "Missing session id.");

  const { data, error } = await supabase
    .from("session_slots")
    .select("slot_index, players(name)")
    .eq("session_id", sessionId)
    .order("slot_index", { ascending: true });

  if (error) return ($list.textContent = error.message);

  data.forEach((row) => {
    const div = document.createElement("div");
    div.className = "item";
    div.textContent = row.players?.name
      ? `#${row.slot_index + 1} — ${row.players.name}`
      : `#${row.slot_index + 1} — (empty)`;
    $list.appendChild(div);
  });
})();
