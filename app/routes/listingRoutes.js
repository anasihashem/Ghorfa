// Property Listing Management + Search & Filtering
const router = require("express").Router();
const listingService = require("../services/ListingService");
const mapService = require("../services/MapService");
const only = require("./guard");
const ok = (res) => res.json({ ok: true });

router.get("/listings", (req, res) => res.json(listingService.searchListings(req.query)));
router.get("/listings/:id", (req, res) => res.json({
  ...listingService.getListingDetails(Number(req.params.id), req.user),
  map_query: mapService.displayListingLocation(Number(req.params.id)),
}));
router.get("/my-listings", only("owner"), (req, res) => res.json(listingService.getOwnerListings(req.user.userId)));
router.post("/listings", only("owner"), (req, res) => { req.user.createListing(req.body); ok(res); });
router.put("/listings/:id", only("owner"), (req, res) => { req.user.editListing(Number(req.params.id), req.body); ok(res); });
router.delete("/listings/:id", only("owner"), (req, res) => { req.user.deleteListing(Number(req.params.id)); ok(res); });
router.post("/listings/:id/rented", only("owner"), (req, res) => { req.user.markAsRented(Number(req.params.id)); ok(res); });
module.exports = router;
