import React from "react";
import { Search, Plus } from "lucide-react";

export default function ChatList({ conversations, activeConversation, onSelectConversation, searchQuery, onSearchChange, currentUser }) {
  const filteredConversations = conversations.filter(conv => {
    const otherUser = conv.participants.find(p => p.id !== currentUser.id);
    return otherUser?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
           conv.lastMessage?.content.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="chat-list">
      <div className="chat-list-header">
        <h2>Pesan</h2>
        <button className="new-chat-btn" title="Chat baru">
          <Plus size={20} />
        </button>
      </div>

      <div className="chat-search">
        <Search size={16} />
        <input
          type="text"
          placeholder="Cari percakapan..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="chat-conversations">
        {filteredConversations.length === 0 ? (
          <div className="no-conversations">
            <p>Tidak ada percakapan</p>
          </div>
        ) : (
          filteredConversations.map(conv => {
            const otherUser = conv.participants.find(p => p.id !== currentUser.id);
            const isActive = activeConversation?.id === conv.id;
            const hasUnread = conv.unreadCount > 0;

            return (
              <div
                key={conv.id}
                className={`conversation-item ${isActive ? "active" : ""}`}
                onClick={() => onSelectConversation(conv)}
              >
                <div className="conversation-avatar">
                  {otherUser?.avatar || "👤"}
                  {otherUser?.online && <span className="online-indicator" />}
                </div>
                <div className="conversation-info">
                  <div className="conversation-header">
                    <h4>{otherUser?.name}</h4>
                    <span className="conversation-time">
                      {conv.lastMessage && new Date(conv.lastMessage.timestamp).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
                  <div className="conversation-preview">
                    <p className={hasUnread ? "unread" : ""}>
                      {conv.lastMessage?.content || "Belum ada pesan"}
                    </p>
                    {hasUnread && (
                      <span className="unread-badge">{conv.unreadCount}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
