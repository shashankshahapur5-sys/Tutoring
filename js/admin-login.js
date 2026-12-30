import { supabase } from "./supabaseClient.js";

const form = document.getElementById("adminAuthForm");
const msg = document.getElementById("adminAuthMsg");
const signinBtn = document.getElementById("adminSigninBtn");
const signoutBtn = document.getElementById("adminSignoutBtn");

const getCreds = () => {
  const fd = new FormData(form);
  return {
    email: String(fd.get("email") || "").trim(),
    password: String(fd.get("password") || "").trim()
  };
};

const isAdmin = async (userId) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return (data?.role || "").toLowerCase() === "admin";
};

signinBtn?.addEventListener("click", async () => {
  try {
    const { email, password } = getCreds();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { msg.textContent = error.message; return; }

    const { data: uData, error: uErr } = await supabase.auth.getUser();
    if (uErr || !uData?.user) { msg.textContent = "Unable to read logged-in user."; return; }

    const ok = await isAdmin(uData.user.id);
    if (!ok) {
      await supabase.auth.signOut();
      msg.textContent = "Access denied: this account is not admin.";
      return;
    }

    msg.textContent = "Admin login successful. Redirecting…";
    window.location.href = "admin.html";
  } catch (e) {
    msg.textContent = e?.message || "Admin login failed.";
  }
});

signoutBtn?.addEventListener("click", async () => {
  await supabase.auth.signOut();
  msg.textContent = "Signed out.";
});
