import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { User, EMAIL_REGEX } from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

async function seedAdmin() {
  if (!ADMIN_PASSWORD) {
    console.error('ADMIN_PASSWORD environment variable is required to create the administrator.');
    process.exitCode = 1;
    return;
  }
  if (!ADMIN_EMAIL || !EMAIL_REGEX.test(ADMIN_EMAIL)) {
    console.error('ADMIN_EMAIL must be set to a valid email address.');
    process.exitCode = 1;
    return;
  }
  if (ADMIN_PASSWORD.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters long.');
    process.exitCode = 1;
    return;
  }
  if (Buffer.byteLength(ADMIN_PASSWORD, 'utf8') > 72) {
    console.error('ADMIN_PASSWORD must be at most 72 bytes.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await User.init();

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

    // Replace any previous administrator with the one configured in the environment.
    await User.deleteMany({ role: 'admin' });
    const admin = await User.create({ email: ADMIN_EMAIL, passwordHash, role: 'admin' });
    console.log(`Administrator ready: ${admin.email}`);
  } catch (error) {
    console.error('Creating the administrator failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
