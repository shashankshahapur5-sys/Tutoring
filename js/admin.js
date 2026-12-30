import { supabase } from "./supabaseClient.js";
const ADMIN_EMAIL = "shashankshahapur5@gmail.com";

const adminStatus = document.getElementById("adminStatus");
const adminIdentity = document.getElementById("adminIdentity");
const adminApp = document.getElementById("adminApp");
const requestsBody = document.getElementById("requestsBody");
const adminMsg = document.getElementById("adminMsg");

const goLogin = () => window.location.replace("login.html");
const goHome = () => window.location.replace("index.html");

const badge = (s)=><span></span>;

async function loadRequests(){
  const { data, error } = await supabase.from("bookings_with_slots").select("*").order("created_at",{ascending:false});
  if (error){ requestsBody.innerHTML = <tr><td colspan="7"></td></tr>; return; }
  if (!data?.length){ requestsBody.innerHTML = <tr><td colspan="7">No requests found.</td></tr>; return; }

  requestsBody.innerHTML = data.map(r=>
    <tr>
      <td></td>
      <td><br><span class="muted"></span></td>
      <td> ()</td>
      <td></td>
      <td></td>
      <td></td>
      <td>
        <div class="actions">
          <button class="btn-mini" data-action="approve" data-id="" >Approve</button>
          <button class="btn-mini btn-danger" data-action="reject" data-id="" >Reject</button>
        </div>
      </td>
    </tr>
  ).join("");

  document.querySelectorAll("button[data-action]").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;
      const nextStatus = action === "approve" ? "approved" : "rejected";
      const note = action === "approve" ? "Approved by admin" : "Rejected by admin";
      btn.disabled = true;
      adminMsg.textContent = "Updating request...";

      const { error } = await supabase.from("bookings").update({
        status: nextStatus,
        reviewed_at: new Date().toISOString(),
        admin_note: note
      }).eq("id", id);

      if (error){ adminMsg.textContent = error.message; btn.disabled = false; return; }
      adminMsg.textContent = Request # marked as .;
      await loadRequests();
    });
  });
}

(async function init(){
  const { data: sData } = await supabase.auth.getSession();
  if (!sData?.session) return goLogin();

  const { data: uData } = await supabase.auth.getUser();
  const user = uData?.user;
  if (!user) return goLogin();

  if ((user.email || "").toLowerCase() !== ADMIN_EMAIL) {
    alert("Access denied: admin only.");
    return goHome();
  }

  adminStatus.textContent = "Admin access granted.";
  adminIdentity.textContent = Signed in as admin: ;
  adminApp.style.display = "block";

  await loadRequests();
})();
