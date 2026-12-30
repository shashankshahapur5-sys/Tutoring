import { supabase } from "./supabaseClient.js";
const form = document.getElementById("bookingForm");
const msg = document.getElementById("bookingMessage");
const goLogin = () => window.location.replace("login.html");

(async () => {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) return goLogin();
})();

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return goLogin();

  const fd = new FormData(form);
  const payload = {
    user_id: user.id,
    name: String(fd.get("name") || "").trim(),
    email: String(fd.get("email") || "").trim(),
    level: String(fd.get("level") || "").trim(),
    subject: String(fd.get("subject") || "").trim(),
    lesson_date: String(fd.get("date") || ""),
    lesson_time: String(fd.get("time") || ""),
    notes: String(fd.get("notes") || "").trim()
  };

  const { error } = await supabase.from("bookings").insert(payload);
  msg.textContent = error ? error.message : "Booking submitted successfully.";
  if (!error) form.reset();
});
