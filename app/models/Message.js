const repo = () => require("../dataAccess/messageRepository");
class Message {
  constructor({ messageId, conversationId, senderId, content, sentAt, isRead = 0 }) {
    Object.assign(this, { messageId, conversationId, senderId, content, sentAt, isRead });
  }
  send() { repo().insertMessage(this.conversationId, this); }
  markAsRead(readerId) { repo().markRead(this.conversationId, readerId); }
  toJSON() { return { id: this.messageId, sender_id: this.senderId, body: this.content, sent_at: this.sentAt, is_read: this.isRead }; }
}
module.exports = Message;
