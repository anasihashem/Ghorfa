// Admin, Moderation & Reporting
const router = require("express").Router();
const auth = require("../services/AuthService");
const listingService = require("../services/ListingService");
const reportService = require("../services/ReportService");
const only = require("./guard");
const ok = (res) => res.json({ ok: true });
const admin = only("admin");

router.post("/contact", (req, res) => { reportService.saveContact(req.body); ok(res); });
router.post("/listings/:id/report", only("student"), (req, res) => {
  req.user.reportListing(Number(req.params.id), req.body.reason);
  ok(res);
});
router.get("/admin", admin, (req, res) => res.json({
  pending: listingService.getByStatus("pending"),
  approved: listingService.getByStatus("approved"),
  users: req.user.manageUsers(),
  reports: reportService.getOpenReports(),
  contacts: reportService.getContacts(),
}));
router.post("/admin/listings/:id", admin, (req, res) => {
  req.user.reviewListing(Number(req.params.id), req.body.status, req.body.reason);
  ok(res);
});
router.post("/admin/users/:id", admin, (req, res) => {
  if (req.body.active) auth.setActive(Number(req.params.id), true);
  else req.user.suspendUser(Number(req.params.id));
  ok(res);
});
router.post("/admin/users/:id/password", admin, (req, res) => { auth.resetPassword(Number(req.params.id), req.body.password); ok(res); });
router.post("/admin/reports/:id", admin, (req, res) => { req.user.handleReport(Number(req.params.id), req.body.outcome); ok(res); });
module.exports = router;
