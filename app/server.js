// TIER 2: the application server. Start with: npm start
const express = require("express");
const path = require("node:path");
require("../database/seed")();

const ROOT = path.join(__dirname, "..");
const app = express();
app.use(express.json({ limit: "12mb" }));

// Tier 1 (presentation): only the website folders and the image storage are public.
for (const folder of ["css", "js", "imgs", "pages", "storage"]) app.use("/" + folder, express.static(path.join(ROOT, folder)));
app.get(["/", "/index.html"], (req, res) => res.sendFile(path.join(ROOT, "index.html")));

// Find out who is logged in.
const auth = require("./services/AuthService");
app.use("/api", (req, res, next) => {
  req.token = (req.headers.cookie || "").match(/token=([a-f0-9]+)/)?.[1];
  req.user = auth.userFromToken(req.token);
  next();
});

// One router per module in the architecture diagram.
for (const name of ["auth", "listing", "favorite", "messaging", "admin"]) app.use("/api", require(`./routes/${name}Routes`));

// All errors end here.
app.use((error, req, res, next) => {
  if (!error.status) console.error(error);
  res.status(error.status || 500).json({ error: error.status ? error.message : "Something went wrong" });
});
app.listen(3000, () => console.log("Ghorfa is running on http://localhost:3000"));
