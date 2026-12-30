import { supabase } from "./supabaseClient.js";
const ADMIN_EMAIL = "shashankshahapur5@gmail.com";

const form = document.getElementById("authForm");
const msg = document.getElementById("authMessage");
const getCreds = () => {
  const fd = new FormData(form);
  return { email: String(fd.get("email")||"").trim(), password: String(fd.get("password")||"").trim() };
};

async function ensureProfile(user){
  const { data, error } = await supabase.from("profiles").select("id,email,role").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (data) return data;
  const role = (user.email || "").toLowerCase() === ADMIN_EMAIL ? "admin" : "student";
  const ins = await supabase.from("profiles").insert({ id:user.id, email:user.email || "", role });
  if (ins.error) throw ins.error;
  return { id:user.id, email:user.email || "", role };
}

async function routeAfterLogin(){
  const { data: u } = await supabase.auth.getUser();
  const user = u.user;
  if (!user) return;
  if ((user.email || "").toLowerCase() === ADMIN_EMAIL) return window.location.replace("admin.html");
  const profile = await ensureProfile(user);
  if ((profile.role || "").toLowerCase() === "admin") window.location.replace("admin.html");
  else window.location.replace("account.html");
}

document.getElementById("signupBtn")?.addEventListener("click", async ()=>{
  const {email,password}=getCreds();
  const { error } = await supabase.auth.signUp({ email, password });
  msg.textContent = error ? error.message : "Sign-up successful. Now sign in.";
});

document.getElementById("signinBtn")?.addEventListener("click", async ()=>{
  const {email,password}=getCreds();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return msg.textContent = error.message;
  msg.textContent = "Signed in. Redirecting...";
  try { await routeAfterLogin(); } catch(e){ msg.textContent = e?.message || "Routing failed."; }
});

document.getElementById("signoutBtn")?.addEventListener("click", async ()=>{
  await supabase.auth.signOut();
  msg.textContent = "Signed out.";
});
