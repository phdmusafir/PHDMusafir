// Create the first admin from ADMIN_EMAIL / ADMIN_PASSWORD (see config/ensureAdmin.js).
// The server also does this on start, so this is only needed to run it by hand:
//   node scripts/seedAdmin.js                                  (locally)
//   docker compose exec musafir-api node scripts/seedAdmin.js  (on the server)
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const ensureAdmin = require('../config/ensureAdmin');

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');
    console.log(`Admin: ${await ensureAdmin()}`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding admin', error);
    process.exit(1);
  }
};
seed();
