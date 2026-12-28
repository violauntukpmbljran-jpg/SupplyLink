// Simple test script to verify Socket.io connection
const io = require('socket.io-client');

const socket = io('http://localhost:3000');

socket.on('connect', () => {
  console.log('✅ Connected to server');
  
  // Join as test user
  socket.emit('join', 'test-user');
  console.log('📤 Joined as test-user');
});

socket.on('online_users', (data) => {
  console.log('👥 Online users:', data.users);
});

socket.on('user_online', (data) => {
  console.log('🟢 User online:', data.userId);
});

socket.on('user_offline', (data) => {
  console.log('🔴 User offline:', data.userId);
});

socket.on('receive_message', (data) => {
  console.log('📨 Received message:', data);
});

socket.on('message_sent', (data) => {
  console.log('✅ Message sent:', data);
});

socket.on('user_typing', (data) => {
  console.log('⌨️ User typing:', data);
});

socket.on('error', (data) => {
  console.error('❌ Error:', data);
});

socket.on('disconnect', () => {
  console.log('❌ Disconnected from server');
});

// Send test message after 2 seconds
setTimeout(() => {
  console.log('📤 Sending test message...');
  socket.emit('send_message', {
    receiverId: 'supplier-1',
    message: 'Hello from test script!',
    conversationId: 'conv-1',
    messageType: 'text'
  });
}, 2000);

// Send typing indicator after 3 seconds
setTimeout(() => {
  console.log('⌨️ Sending typing indicator...');
  socket.emit('typing', {
    receiverId: 'supplier-1',
    isTyping: true
  });
}, 3000);

// Disconnect after 5 seconds
setTimeout(() => {
  console.log('👋 Disconnecting...');
  socket.disconnect();
  process.exit(0);
}, 5000);
