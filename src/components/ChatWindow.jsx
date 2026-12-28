import React, { useState, useEffect, useRef } from "react";
import { Send, Paperclip, Smile, MoreVertical, Phone, Video, Check, CheckCheck } from "lucide-react";

export default function ChatWindow({ conversation, onSendMessage, currentUser }) {
  const [message, setMessage] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages]);

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(conversation.id, message.trim());
      setMessage("");
      setShowEmoji(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!conversation) {
    return (
      <div className="chat-window-empty">
        <div className="empty-chat-icon">💬</div>
        <h3>Pilih percakapan</h3>
        <p>Pilih supplier dari daftar untuk memulai chat</p>
      </div>
    );
  }

  const otherUser = conversation.participants.find(p => p.id !== currentUser.id);

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div className="chat-header-info">
          <div className="chat-avatar">{otherUser?.avatar || "👤"}</div>
          <div className="chat-header-details">
            <h3>{otherUser?.name}</h3>
            <span className={`chat-status ${otherUser?.online ? "online" : "offline"}`}>
              {otherUser?.online ? "Online" : "Offline"}
            </span>
          </div>
        </div>
        <div className="chat-header-actions">
          <button className="chat-action-btn" title="Panggilan">
            <Phone size={18} />
          </button>
          <button className="chat-action-btn" title="Video Call">
            <Video size={18} />
          </button>
          <button className="chat-action-btn" title="Lainnya">
            <MoreVertical size={18} />
          </button>
        </div>
      </div>

      <div className="chat-messages">
        {conversation.messages.map((msg, index) => {
          const isOwn = msg.senderId === currentUser.id;
          const showDate = index === 0 || 
            new Date(msg.timestamp).toDateString() !== new Date(conversation.messages[index - 1].timestamp).toDateString();

          return (
            <React.Fragment key={msg.id}>
              {showDate && (
                <div className="chat-date-divider">
                  <span>{new Date(msg.timestamp).toLocaleDateString("id-ID", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric"
                  })}</span>
                </div>
              )}
              <div className={`chat-message ${isOwn ? "own" : "other"}`}>
                {!isOwn && (
                  <div className="message-avatar">{otherUser?.avatar || "👤"}</div>
                )}
                <div className="message-content">
                  <div className="message-bubble">
                    {msg.type === "text" && <p>{msg.content}</p>}
                    {msg.type === "image" && (
                      <div className="message-image">
                        <img src={msg.content} alt="Attachment" />
                      </div>
                    )}
                    {msg.type === "file" && (
                      <div className="message-file">
                        <Paperclip size={20} />
                        <span>{msg.fileName}</span>
                      </div>
                    )}
                  </div>
                  <div className="message-meta">
                    <span className="message-time">
                      {new Date(msg.timestamp).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                    {isOwn && (
                      <span className="message-status">
                        {msg.status === "sent" && <Check size={14} />}
                        {msg.status === "delivered" && <CheckCheck size={14} />}
                        {msg.status === "read" && <CheckCheck size={14} className="read" />}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area">
        <div className="chat-input-wrapper">
          <button 
            className="chat-input-btn" 
            onClick={() => setShowEmoji(!showEmoji)}
            title="Emoji"
          >
            <Smile size={20} />
          </button>
          <button className="chat-input-btn" title="Lampirkan file">
            <Paperclip size={20} />
          </button>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ketik pesan..."
            rows="1"
          />
          <button 
            className="chat-send-btn" 
            onClick={handleSend}
            disabled={!message.trim()}
          >
            <Send size={18} />
          </button>
        </div>
        {showEmoji && (
          <div className="emoji-picker">
            {"😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥺 😇 😈 👿 👹 👺 💀 👻 👽 👾 🤖 💩 😺 😸 😹 😻 😼 😽 🙀 😿 😾".split(" ").map(emoji => (
              <button key={emoji} onClick={() => setMessage(message + emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
