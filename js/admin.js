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

const fmtDate = (d) => {
  try { return new Date(d + "T00:00:00").toLocaleDateString(); }
  catch { return d; }
};
const weekdayShort = (d) => new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" });

const startOfWeek = (dateObj) => {
  const d = new Date(dateObj);
  const day = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (dateObj, n) => {
  const d = new Date(dateObj);
  d.setDate(d.getDate() + n);
  return d;
};

const toISODate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function getWeekDates() {
  const monday = startOfWeek(new Date());
  const targetMonday = addDays(monday, weekOffset * 7);
  return [...Array(7)].map((_, i) => toISODate(addDays(targetMonday, i)));
}

async function loadAdminCalendar() {
  const { data, error } = await supabase
    .from("availability_slots")
    .select("id,slot_date,slot_time,is_active")
    .gte("slot_date", toISODate(new Date()))
    .order("slot_date", { ascending: true })
    .order("slot_time", { ascending: true });

  if (error) {
    adminMsg.textContent = error.message;
    return;
  }

  allSlots = data || [];
  slotMap = new Map(allSlots.map(s => [Number(s.id), s]));
}

function renderAdminCalendarHTML() {
  const weekDates = getWeekDates();
  const weekSet = new Set(weekDates);
  const weeklySlots = allSlots.filter(s => weekSet.has(s.slot_date));
  const times = [...new Set(allSlots.map(s => s.slot_time))].sort();
  const slotByDateTime = new Map();
  weeklySlots.forEach(s => slotByDateTime.set(`${s.slot_date}|${s.slot_time}`, s));

  let html = `
    <section class="card" style="margin-bottom:16px;">
      <h2 style="margin-top:0;">Weekly Slot Controls</h2>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <button class="btn-mini" id="prevWeekBtn" ${weekOffset <= 0 ? "disabled" : ""}>← Previous Week</button>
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
                <th style="padding:6px;background:#f7f9ff;border-bottom:1px solid #eef2f8;text-align:left;width:120px;">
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
      const s = slotByDateTime.get(`${d}|${t}`);
      if (!s) {
        html += `<td style="padding:6px;border-bottom:1px solid #eef2f8;background:#fafcff;">—</td>`;
        return;
      }

      const disabled = !s.is_active;
      html += `
        <td style="padding:6px;border-bottom:1px solid #eef2f8;vertical-align:top;">
          <div style="display:grid;gap:6px;font-size:11px;">
            <div>${disabled ? "Disabled" : "Enabled"}</div>
            <button class="btn-mini" style="padding:4px 6px;font-size:10px;${disabled ? "background:#fff;color:#3157d5;border-color:#3157d5;" : ""}"
              data-toggle-slot="${s.id}" data-next="${disabled ? "enable" : "disable"}">
              ${disabled ? "Enable" : "Disable"}
            </button>
          </div>
        </td>`;
    });
    html += `</tr>`;
  });

  html += `</tbody></table></div></section>`;
  return html;
}

async function loadBookings() {
  const { data, error } = await supabase
    .from("bookings_with_slots")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return `<section class="card"><h2>Booking Requests</h2><p class="muted">${error.message}</p></section>`;
  }

  if (!data?.length) {
    return `<section class="card"><h2>Booking Requests</h2><p class="muted">No requests found.</p></section>`;
  }

  return `
    <section class="card">
      <h2 style="margin-top:0;">Booking Requests</h2>
      <div style="overflow:auto;">
        <table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #e3e8f1;border-radius:12px;">
          <thead>
            <tr>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">ID</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Student</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Subject</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Date</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Time</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Status</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Note</th>
              <th style="padding:10px;border-bottom:1px solid #eef2f8;text-align:left;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(r => `
              <tr>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.id}</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.name}<br><span class="muted">${r.email}</span></td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.subject} (${r.level})</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.slot_date || r.lesson_date || ""}</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.slot_time || r.lesson_time || ""}</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.status || "pending"}</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">${r.admin_note || ""}</td>
                <td style="padding:10px;border-bottom:1px solid #eef2f8;">
                  <div class="actions" style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button class="btn-mini" data-action="approve" data-id="${r.id}" ${r.status==="approved" ? "disabled":""}>Approve</button>
                    <button class="btn-mini btn-danger" data-action="reject" data-id="${r.id}" ${r.status==="rejected" ? "disabled":""}>Reject</button>
                    <button class="btn-mini" data-action="release" data-id="${r.id}" ${r.status==="cancelled" ? "disabled":""}>Release Slot</button>
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

async function renderAdminPage() {
  const calendarHtml = renderAdminCalendarHTML();
  const bookingsHtml = await loadBookings();
  requestsBody.innerHTML = `${calendarHtml}${bookingsHtml}`;

  document.getElementById("prevWeekBtn")?.addEventListener("click", async () => {
    if (weekOffset > 0) weekOffset--;
    await renderAdminPage();
  });

  document.getElementById("nextWeekBtn")?.addEventListener("click", async () => {
    weekOffset++;
    await renderAdminPage();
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
      await loadAdminCalendar();
      await renderAdminPage();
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

      if (action === "approve") {
        status = "approved";
        note = "Approved by admin";
      } else if (action === "reject") {
        status = "rejected";
        note = "Rejected by admin";
      } else if (action === "release") {
        status = "cancelled";
        note = "Slot released by admin";
      }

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
      await renderAdminPage();
    });
  });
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

  await loadAdminCalendar();
  await renderAdminPage();
})();
