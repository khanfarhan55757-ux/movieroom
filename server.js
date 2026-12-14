const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const HOST_SECRET = 'farhan123';

const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    fs.readdirSync(uploadDir).forEach(f => {
      try { fs.unlinkSync(path.join(uploadDir, f)); } catch (e) {}
    });
    const safeName = Date.now() + '-' + file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, safeName);
  }
});
const upload = multer({ storage });

app.use(express.static(path.join(__dirname, 'public')));

app.post('/upload', upload.single('movie'), (req, res) => {
  if (req.query.host !== HOST_SECRET) return res.status(403).json({ error: 'Unauthorized' });
  if (!req.file) return res.status(400).json({ error: 'No file' });
  res.json({
    url: '/uploads/' + req.file.filename,
    title: req.file.originalname
  });
});

const adjectives = ['Cool', 'Silent', 'Neon', 'Cosmic', 'Shadow', 'Swift', 'Royal', 'Mystic'];
const nouns = ['Tiger', 'Falcon', 'Wolf', 'Ninja', 'Phantom', 'Rider', 'Dragon', 'Viper'];

function generateRandomName() {
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj}${noun}_${num}`;
}

let currentState = {
  url: '',
  title: 'No Movie Selected',
  isPlaying: false,
  time: 0,
  lastUpdated: Date.now()
};

io.on('connection', (socket) => {
  const isHost = socket.handshake.query.host === HOST_SECRET;
  const username = isHost ? 'Farhan' : generateRandomName();

  socket.emit('init-user', { username, isHost });

  if (currentState.url) {
    let syncTime = currentState.time;
    if (currentState.isPlaying) {
      syncTime += (Date.now() - currentState.lastUpdated) / 1000;
    }
    socket.emit('video-action', {
      type: 'sync-state',
      url: currentState.url,
      title: currentState.title,
      isPlaying: currentState.isPlaying,
      time: syncTime
    });
  }

  io.emit('system-message', `${username}${isHost ? ' (Host)' : ''} joined`);

  socket.on('video-action', (data) => {
    if (!isHost) return;

    if (data.type === 'url') {
      currentState = {
        url: data.url,
        title: data.title || 'Movie Stream',
        isPlaying: false,
        time: 0,
        lastUpdated: Date.now()
      };
    } else if (data.type === 'play') {
      currentState.isPlaying = true;
      currentState.time = data.time;
      currentState.lastUpdated = Date.now();
    } else if (data.type === 'pause') {
      currentState.isPlaying = false;
      currentState.time = data.time;
      currentState.lastUpdated = Date.now();
    } else if (data.type === 'seek') {
      currentState.time = data.time;
      currentState.lastUpdated = Date.now();
    }

    socket.broadcast.emit('video-action', data);
  });

  socket.on('chat-message', (text) => {
    if (!text || !text.trim()) return;
    io.emit('chat-message', {
      user: username,
      isHost: isHost,
      text: text.trim()
    });
  });

  socket.on('disconnect', () => {
    io.emit('system-message', `${username} left`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`MX Watch Party running on http://localhost:${PORT}`);
});
