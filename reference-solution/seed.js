'use strict';

// Idempotent demo seed: upserts by title, safe to re-run.
// Usage: npm run seed  (respects MONGODB_URI)

const mongoose = require('mongoose');

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/notification_center';

const SEED_ITEMS = [
  { title: 'Welcome to the notification center', read: false },
  { title: 'Weekly report is ready to view', read: false },
  { title: 'Your password will expire in 7 days', read: true },
];

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  read: { type: Boolean, default: false },
  ts: { type: Number, default: () => Date.now() },
  deletedAt: { type: Number, default: null },
});
const Notification = mongoose.model('Notification', notificationSchema);

async function main() {
  await mongoose.connect(MONGODB_URI);
  for (const item of SEED_ITEMS) {
    await Notification.updateOne(
      { title: item.title, deletedAt: null },
      { $setOnInsert: { title: item.title, read: item.read, ts: Date.now() } },
      { upsert: true }
    );
  }
  const count = await Notification.countDocuments({ deletedAt: null });
  console.log(`seed complete, ${count} notification(s) present`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('seed failed:', err.message);
  process.exit(1);
});
