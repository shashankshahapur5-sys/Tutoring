import { supabase } from "./supabaseClient.js";
const ADMIN_EMAIL = "shashankshahapur5@gmail.com";

const adminStatus = document.getElementById("adminStatus");
const adminIdentity = document.getElementById("adminIdentity");
const adminApp = document.getElementById("adminApp");
const requestsBody = document.getElementById("requestsBody");
const adminMsg = document.getElementById("adminMsg");

const goLogin = () => window.location.replace("login.html");
const goHome = () => window.location.replace("index.html");

const badge = (s) => {
  const v = (s || "pending").toLowerCase();
  return `<span>${v}</span>`;
};

async function loadRequests() {
  const { data, error } = await supabase
    .from("bookings_with_slots")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    requestsBody.innerHTML = `<tr><td colspan="8">${error.message}</td></tr>`;
    return;
  }

  if (!data?.length) {
    requestsBody.innerHTML = `<tr><td colspan="8">No requests found.</td></tr>`;
    return;
  }

  requestsBody.innerHTML = data.map(r => `
    <tr>
      <td>${r.id}</td>
      <td>${r.name}<br><span class="muted">${r.email}</span></td>
      <td>${r.subject} (${r.level})</td>
      <td>${r.slot_date || r.lesson_date || ""}</td>
      <td>${r.slot_time || r.lesson_time || ""}</td>
      <td>${badge(r.status)}</td>
      <td>${r.admin_note || ""}</td>
      <td>
        <div class="actions">
          <button class="btn-mini" data-action="approve" data-id="${r.id}" ${r.status==="approved" ? "disabled": ""}>Approve</button>
          <button class="btn-mini btn-danger" data-action="reject" data-id="${r.id}" ${r.status==="rejected" ? "disabled": ""}>Reject</button>
          <button class="btn-mini" data-action="release" data-id="${r.id}" ${r.status==="cancelled" ? "disabled": ""}>Release Slot</button>
        </div>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll("button[data-action]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;
      if (!id || !action) return;

      btn.disabled = true;
      adminMsg.textContent = "Updating request...";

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
      await loadRequests();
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

  await loadRequests();
})();
