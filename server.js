const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const HOST_KEY = process.env.HOST_KEY || 'farhan123';

if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.post('/upload', upload.single('movie'), (req, res) => {
  if (req.query.host !== HOST_KEY) return res.status(403).json({ error: 'Unauthorized' });
  if (!req.file) return res.status(400).json({ error: 'No file' });
  res.json({ url: `/uploads/${encodeURIComponent(req.file.filename)}`, title: req.file.originalname });
});

let roomState = { url: '', title: '', time: 0, isPlaying: false };

function broadcastCount() {
  io.emit('viewer-count', io.engine.clientsCount);
}

io.on('connection', (socket) => {
  const isHost = socket.handshake.query.host === HOST_KEY;
  let userName = isHost ? 'Farhan (Host)' : `Guest_${Math.floor(10 + Math.random() * 89)}`;

  socket.emit('init-user', { isHost, userName });
  io.emit('system-message', `${userName} joined`);
  broadcastCount();

  if (roomState.url) {
    socket.emit('video-action', { type: 'sync-state', ...roomState });
  }

  socket.on('set-name', (newName) => {
    if (isHost) return;
    const clean = String(newName || '').trim().slice(0, 18);
    if (clean && clean !== userName) {
      const old = userName;
      userName = clean;
      io.emit('system-message', `${old} is now ${userName}`);
    }
  });

  socket.on('video-action', (data) => {
    if (!isHost) return;
    if (data.type === 'url') {
      roomState = { url: data.url, title: data.title, time: 0, isPlaying: true };
    } else if (data.type === 'play') {
      roomState.time = data.time;
      roomState.isPlaying = true;
    } else if (data.type === 'pause') {
      roomState.time = data.time;
      roomState.isPlaying = false;
    } else if (data.type === 'seek' || data.type === 'heartbeat') {
      roomState.time = data.time;
      roomState.isPlaying = data.isPlaying ?? roomState.isPlaying;
    }
    socket.broadcast.emit('video-action', data);
  });

  socket.on('reaction', (emoji) => {
    const allowed = ['❤️', '😂', '🔥', '😱', '👏'];
    if (allowed.includes(emoji)) {
      io.emit('reaction', { emoji, user: userName });
    }
  });

  socket.on('chat-message', (text) => {
    const clean = String(text || '').trim().slice(0, 300);
    if (clean) io.emit('chat-message', { user: userName, text: clean, isHost });
  });

  socket.on('disconnect', () => {
    io.emit('system-message', `${userName} left`);
    broadcastCount();
  });
});

server.listen(PORT, () => console.log('MX Watch Party running on ' + PORT));
