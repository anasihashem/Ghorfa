// Favorites
const router = require("express").Router();
const favoriteService = require("../services/FavoriteService");
const only = require("./guard");

router.get("/favorites", only("student"), (req, res) => res.json(favoriteService.getFavorites(req.user.userId)));
router.post("/favorites/:id", only("student"), (req, res) => { req.user.addFavorite(Number(req.params.id)); res.json({ ok: true }); });
router.delete("/favorites/:id", only("student"), (req, res) => { req.user.removeFavorite(Number(req.params.id)); res.json({ ok: true }); });
module.exports = router;
