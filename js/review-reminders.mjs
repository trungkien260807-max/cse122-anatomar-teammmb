const threeDays = 3 * 24 * 60 * 60 * 1000;

export function dueForReview(user, db, now) {
  if (user.status !== "active" || user.role !== "student" || !user.emailVerified ||
      !user.email || user.notificationPrefs?.emailReminders !== true) return false;
  let last = Date.parse(user.reminderStart);
  if (!Number.isFinite(last)) return false;
  for (const rows of [db.memorizedMarkers, db.quizAttempts]) {
    for (const row of rows ?? []) {
      if (row.userId !== user.id) continue;
      last = Math.max(last, Date.parse(row.updatedAt || row.createdAt) || 0);
    }
  }
  return now - last >= threeDays && !(Date.parse(user.reminderSentAt) >= last);
}

// Run only on the local Node server. The OTP template is never used here.
export function startReviewReminders(store, env, demo) {
  const { REMINDER_SERVICE_ID, REMINDER_TEMPLATE_ID, REMINDER_PUBLIC_KEY,
    REMINDER_PRIVATE_KEY } = env;
  if (demo || !REMINDER_SERVICE_ID || !REMINDER_TEMPLATE_ID || !REMINDER_PUBLIC_KEY) return false;

  async function check() {
    try {
      for (const user of store.get("users").value()) {
        if (!dueForReview(user, store.getState(), Date.now())) continue;
        const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
          method: "POST", headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            service_id: REMINDER_SERVICE_ID, template_id: REMINDER_TEMPLATE_ID,
            user_id: REMINDER_PUBLIC_KEY, accessToken: REMINDER_PRIVATE_KEY,
            template_params: { to_email: user.email, to_name: user.fullName || "Sinh viên" },
          }),
        }).catch(() => null);
        if (response?.ok) {
          store.get("users").find({ id: user.id }).assign({ reminderSentAt: new Date().toISOString() }).write();
        } else {
          console.warn("Không gửi được nhắc ôn qua EmailJS", response?.status ?? "offline");
        }
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
    } catch (error) {
      console.warn("Không thể gửi email nhắc ôn:", error.message);
    } finally {
      setTimeout(check, 60 * 60 * 1000).unref();
    }
  }
  void check();
  return true;
}
