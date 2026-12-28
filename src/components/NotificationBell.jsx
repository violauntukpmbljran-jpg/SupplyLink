import React, { useState, useEffect } from "react";
import { MessageCircle, X } from "lucide-react";

export default function NotificationBell({ notifications, onMarkAsRead, onClearAll }) {
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isOpen && !event.target.closest(".notification-container")) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleNotificationClick = (notification) => {
    onMarkAsRead(notification.id);
    if (notification.action) {
      notification.action();
    }
    setIsOpen(false);
  };

  return (
    <div className="notification-container">
      <button 
        className="notification-bell" 
        onClick={() => setIsOpen(!isOpen)}
        title="Notifikasi"
      >
        <MessageCircle size={20} />
        {unreadCount > 0 && (
          <span className="notification-badge">{unreadCount}</span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifikasi</h3>
            {unreadCount > 0 && (
              <button onClick={onClearAll} className="clear-all-btn">
                Tandai semua dibaca
              </button>
            )}
          </div>

          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="no-notifications">
                <p>Tidak ada notifikasi</p>
              </div>
            ) : (
              notifications.slice(0, 10).map(notification => (
                <div
                  key={notification.id}
                  className={`notification-item ${notification.read ? "read" : "unread"}`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="notification-icon">
                    {notification.type === "message" && <MessageCircle size={18} />}
                    {notification.type === "order" && <span>📦</span>}
                    {notification.type === "system" && <span>🔔</span>}
                  </div>
                  <div className="notification-content">
                    <h4>{notification.title}</h4>
                    <p>{notification.message}</p>
                    <span className="notification-time">
                      {new Date(notification.timestamp).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
                  {!notification.read && <div className="notification-dot" />}
                </div>
              ))
            )}
          </div>

          {notifications.length > 10 && (
            <div className="notification-footer">
              <button>Lihat semua notifikasi</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
