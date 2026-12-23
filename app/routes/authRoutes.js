// Authentication & User Management
const router = require("express").Router();
const auth = require("../services/AuthService");
const only = require("./guard");
const { check, clean } = require("../services/errors");

function login(res, token) {
  res.cookie("token", token, { httpOnly: true, sameSite: "lax" }).json({ ok: true });
}
router.post("/register", (req, res) => login(res, auth.registerUser(req.body)));
router.post("/login", (req, res) => login(res, auth.authenticate(req.body.email, req.body.password)));
router.post("/logout", (req, res) => { auth.logout(req.token); res.clearCookie("token").json({ ok: true }); });
router.get("/me", (req, res) => res.json(req.user));
router.put("/me", only(), (req, res) => {
  const name = clean(req.body.name);
  check(name, 400, "Name is required");
  req.user.updateProfile({ name, phone: clean(req.body.phone) });
  if (req.user.role === "owner") req.user.setPhoneVisibility(req.body.show_phone);
  res.json({ ok: true });
});
router.post("/me/deactivate", only("student", "owner"), (req, res) => {
  auth.setActive(req.user.userId, false);
  auth.logout(req.token);
  res.json({ ok: true });
});
module.exports = router;
