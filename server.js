'use strict';

const express = require('express');
const mongoose = require('mongoose');

const PORT = Number(process.env.PORT || 4180);
const HOST = process.env.HOST || '127.0.0.1';
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/notification_center';

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  read: { type: Boolean, default: false },
  ts: { type: Number, default: () => Date.now() },
  deletedAt: { type: Number, default: null },
});

const Notification = mongoose.model('Notification', notificationSchema);

const app = express();
app.use(express.json());
app.use(express.static('public'));

function toPlain(doc) {
  return {
    _id: String(doc._id),
    title: doc.title,
    read: Boolean(doc.read),
    ts: Number(doc.ts),
  };
}

// Wraps an async route handler so rejections reach the error middleware.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/health', (req, res) => {
  const state = mongoose.connection.readyState;
  const names = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.status(state === 1 ? 200 : 503).json({ ok: state === 1, db: names[state] });
});

app.get('/api/notifications', ah(async (req, res) => {
  const items = await Notification.find({ deletedAt: null })
    .sort({ ts: -1 })
    .select('title read ts')
    .lean();
  res.json({ notifications: items.map(toPlain) });
}));

app.post('/api/notifications', ah(async (req, res) => {
  const title = req.body && req.body.title;
  if (typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'title must be a non-empty string' });
  }
  const doc = await Notification.create({ title: title.trim(), read: false, ts: Date.now() });
  res.status(201).json({ notification: toPlain(doc) });
}));

app.patch('/api/notifications/:id', ah(async (req, res) => {
  const read = req.body && req.body.read;
  if (typeof read !== 'boolean') {
    return res.status(400).json({ error: 'read must be a boolean' });
  }
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null },
    { read },
    { new: true }
  ).lean();
  if (!doc) return res.status(404).json({ error: 'notification not found' });
  res.json({ notification: toPlain(doc) });
}));

app.delete('/api/notifications/:id', ah(async (req, res) => {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, deletedAt: null },
    { deletedAt: Date.now() },
    { new: true }
  ).lean();
  if (!doc) return res.status(404).json({ error: 'notification not found' });
  res.json({ ok: true, id: String(doc._id) });
}));

app.post('/api/notifications/:id/undo', ah(async (req, res) => {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, deletedAt: { $ne: null } },
    { deletedAt: null },
    { new: true }
  ).lean();
  if (!doc) return res.status(404).json({ error: 'notification not found' });
  res.json({ notification: toPlain(doc) });
}));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && err.name === 'CastError') {
    return res.status(404).json({ error: 'notification not found' });
  }
  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

async function main() {
  await mongoose.connect(MONGODB_URI);
  app.listen(PORT, HOST, () => {
    console.log(`notification-center listening on http://${HOST}:${PORT}`);
  });
}

main().catch((err) => {
  console.error('failed to start:', err.message);
  process.exit(1);
});
