const { check } = require("../services/errors");
// only("owner") lets only owners pass; only() lets any logged-in user pass.
module.exports = (...roles) => (req, res, next) => {
  check(req.user, 401, "Please log in first");
  check(!roles.length || roles.includes(req.user.role), 403, "You are not allowed to do this");
  next();
};
