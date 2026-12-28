-- SupplyLink Database Schema
-- Run this in phpMyAdmin or MySQL client

CREATE DATABASE IF NOT EXISTS supplylink;
USE supplylink;

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE,
  avatar VARCHAR(255),
  phone VARCHAR(20),
  role ENUM('buyer', 'supplier', 'admin') DEFAULT 'buyer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(50) PRIMARY KEY,
  participant1_id VARCHAR(50) NOT NULL,
  participant2_id VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (participant1_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (participant2_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_conversation (participant1_id, participant2_id)
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id VARCHAR(50) NOT NULL,
  sender_id VARCHAR(50) NOT NULL,
  receiver_id VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  message_type ENUM('text', 'image', 'file') DEFAULT 'text',
  file_url VARCHAR(255),
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('sent', 'delivered', 'read') DEFAULT 'sent',
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_conversation (conversation_id),
  INDEX idx_sender (sender_id),
  INDEX idx_receiver (receiver_id),
  INDEX idx_timestamp (timestamp)
);

-- Message status table (for read receipts)
CREATE TABLE IF NOT EXISTS message_status (
  id INT AUTO_INCREMENT PRIMARY KEY,
  message_id INT NOT NULL,
  user_id VARCHAR(50) NOT NULL,
  status ENUM('delivered', 'read') NOT NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_status (message_id, user_id)
);

-- Insert sample users (optional)
INSERT INTO users (id, name, email, avatar, phone, role) VALUES
('current-user', 'Andi Pratama', 'andi@example.com', '👤', '081234567890', 'buyer'),
('supplier-1', 'Budi Santoso', 'budi@example.com', '👤', '081234567891', 'supplier'),
('supplier-2', 'Siti Rahayu', 'siti@example.com', '👤', '081234567892', 'supplier'),
('supplier-3', 'Dewi Lestari', 'dewi@example.com', '👤', '081234567893', 'supplier')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Insert sample conversations (optional)
INSERT INTO conversations (id, participant1_id, participant2_id) VALUES
('conv-1', 'current-user', 'supplier-1'),
('conv-2', 'current-user', 'supplier-2'),
('conv-3', 'current-user', 'supplier-3')
ON DUPLICATE KEY UPDATE participant1_id = VALUES(participant1_id);

-- Insert sample messages (optional)
INSERT INTO messages (conversation_id, sender_id, receiver_id, content, message_type, timestamp, status) VALUES
('conv-1', 'supplier-1', 'current-user', 'Halo, ada yang bisa saya bantu?', 'text', NOW() - INTERVAL 2 HOUR, 'read'),
('conv-1', 'current-user', 'supplier-1', 'Saya tertarik dengan produk Anda', 'text', NOW() - INTERVAL 1 HOUR, 'read'),
('conv-1', 'supplier-1', 'current-user', 'Tentu, produk kami berkualitas tinggi', 'text', NOW() - INTERVAL 30 MINUTE, 'delivered'),
('conv-2', 'supplier-2', 'current-user', 'Selamat datang di toko kami!', 'text', NOW() - INTERVAL 3 HOUR, 'read'),
('conv-2', 'current-user', 'supplier-2', 'Terima kasih, saya akan lihat katalognya', 'text', NOW() - INTERVAL 2 HOUR, 'read')
ON DUPLICATE KEY UPDATE content = VALUES(content);
