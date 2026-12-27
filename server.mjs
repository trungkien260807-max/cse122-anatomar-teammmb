import jsonServer from "json-server";
import { startReviewReminders } from "./js/review-reminders.mjs";
import fs from "node:fs";
import { protect, matches, publicUser } from "./js/password.mjs";

const file = process.env.ANATOMAR_DB || "db.json";
const db = JSON.parse(fs.readFileSync(file, "utf8"));
const demo = process.argv.includes("--demo");
if (demo) {
  // Copy only the teaching material into the in-memory demo.
  for (const key of Object.keys(db)) {
    if (!["organs", "organModels", "bodySystems", "quizQuestions", "flashcards"].includes(key)) db[key] = [];
  }
  db.users = await Promise.all(["student", "teacher", "admin"].map((role, index) => protect({
    id: ["u-01", "u-04", "u-06"][index],
    fullName: ["Sinh viên Demo", "Giảng viên Demo", "Quản trị Demo"][index],
    email: role + "@example.test", role, status: "active",
    password: "AnatomAR123!", createdAt: new Date().toISOString()
  })));
} else if (db.users.some(u => "password" in u)) {
  db.users = await Promise.all(db.users.map(protect));
  fs.writeFileSync(file + ".migrating", JSON.stringify(db, null, 2) + "\n", { flag: "wx" });
  fs.renameSync(file + ".migrating", file);
}
if (process.argv.includes("--migrate")) process.exit(0);

const app = jsonServer.create();
const router = jsonServer.router(demo ? db : file);
app.use(jsonServer.defaults({ logger: false }));
app.use(jsonServer.bodyParser);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (process.argv.includes("--delay")) setTimeout(next, 600);
  else next();
});
const reminders = startReviewReminders(router.db, process.env, demo);
app.get("/health", (_, res) => res.json({ anatomar: true, reminders, accountSync: !demo }));
// Import only missing local accounts. Never change an existing role, password or status.
app.post("/sync-accounts", (req, res, next) => {
  if (demo || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(req.get("origin") || "") ||
      !req.is("application/json")) return res.sendStatus(403);
  try {
    const users = router.db.get("users");
    const u = req.body;
    const email = typeof u.email === "string" ? u.email.trim().toLowerCase() : "";
    const role = u.role === "lecturer" ? "teacher" : u.role;
    if (!["student", "teacher"].includes(role) || !["active", "disabled"].includes(u.status) ||
        typeof u.id !== "string" || !/^(?!demo-)[\w-]{1,100}$/.test(u.id) ||
        !/^[^\s@]+@[^\s@]+$/.test(email) || typeof u.fullName !== "string" ||
        !u.fullName.trim() || (u.passwordHash != null &&
        (typeof u.passwordHash !== "string" || !/^pbkdf2-sha256\$600000\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(u.passwordHash)))) {
      return res.sendStatus(400);
    }
    if (users.value().some(row => row.id === u.id || row.email?.trim().toLowerCase() === email))
      return res.json({ imported: false });
    const record = { id: u.id, email, role, status: u.status, fullName: u.fullName.trim() };
    for (const key of ["className","department","authProvider","createdAt","updatedAt","passwordHash"]) {
      if (typeof u[key] === "string") record[key] = u[key];
    }
    if (!record.passwordHash && !["google","facebook"].includes(record.authProvider))
      return res.sendStatus(400);
    users.push(record).write();
    res.json({ imported: true });
  } catch (error) { next(error); }
});
app.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = router.db.get("users").value().find(u => u.email?.toLowerCase() === email);
    if (user?.status !== "active" || !await matches(user, password)) return res.json(null);
    res.json(publicUser(user));
  } catch (error) { next(error); }
});
app.use("/users", async (req, res, next) => {
  try {
    if (["POST", "PATCH", "PUT"].includes(req.method)) {
      delete req.body.passwordHash;
      delete req.body.hasPassword;
      req.body = await protect(req.body);
    }
    next();
  } catch (error) { next(error); }
});
// Also redact nested users and the combined /db response.
app.set("json replacer", (_, value) =>
  value && typeof value === "object" && ("passwordHash" in value || "password" in value)
    ? publicUser(value) : value);
app.use(router);
const server = app.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
  console.log("AnatomAR API ready", server.address().port);
});
