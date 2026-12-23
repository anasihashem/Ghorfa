// Messaging
const router = require("express").Router();
const messaging = require("../services/MessagingService");
const listingService = require("../services/ListingService");
const only = require("./guard");

router.post("/conversations", only("student"), (req, res) => {
  const listing = listingService.getListingDetails(Number(req.body.listing_id), req.user);
  const conversation = req.user.messageOwner(listing.owner_id, undefined, listing.id);
  res.json({ id: conversation.conversationId });
});
router.get("/conversations", only("student", "owner"), (req, res) => res.json(messaging.getConversations(req.user.userId)));
router.get("/conversations/:id/messages", only(), (req, res) =>
  res.json(messaging.getConversationMessages(Number(req.params.id), req.user.userId)));
router.post("/conversations/:id/messages", only("student", "owner"), (req, res) => {
  const id = Number(req.params.id);
  const conversation = messaging.findForMember(id, req.user.userId);
  const first = conversation.getMessages()[0];
  if (req.user.role === "student") req.user.messageOwner(conversation.ownerId, req.body.body ?? "", conversation.listingId);
  else if (first) req.user.replyToMessage(first.messageId, req.body.body);
  else messaging.sendMessage(id, req.body.body, req.user.userId);
  res.json({ ok: true });
});
module.exports = router;
