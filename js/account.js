import { supabase } from "./supabaseClient.js";

const ADMIN_EMAIL = "shashankshahapur5@gmail.com";
const SUBJECT_OPTIONS = [
  "Mathematics (A-Level)",
  "Further Mathematics (A-Level)",
  "Physics (A-Level)",
  "Chemistry (A-Level)",
  "Physics (GCSE)",
  "Chemistry (GCSE)"
];

const HIDE_DISABLED_SLOTS = true; // true = hide disabled slots, false = show greyed


const statusText = document.getElementById("statusText");
const protectedApp = document.getElementById("protectedApp");
const identity = document.getElementById("identity");
const bookingList = document.getElementById("bookingList");
const slotsBody = document.getElementById("slotsBody");
const bookingMessage = document.getElementById("bookingMessage");

let currentUser = null;
let slotMap = new Map();
let allSlots = [];
let weekOffset = 0; // 0=current week, 1=next week, etc.

const goLogin = () => window.location.replace("login.html");

const fmtDate = (d) => {
  try { return new Date(d + "T00:00:00").toLocaleDateString(); }
  catch { return d; }
};

const weekdayShort = (d) => {
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString(undefined, { weekday: "short" });
};

const startOfWeek = (dateObj) => {
  const d = new Date(dateObj);
  const day = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - day);
  d.setHours(0,0,0,0);
  return d;
};

const addDays = (dateObj, n) => {
  const d = new Date(dateObj);
  d.setDate(d.getDate() + n);
  return d;
};

const toISODate = (d) => {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
};

const statusBadge = (s) => {
  const v = (s || "pending").toLowerCase();
  const color = v === "approved" ? "#16784c" : v === "rejected" ? "#a12828" : v === "cancelled" ? "#666" : "#8a6200";
  const bg = v === "approved" ? "#e7f8ee" : v === "rejected" ? "#ffe9e9" : v === "cancelled" ? "#f0f0f0" : "#fff5dd";
  return `<span style="display:inline-block;padding:4px 8px;border-radius:999px;background:${bg};color:${color};font-size:11px;font-weight:700">${v}</span>`;
};

const subjectDropdownHtml = (slotId) => {
  const options = SUBJECT_OPTIONS.map(s => `<option value="${s}">${s}</option>`).join("");
  return `<select data-subject-for="${slotId}" class="subject-select" style="width:100%;padding:4px 6px;border:1px solid #d9e2f0;border-radius:6px;font-size:11px;">${options}</select>`;
};

const renderMyRequests = (rows) => {
  if (!rows?.length) {
    bookingList.innerHTML = `<article class="card"><h3>No approved bookings yet</h3><p class="muted">Your approved bookings will appear here after admin approval.</p></article>`;
    return;
  }

  bookingList.innerHTML = rows.map(r => `
    <article class="card">
      <h3>${r.subject} (${r.level})</h3>
      <p><strong>${fmtDate(r.slot_date || r.lesson_date)}</strong> at <strong>${r.slot_time || r.lesson_time}</strong></p>
      <p class="muted">${r.name} · ${r.email}</p>
      <p>Status: ${statusBadge(r.status)}</p>
      <p class="muted">${r.admin_note || ""}</p>
    </article>
  `).join("");
};

const loadMyRequests = async () => {
  const { data, error } = await supabase
    .from("student_approved_bookings")
    .select("*")
    .eq("user_id", currentUser.id)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (error) {
    bookingList.innerHTML = `<article class="card"><p class="muted">${error.message}</p></article>`;
    return;
  }

  renderMyRequests(data);
};

function getWeekDates() {
  const now = new Date();
  const monday = startOfWeek(now);
  const targetMonday = addDays(monday, weekOffset * 7);
  return [...Array(7)].map((_, i) => toISODate(addDays(targetMonday, i)));
}

function bindSlotButtons() {
  document.querySelectorAll("button[data-slot]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const slotId = Number(btn.dataset.slot);
      const slot = slotMap.get(slotId);
      if (!slot) return;

      const subjectEl = document.querySelector(`select[data-subject-for="${slotId}"]`);
      const selectedSubject = subjectEl ? subjectEl.value : "Mathematics";

      btn.disabled = true;
      bookingMessage.textContent = "Sending request...";

      const payload = {
        user_id: currentUser.id,
        slot_id: slotId,
        lesson_date: slot.slot_date,
        lesson_time: slot.slot_time,
        name: currentUser.user_metadata?.full_name || "Student",
        email: currentUser.email || "",
        level: "A-Level",
        subject: selectedSubject,
        notes: "",
        status: "pending"
      };

      const { error } = await supabase.from("bookings").insert(payload);

      if (error) {
        bookingMessage.textContent = error.message;
        btn.disabled = false;
        return;
      }

      bookingMessage.textContent = "Request sent for admin approval.";
      await loadSlots();
      await loadMyRequests();
    });
  });
}

