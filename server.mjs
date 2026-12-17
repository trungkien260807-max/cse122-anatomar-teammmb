import jsonServer from "json-server";
import fs from "node:fs";
import { protect, matches, publicUser } from "./js/password.mjs";

const file = process.env.ANATOMAR_DB || "db.json";
const db = JSON.parse(fs.readFileSync(file, "utf8"));
if (db.users.some(u => "password" in u)) {
  db.users = await Promise.all(db.users.map(protect));
  fs.writeFileSync(file + ".migrating", JSON.stringify(db, null, 2) + "\n", { flag: "wx" });
  fs.renameSync(file + ".migrating", file);
}
if (process.argv.includes("--migrate")) process.exit(0);

const app = jsonServer.create();
const router = jsonServer.router(file);
app.use(jsonServer.defaults({ logger: false }));
app.use(jsonServer.bodyParser);
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (process.argv.includes("--delay")) setTimeout(next, 600);
  else next();
});
app.get("/health", (_, res) => res.json({ anatomar: true }));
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
