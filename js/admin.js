import { supabase } from "./supabaseClient.js";
const ADMIN_EMAIL = "shashankshahapur5@gmail.com";

const adminStatus = document.getElementById("adminStatus");
const adminIdentity = document.getElementById("adminIdentity");
const adminApp = document.getElementById("adminApp");
const requestsBody = document.getElementById("requestsBody");
const adminMsg = document.getElementById("adminMsg");

const goLogin = () => window.location.replace("login.html");
const goHome = () => window.location.replace("index.html");

let weekOffset = 0;
let allSlots = [];
let slotMap = new Map();
let bookingsBySlot = new Map();

const fmtDate = (d) => { try { return new Date(d + "T00:00:00").toLocaleDateString(); } catch { return d; } };
const weekdayShort = (d) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" });

const startOfWeek = (dateObj) => {
  const d = new Date(dateObj);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  d.setHours(0,0,0,0);
  return d;
};
const addDays = (dateObj, n) => { const d = new Date(dateObj); d.setDate(d.getDate() + n); return d; };
const toISODate = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;

function getWeekDates() {
  const monday = startOfWeek(new Date());
  const target = addDays(monday, weekOffset * 7);
  return [...Array(7)].map((_, i) => toISODate(addDays(target, i)));
}

function statusChip(status) {
  const v = (status || "pending").toLowerCase();
  let bg = "#fff5dd", fg = "#8a6200";
  if (v === "approved") { bg = "#e7f8ee"; fg = "#16784c"; }
  if (v === "rejected") { bg = "#ffe9e9"; fg = "#a12828"; }
  if (v === "cancelled") { bg = "#f0f0f0"; fg = "#666"; }
  return `<span style="display:inline-block;padding:2px 7px;border-radius:999px;background:${bg};color:${fg};font-size:10px;font-weight:700;">${v}</span>`;
}

async function loadSlots() {
  const { data, error } = await supabase
    .from("availability_slots")
    .select("id,slot_date,slot_time,is_active")
    .gte("slot_date", toISODate(new Date()))
    .order("slot_date", { ascending: true })
    .order("slot_time", { ascending: true });

  if (error) throw error;
  allSlots = data || [];
  slotMap = new Map(allSlots.map(s => [Number(s.id), s]));
}

async function loadBookingsMap() {
  const { data, error } = await supabase
    .from("bookings_with_slots")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;

  bookingsBySlot = new Map();
  (data || []).forEach(b => {
    const sid = Number(b.slot_id);
    if (!bookingsBySlot.has(sid)) bookingsBySlot.set(sid, b);
  });
}