function renderCalendarGrid(slots) {
  const weekDates = getWeekDates();
  const weekSet = new Set(weekDates);

  const weeklySlots = slots.filter(s => weekSet.has(s.slot_date));

  if (!weeklySlots.length) {
    slotsBody.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
          <div>
            <button class="btn-mini" id="prevWeekBtn" ${weekOffset<=0 ? "disabled" : ""}>← Previous Week</button>
            <button class="btn-mini" id="nextWeekBtn" style="margin-left:8px;">Next Week →</button>
          </div>
          <strong>Week view</strong>
        </div>
        <p class="muted" style="margin-top:10px;">No slots this week.</p>
      </div>
    `;

    document.getElementById("prevWeekBtn")?.addEventListener("click", () => {
      if (weekOffset > 0) weekOffset--;
      renderCalendarGrid(allSlots);
    });
    document.getElementById("nextWeekBtn")?.addEventListener("click", () => {
      weekOffset++;
      renderCalendarGrid(allSlots);
    });
    return;
  }

  const times = [...new Set(weeklySlots.map(s => s.slot_time))].sort();
  const slotByDateTime = new Map();
  weeklySlots.forEach(s => slotByDateTime.set(`${s.slot_date}|${s.slot_time}`, s));

  let html = `
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
      <div>
        <button class="btn-mini" id="prevWeekBtn" ${weekOffset<=0 ? "disabled" : ""}>← Previous Week</button>
        <button class="btn-mini" id="nextWeekBtn" style="margin-left:8px;">Next Week →</button>
      </div>
      <strong>${fmtDate(weekDates[0])} - ${fmtDate(weekDates[6])}</strong>
    </div>
    <div style="overflow:auto;">
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;background:#fff;border:1px solid #e3e8f1;border-radius:12px;overflow:hidden;">
        <thead>
          <tr>
            <th style="padding:4px;border-bottom:1px solid #eef2f8;background:#f7f9ff;text-align:left;width:58px;min-width:58px;max-width:58px;">Time</th>
            ${weekDates.map(d => `
              <th style="padding:4px;border-bottom:1px solid #eef2f8;background:#f7f9ff;text-align:left;width:120px;min-width:120px;max-width:120px;">
                <div style="font-size:11px;color:#5f6f88;">${weekdayShort(d)}</div>
                <div>${fmtDate(d)}</div>
              </th>
            `).join("")}
          </tr>
        </thead>
        <tbody>
  `;

  times.forEach(t => {
    html += `<tr><td style="padding:4px;border-bottom:1px solid #eef2f8;font-weight:700;vertical-align:top;">${t}</td>`;

    weekDates.forEach(d => {
      const s = slotByDateTime.get(`${d}|${t}`);
      if (!s) {
        html += `<td style="padding:4px;border-bottom:1px solid #eef2f8;background:#fafcff;"><span class="muted">—</span></td>`;
        return;
      }

      const isBooked = !!s.is_booked;
      const isDisabled = s.is_active === false;
      html += `
        <td style="padding:4px;border-bottom:1px solid #eef2f8;vertical-align:top;">
          <div style="display:grid;gap:4px;font-size:11px;line-height:1.2;">
            <div>${isBooked ? "-" : subjectDropdownHtml(s.id)}</div>
            <div>${isBooked ? "Booked/Requested" : "Available"}</div>
            <div>
              <button class="btn-mini" style="padding:3px 5px;font-size:10px;" data-slot="${s.id}" ${(isBooked || isDisabled) ? "disabled" : ""}>
                ${isDisabled ? "Disabled" : (isBooked ? "Unavailable" : "Request")}
              </button>
            </div>
          </div>
        </td>
      `;
    });

    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  slotsBody.innerHTML = html;

  document.getElementById("prevWeekBtn")?.addEventListener("click", () => {
    if (weekOffset > 0) weekOffset--;
    renderCalendarGrid(allSlots);
  });
  document.getElementById("nextWeekBtn")?.addEventListener("click", () => {
    weekOffset++;
    renderCalendarGrid(allSlots);
  });

  bindSlotButtons();
}

const loadSlots = async () => {
  const { data, error } = await supabase
    .from("slots_with_status")
    .select("*")
    .order("slot_date", { ascending: true })
    .order("slot_time", { ascending: true });

  if (error) {
    slotsBody.innerHTML = `<div class="card"><p class="muted">${error.message}</p></div>`;
    return;
  }

  allSlots = (data || []).filter(s => HIDE_DISABLED_SLOTS ? s.is_active !== false : true);
  slotMap = new Map(allSlots.map(s => [Number(s.id), s]));
  renderCalendarGrid(allSlots);
};

const init = async () => {
  const { data: sData, error: sErr } = await supabase.auth.getSession();
  if (sErr || !sData?.session) return goLogin();

  const { data: uData, error: uErr } = await supabase.auth.getUser();
  if (uErr || !uData?.user) return goLogin();

  currentUser = uData.user;

  if ((currentUser.email || "").toLowerCase() === ADMIN_EMAIL) {
    window.location.replace("admin.html");
    return;
  }

  identity.textContent = `Signed in as ${currentUser.email}`;
  statusText.textContent = "Session active.";
  protectedApp.style.display = "block";

  await loadSlots();
  await loadMyRequests();
};

init();











