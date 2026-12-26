const mongoose = require('mongoose');

async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  // Build the unique indexes before accepting requests, because duplicate checks rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

module.exports = { connectDatabase };