function buildCell(slot) {
  const booking = bookingsBySlot.get(Number(slot.id));
  const disabled = !slot.is_active;

  const toggleLabel = disabled ? "Enable" : "Disable";
  const toggleNext = disabled ? "enable" : "disable";

  const toggleHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
      <span style="font-size:10px;font-weight:700;">${disabled ? "Disabled" : "Enabled"}</span>
      <button class="btn-mini"
        style="padding:2px 6px;font-size:10px;line-height:1.2;${disabled ? "background:#fff;color:#3157d5;border-color:#3157d5;" : ""}"
        data-toggle-slot="${slot.id}"
        data-next="${toggleNext}">
        ${toggleLabel}
      </button>
    </div>
  `;

  let bookingHTML = `<div class="muted" style="font-size:10px;">No booking</div>`;
  let actionsHTML = "";

  if (booking) {
    bookingHTML = `
      <div style="font-size:11px;"><strong>${booking.subject || ""}</strong></div>
      <div class="muted" style="font-size:10px;">${booking.name || "Student"} · ${booking.email || ""}</div>
      <div style="font-size:10px;">Status: ${statusChip(booking.status)}</div>
      <div class="muted" style="font-size:10px;">${booking.admin_note || ""}</div>
    `;

    actionsHTML = `
      <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;">
        <button class="btn-mini" style="padding:2px 6px;font-size:10px;" data-action="approve" data-id="${booking.id}" ${booking.status==="approved" ? "disabled":""}>Approve</button>
        <button class="btn-mini btn-danger" style="padding:2px 6px;font-size:10px;" data-action="reject" data-id="${booking.id}" ${booking.status==="rejected" ? "disabled":""}>Reject</button>
        <button class="btn-mini" style="padding:2px 6px;font-size:10px;" data-action="release" data-id="${booking.id}" ${booking.status==="cancelled" ? "disabled":""}>Release</button>
      </div>
    `;
  }

  return `
    <div style="display:grid;gap:4px;min-height:110px;">
      ${toggleHTML}
      <hr style="border:none;border-top:1px solid #eef2f8;margin:0;">
      ${bookingHTML}
      ${actionsHTML}
    </div>
  `;
}

function renderCalendar() {
  const weekDates = getWeekDates();
  const weekSet = new Set(weekDates);
  const weeklySlots = allSlots.filter(s => weekSet.has(s.slot_date));
  const times = [...new Set(allSlots.map(s => s.slot_time))].sort();

  const slotByDateTime = new Map();
  weeklySlots.forEach(s => slotByDateTime.set(`${s.slot_date}|${s.slot_time}`, s));

  let html = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
      <div>
        <button class="btn-mini" id="prevWeekBtn" ${weekOffset<=0 ? "disabled":""}>← Previous Week</button>
        <button class="btn-mini" id="nextWeekBtn" style="margin-left:8px;">Next Week →</button>
      </div>
      <strong>${fmtDate(weekDates[0])} - ${fmtDate(weekDates[6])}</strong>
    </div>
    <div style="overflow:auto;">
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;background:#fff;border:1px solid #e3e8f1;border-radius:12px;">
        <thead>
          <tr>
            <th style="padding:6px;background:#f7f9ff;border-bottom:1px solid #eef2f8;text-align:left;width:64px;">Time</th>
            ${weekDates.map(d => `
              <th style="padding:6px;background:#f7f9ff;border-bottom:1px solid #eef2f8;text-align:left;width:132px;">
                <div style="font-size:11px;color:#5f6f88;">${weekdayShort(d)}</div>
                <div>${fmtDate(d)}</div>
              </th>`).join("")}
          </tr>
        </thead>
        <tbody>
  `;

  times.forEach(t => {
    html += `<tr><td style="padding:6px;border-bottom:1px solid #eef2f8;font-weight:700;vertical-align:top;">${t}</td>`;
    weekDates.forEach(d => {
      const slot = slotByDateTime.get(`${d}|${t}`);
      if (!slot) {
        html += `<td style="padding:6px;border-bottom:1px solid #eef2f8;background:#fafcff;">—</td>`;
      } else {
        const cellBg = slot.is_active ? "#f2fff5" : "#fff1f1";
        html += `<td style="padding:6px;border-bottom:1px solid #eef2f8;vertical-align:top;background:${cellBg};">${buildCell(slot)}</td>`;
      }
    });
    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  requestsBody.innerHTML = html;
}

function bindEvents() {
  document.getElementById("prevWeekBtn")?.addEventListener("click", async () => {
    if (weekOffset > 0) weekOffset--;
    await refreshRender();
  });

  document.getElementById("nextWeekBtn")?.addEventListener("click", async () => {
    weekOffset++;
    await refreshRender();
  });

  document.querySelectorAll("button[data-toggle-slot]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const slotId = Number(btn.dataset.toggleSlot);
      const next = btn.dataset.next;
      const slot = slotMap.get(slotId);
      if (!slot) return;

      btn.disabled = true;
      adminMsg.textContent = "Updating slot...";

      const { error } = await supabase
        .from("availability_slots")
        .update({ is_active: next === "enable" })
        .eq("id", slotId);

      if (error) {
        adminMsg.textContent = error.message;
        btn.disabled = false;
        return;
      }

      adminMsg.textContent = `Slot ${slot.slot_date} ${slot.slot_time} ${next === "enable" ? "enabled" : "disabled"}.`;
      await refreshRender();
    });
  });

  document.querySelectorAll("button[data-action]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;
      if (!id || !action) return;

      btn.disabled = true;
      adminMsg.textContent = "Updating booking...";

      let status = "pending";
      let note = "";

      if (action === "approve") { status = "approved"; note = "Approved by admin"; }
      else if (action === "reject") { status = "rejected"; note = "Rejected by admin"; }
      else if (action === "release") { status = "cancelled"; note = "Slot released by admin"; }

      const { error } = await supabase
        .from("bookings")
        .update({
          status,
          reviewed_at: new Date().toISOString(),
          admin_note: note
        })
        .eq("id", id);

      if (error) {
        adminMsg.textContent = error.message;
        btn.disabled = false;
        return;
      }

      adminMsg.textContent = `Request #${id} updated to ${status}.`;
      await refreshRender();
    });
  });
}

async function refreshRender() {
  await loadSlots();
  await loadBookingsMap();
  renderCalendar();
  bindEvents();
}

(async function init() {
  const { data: sData, error: sErr } = await supabase.auth.getSession();
  if (sErr || !sData?.session) return goLogin();

  const { data: uData, error: uErr } = await supabase.auth.getUser();
  const user = uData?.user;
  if (uErr || !user) return goLogin();

  if ((user.email || "").toLowerCase() !== ADMIN_EMAIL) {
    alert("Access denied: admin only.");
    return goHome();
  }

  adminStatus.textContent = "Admin access granted.";
  adminIdentity.textContent = `Signed in as admin: ${user.email}`;
  adminApp.style.display = "block";

  try {
    await refreshRender();
  } catch (e) {
    adminMsg.textContent = e?.message || "Failed to load admin calendar.";
  }
})();
