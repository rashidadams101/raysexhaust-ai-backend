require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bodyParser = require('body-parser');
const multer = require('multer');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const OWNER_EMAIL = process.env.OWNER_EMAIL;
const REPLY_API_KEY = process.env.REPLY_API_KEY;
const MAX_UPLOAD_SIZE_MB = Number(process.env.MAX_UPLOAD_SIZE_MB || 5);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === 'production') {
  if (!allowedOrigins.length) {
    throw new Error('ALLOWED_ORIGINS is required in production.');
  }
  if (!REPLY_API_KEY) {
    throw new Error('REPLY_API_KEY is required in production.');
  }
}

const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: MAX_UPLOAD_SIZE_MB * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image uploads are allowed'));
    }
    return cb(null, true);
  }
});

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Key']
  })
);
app.use(bodyParser.json({ limit: '1mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '1mb' }));

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_CHAT_MAX || 120),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many chat requests. Please try again shortly.' }
});

const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MESSAGE_MAX || 25),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many message attempts. Please try again shortly.' }
});

const replyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_REPLY_MAX || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reply attempts. Please try again shortly.' }
});

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function requireReplyAuth(req, res, next) {
  if (!REPLY_API_KEY) {
    return res.status(503).json({ error: 'Reply API key is not configured on server' });
  }

  const headerKey = req.get('x-admin-key');
  const authHeader = req.get('authorization') || '';
  const bearerKey = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (headerKey === REPLY_API_KEY || bearerKey === REPLY_API_KEY) {
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized' });
}

function generateChatReply(message) {
  const text = String(message || '').toLowerCase();
  if (!text.trim()) {
    return 'Tell me what service you need and I can help you book it.';
  }
  if (text.includes('price') || text.includes('cost') || text.includes('quote')) {
    return 'We can give you a quote fast. Share your vehicle year/make/model and what issue you are having.';
  }
  if (text.includes('exhaust') || text.includes('muffler') || text.includes('tailpipe')) {
    return 'We handle mobile exhaust repairs, muffler work, and tailpipe replacement. Send details or a photo and we can help.';
  }
  if (text.includes('weld') || text.includes('fabricat') || text.includes('metal')) {
    return 'Yes, we do mobile welding and fabrication in East Tennessee. Tell me what you need built or repaired.';
  }
  if (text.includes('book') || text.includes('appointment') || text.includes('schedule')) {
    return "To book service, send your name, email, vehicle info, and a short problem description. Ray's team will follow up by email.";
  }
  if (text.includes('where') || text.includes('area') || text.includes('location')) {
    return "Ray's Exhaust serves East Tennessee and nearby areas with mobile service.";
  }
  if (text.includes('phone') || text.includes('call')) {
    return "You can call Ray's Exhaust at (423) 599-6692.";
  }

  return 'Thanks for reaching out. Share your vehicle info and what work you need, and we will help right away.';
}

function optionalImageUpload(req, res, next) {
  if (req.is('multipart/form-data')) {
    return upload.single('image')(req, res, next);
  }
  return next();
}

app.get('/health', (_req, res) => {
  const hasEmailConfig = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS && OWNER_EMAIL);
  res.json({
    ok: true,
    emailConfigured: hasEmailConfig,
    corsRestricted: allowedOrigins.length > 0,
    replyAuthConfigured: Boolean(REPLY_API_KEY)
  });
});

app.post('/api/chat', chatLimiter, (req, res) => {
  const rawMessage = String((req.body || {}).message || '').trim();
  const message = rawMessage.length > 1000 ? rawMessage.slice(0, 1000) : rawMessage;
  return res.json({ reply: generateChatReply(message) });
});

app.post('/api/message', messageLimiter, optionalImageUpload, async (req, res) => {
  const name = String((req.body || {}).name || '').trim();
  const email = String((req.body || {}).email || '').trim();
  const message = String((req.body || {}).message || '').trim();

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'name, email, and message are required' });
  }
  if (name.length > 120 || message.length > 2000) {
    return res.status(400).json({ error: 'Input is too long' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'email is invalid' });
  }
  if (!OWNER_EMAIL) {
    return res.status(500).json({ error: 'OWNER_EMAIL is not configured on server' });
  }

  const imagePath = req.file ? path.resolve(req.file.path) : null;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: OWNER_EMAIL,
      replyTo: email,
      subject: `New message from ${name}`,
      text: `${message}\nFrom: ${name} (${email})`,
      attachments: imagePath ? [{ path: imagePath }] : []
    });

    return res.json({ success: true });
  } catch (err) {
    console.error('Nodemailer error:', err.message);
    return res.status(500).json({ error: 'Failed to send message email' });
  } finally {
    if (imagePath) {
      fs.promises.unlink(imagePath).catch(() => {});
    }
  }
});

app.post('/api/reply', replyLimiter, requireReplyAuth, async (req, res) => {
  const to = String((req.body || {}).to || '').trim();
  const reply = String((req.body || {}).reply || '').trim();

  if (!to || !reply) {
    return res.status(400).json({ error: 'to and reply are required' });
  }
  if (!isValidEmail(to)) {
    return res.status(400).json({ error: 'to is invalid' });
  }
  if (reply.length > 4000) {
    return res.status(400).json({ error: 'reply is too long' });
  }

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject: "Reply from Ray's Exhaust",
      text: reply
    });

    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to send reply email' });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `Image too large. Max ${MAX_UPLOAD_SIZE_MB}MB` });
    }
    return res.status(400).json({ error: err.message });
  }

  if (err.message === 'Only image uploads are allowed') {
    return res.status(400).json({ error: err.message });
  }

  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: err.message });
  }

  console.error('Unhandled server error:', err.message);
  return res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Ray's Exhaust AI backend running on port ${PORT}`);
});
