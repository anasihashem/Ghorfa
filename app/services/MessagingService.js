const messages = require("../dataAccess/messageRepository");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { check, clean } = require("./errors");

class MessagingService {
  startConversation(studentId, ownerId, listingId) {
    if (!messages.findByStudentAndListing(studentId, listingId))
      new Conversation({ studentId, ownerId, listingId }).createConversation();
    return messages.findByStudentAndListing(studentId, listingId);
  }
  // Only the two members of a conversation may use it.
  findForMember(conversationId, userId) {
    const conversation = messages.findConversation(conversationId);
    check(conversation?.includes(userId), 403, "This is not your conversation");
    return conversation;
  }
  sendMessage(conversationId, content, senderId) {
    this.findForMember(conversationId, senderId);
    check(clean(content), 400, "Write a message first");
    new Message({ conversationId, senderId, content: clean(content) }).send();
  }
  replyTo(messageId, content, ownerId) {
    const original = messages.findMessage(messageId);
    check(original, 404, "Message not found");
    this.sendMessage(original.conversationId, content, ownerId);
  }
  getConversationMessages(conversationId, readerId) {
    const conversation = this.findForMember(conversationId, readerId);
    new Message({ conversationId }).markAsRead(readerId);
    return conversation.getMessages();
  }
  getConversations(userId) {
    return messages.findForUser(userId).map((c) => ({ id: c.conversationId, listing_id: c.listingId, title: c.title,
      other: c.studentId === userId ? c.ownerName : c.studentName }));
  }
}
module.exports = new MessagingService();
