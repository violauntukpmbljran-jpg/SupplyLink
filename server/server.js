const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database connection pool
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'supplylink',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Store connected users (userId -> socketId)
const onlineUsers = new Map();

// Store user sockets (socketId -> userId)
const userSockets = new Map();

// Test database connection
async function testConnection() {
  try {
    const connection = await db.getConnection();
    console.log('✅ Database connected successfully');
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  }
}

// REST API Endpoints

// Get all conversations for a user
app.get('/api/conversations/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const [conversations] = await db.execute(
      `SELECT c.*, 
              u1.name as participant1_name, u1.avatar as participant1_avatar,
              u2.name as participant2_name, u2.avatar as participant2_avatar
       FROM conversations c
       LEFT JOIN users u1 ON c.participant1_id = u1.id
       LEFT JOIN users u2 ON c.participant2_id = u2.id
       WHERE c.participant1_id = ? OR c.participant2_id = ?
       ORDER BY c.updated_at DESC`,
      [userId, userId]
    );
    res.json(conversations);
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Get messages for a conversation
app.get('/api/messages/:conversationId', async (req, res) => {
  try {
    const { conversationId } = req.params;
    const [messages] = await db.execute(
      `SELECT m.*, u.name as sender_name, u.avatar as sender_avatar
       FROM messages m
       LEFT JOIN users u ON m.sender_id = u.id
       WHERE m.conversation_id = ?
       ORDER BY m.timestamp ASC`,
      [conversationId]
    );
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Send message via REST (fallback)
app.post('/api/messages', async (req, res) => {
  try {
    const { conversationId, senderId, receiverId, content, messageType = 'text' } = req.body;
    
    const [result] = await db.execute(
      `INSERT INTO messages (conversation_id, sender_id, receiver_id, content, message_type, timestamp, status)
       VALUES (?, ?, ?, ?, ?, NOW(), 'sent')`,
      [conversationId, senderId, receiverId, content, messageType]
    );
    
    // Update conversation timestamp
    await db.execute(
      'UPDATE conversations SET updated_at = NOW() WHERE id = ?',
      [conversationId]
    );
    
    res.json({ success: true, messageId: result.insertId });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Mark message as read
app.post('/api/messages/:messageId/read', async (req, res) => {
  try {
    const { messageId } = req.params;
    const { userId } = req.body;
    
    await db.execute(
      `INSERT INTO message_status (message_id, user_id, status, timestamp)
       VALUES (?, ?, 'read', NOW())
       ON DUPLICATE KEY UPDATE status = 'read', timestamp = NOW()`,
      [messageId, userId]
    );
    
    await db.execute(
      'UPDATE messages SET status = "read" WHERE id = ?',
      [messageId]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error marking message as read:', error);
    res.status(500).json({ error: 'Failed to mark message as read' });
  }
});

// Get online users
app.get('/api/online-users', (req, res) => {
  const onlineUserIds = Array.from(onlineUsers.keys());
  res.json({ onlineUsers: onlineUserIds });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('🔌 User connected:', socket.id);
  
  // User joins with their ID
  socket.on('join', async (userId) => {
    try {
      onlineUsers.set(userId, socket.id);
      userSockets.set(socket.id, userId);
      socket.userId = userId;
      
      console.log(`✅ User ${userId} is now online`);
      
      // Notify other users that this user is online
      socket.broadcast.emit('user_online', { userId });
      
      // Send list of online users to the new user
      const onlineUserIds = Array.from(onlineUsers.keys());
      socket.emit('online_users', { users: onlineUserIds });
      
    } catch (error) {
      console.error('Error in join:', error);
    }
  });
  
  // Send message to specific user
  socket.on('send_message', async (data) => {
    try {
      const { receiverId, message, conversationId, messageType = 'text' } = data;
      const senderId = socket.userId;
      
      if (!senderId || !receiverId || !message) {
        socket.emit('error', { message: 'Missing required fields' });
        return;
      }
      
      // Save message to database
      const [result] = await db.execute(
        `INSERT INTO messages (conversation_id, sender_id, receiver_id, content, message_type, timestamp, status)
         VALUES (?, ?, ?, ?, ?, NOW(), 'sent')`,
        [conversationId, senderId, receiverId, message, messageType]
      );
      
      // Update conversation timestamp
      await db.execute(
        'UPDATE conversations SET updated_at = NOW() WHERE id = ?',
        [conversationId]
      );
      
      const messageData = {
        id: result.insertId,
        conversationId,
        senderId,
        receiverId,
        content: message,
        messageType,
        timestamp: new Date(),
        status: 'sent'
      };
      
      // Send to receiver if online
      const receiverSocketId = onlineUsers.get(receiverId);
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('receive_message', messageData);
        console.log(`📨 Message sent from ${senderId} to ${receiverId}`);
      } else {
        console.log(`📨 Message saved for offline user ${receiverId}`);
      }
      
      // Send confirmation to sender
      socket.emit('message_sent', { 
        success: true, 
        messageId: result.insertId,
        timestamp: messageData.timestamp 
      });
      
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });
  
  // Typing indicator
  socket.on('typing', (data) => {
    const { receiverId, isTyping } = data;
    const receiverSocketId = onlineUsers.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('user_typing', {
        userId: socket.userId,
        isTyping
      });
    }
  });
  
  // Mark message as read
  socket.on('mark_read', async (data) => {
    try {
      const { messageId } = data;
      const userId = socket.userId;
      
      await db.execute(
        `INSERT INTO message_status (message_id, user_id, status, timestamp)
         VALUES (?, ?, 'read', NOW())
         ON DUPLICATE KEY UPDATE status = 'read', timestamp = NOW()`,
        [messageId, userId]
      );
      
      await db.execute(
        'UPDATE messages SET status = "read" WHERE id = ?',
        [messageId]
      );
      
      // Notify sender that message was read
      const [message] = await db.execute(
        'SELECT sender_id FROM messages WHERE id = ?',
        [messageId]
      );
      
      if (message.length > 0) {
        const senderSocketId = onlineUsers.get(message[0].sender_id);
        if (senderSocketId) {
          io.to(senderSocketId).emit('message_read', { messageId });
        }
      }
      
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  });
  
  // User goes offline
  socket.on('disconnect', () => {
    const userId = userSockets.get(socket.id);
    if (userId) {
      onlineUsers.delete(userId);
      userSockets.delete(socket.id);
      console.log(`❌ User ${userId} is now offline`);
      
      // Notify other users
      socket.broadcast.emit('user_offline', { userId });
    }
  });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.io ready for connections`);
  await testConnection();
});
