import { supabase } from "./supabaseClient.js";

const ADMIN_EMAIL = "shashankshahapur5@gmail.com";

const adminStatus = document.getElementById("adminStatus");
const adminIdentity = document.getElementById("adminIdentity");
const adminApp = document.getElementById("adminApp");
const requestsBody = document.getElementById("requestsBody");
const adminMsg = document.getElementById("adminMsg");

const goLogin = () => window.location.replace("login.html");
const goHome = () => window.location.replace("index.html");

const badge = (s) => `<span>${(s || "pending").toLowerCase()}</span>`;

async function loadRequests() {
  const { data, error } = await supabase
    .from("bookings_with_slots")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    requestsBody.innerHTML = `<tr><td colspan="7">${error.message}</td></tr>`;
    return;
  }

  if (!data?.length) {
    requestsBody.innerHTML = `<tr><td colspan="7">No requests found.</td></tr>`;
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
      <td>
        <button data-action="approve" data-id="${r.id}" ${r.status==="approved"?"disabled":""}>Approve</button>
        <button data-action="reject" data-id="${r.id}" ${r.status==="rejected"?"disabled":""}>Reject</button>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll("button[data-action]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;
      const status = action === "approve" ? "approved" : "rejected";

      const { error } = await supabase
        .from("bookings")
        .update({
          status,
          reviewed_at: new Date().toISOString(),
          admin_note: action === "approve" ? "Approved by admin" : "Rejected by admin"
        })
        .eq("id", id);

      if (error) {
        adminMsg.textContent = error.message;
        return;
      }

      adminMsg.textContent = `Request #${id} marked as ${status}.`;
      await loadRequests();
    });
  });
}

(async function init() {
  try {
    const { data: sData, error: sErr } = await supabase.auth.getSession();
    if (sErr || !sData?.session) {
      adminStatus.textContent = "No active session. Redirecting to login...";
      return goLogin();
    }

    const { data: uData, error: uErr } = await supabase.auth.getUser();
    if (uErr || !uData?.user) {
      adminStatus.textContent = "Could not load user. Redirecting...";
      return goLogin();
    }

    const user = uData.user;
    const email = (user.email || "").toLowerCase();

    if (email !== ADMIN_EMAIL) {
      adminStatus.textContent = "Access denied (not admin).";
      alert("Access denied: admin only.");
      return goHome();
    }

    adminStatus.textContent = "Admin access granted.";
    adminIdentity.textContent = `Signed in as admin: ${user.email}`;
    adminApp.style.display = "block";

    await loadRequests();
  } catch (e) {
    adminStatus.textContent = e?.message || "Admin init failed.";
  }
})();
