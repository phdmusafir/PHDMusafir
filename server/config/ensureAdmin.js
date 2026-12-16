const User = require('../models/User');

/**
 * Create the first admin account from the environment, once.
 *
 *   ADMIN_EMAIL     required
 *   ADMIN_PASSWORD  required (12+ characters)
 *   ADMIN_NAME      optional, defaults to "journal_admin"
 *
 * Does nothing if any admin already exists, so changing these values later
 * does not create a second admin or reset the password. The app has no
 * change-password screen yet, so a password change means updating the user
 * in the database. Credentials never live in the code.
 *
 * Returns a short description of what happened, for logging.
 */
const ensureAdmin = async () => {
  if (await User.exists({ role: 'admin' })) return 'admin already exists';

  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'journal_admin').trim();

  if (!email || !password) {
    return 'no admin exists and ADMIN_EMAIL / ADMIN_PASSWORD are not set, so none was created';
  }
  if (password.length < 12) {
    return 'ADMIN_PASSWORD is shorter than 12 characters, so no admin was created';
  }

  const existing = await User.findOne({ email });
  if (existing) {
    // The account exists as a normal user: promote it rather than fail on the unique email.
    existing.role = 'admin';
    await existing.save();
    return `promoted ${email} to admin`;
  }

  await User.create({ name, email, password, role: 'admin' });
  return `created admin ${email}`;
};

module.exports = ensureAdmin;
