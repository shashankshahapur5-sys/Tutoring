import { supabase } from "./supabaseClient.js";

const ADMIN_EMAIL = "shashankshahapur5@gmail.com";
const SUBJECT_OPTIONS = ["Mathematics", "Further Mathematics", "Physics", "Chemistry"];

const statusText = document.getElementById("statusText");
const protectedApp = document.getElementById("protectedApp");
const identity = document.getElementById("identity");
const bookingList = document.getElementById("bookingList");
const slotsBody = document.getElementById("slotsBody");
const bookingMessage = document.getElementById("bookingMessage");

let currentUser = null;
let slotMap = new Map();

const goLogin = () => window.location.replace("login.html");

const fmtDate = (d) => {
  try { return new Date(d + "T00:00:00").toLocaleDateString(); }
  catch { return d; }
};

const statusBadge = (s) => {
  const v = (s || "pending").toLowerCase();
  const color = v === "approved" ? "#16784c" : v === "rejected" ? "#a12828" : v === "cancelled" ? "#666" : "#8a6200";
  const bg = v === "approved" ? "#e7f8ee" : v === "rejected" ? "#ffe9e9" : v === "cancelled" ? "#f0f0f0" : "#fff5dd";
  return `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${bg};color:${color};font-size:12px;font-weight:700">${v}</span>`;
};

const subjectDropdownHtml = (slotId) => {
  const options = SUBJECT_OPTIONS.map(s => `<option value="${s}">${s}</option>`).join("");
  return `<select data-subject-for="${slotId}" class="subject-select">${options}</select>`;
};

const renderMyRequests = (rows) => {
  if (!rows?.length) {
    bookingList.innerHTML = `<article class="card"><h3>No requests yet</h3><p class="muted">Pick an available slot below.</p></article>`;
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
    .from("bookings_with_slots")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    bookingList.innerHTML = `<article class="card"><p class="muted">${error.message}</p></article>`;
    return;
  }

  renderMyRequests(data);
};

const renderCalendarSlots = (slots) => {
  if (!slots?.length) {
    slotsBody.innerHTML = `<article class="card"><p class="muted">No upcoming slots available.</p></article>`;
    return;
  }

  // group by date
  const grouped = {};
  slots.forEach(s => {
    const key = s.slot_date;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(s);
  });

  const dates = Object.keys(grouped).sort();

  slotsBody.innerHTML = dates.map(date => {
    const items = grouped[date].sort((a,b) => String(a.slot_time).localeCompare(String(b.slot_time)));

    return `
      <article class="day-card card">
        <h3 class="day-title">${fmtDate(date)}</h3>
        <div class="day-slots">
          ${items.map(s => {
            const isBooked = !!s.is_booked;
            return `
              <div class="slot-row">
                <div class="slot-time"><strong>${s.slot_time}</strong></div>
                <div class="slot-subject">${isBooked ? "-" : subjectDropdownHtml(s.id)}</div>
                <div class="slot-status">${isBooked ? "Booked/Requested" : "Available"}</div>
                <div class="slot-action">
                  <button class="btn-mini" data-slot="${s.id}" ${isBooked ? "disabled" : ""}>
                    ${isBooked ? "Unavailable" : "Request"}
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </article>
    `;
  }).join("");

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
};

const loadSlots = async () => {
  const { data, error } = await supabase
    .from("slots_with_status")
    .select("*")
    .order("slot_date", { ascending: true })
    .order("slot_time", { ascending: true });

  if (error) {
    slotsBody.innerHTML = `<article class="card"><p class="muted">${error.message}</p></article>`;
    return;
  }

  slotMap = new Map((data || []).map(s => [Number(s.id), s]));
  renderCalendarSlots(data || []);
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
