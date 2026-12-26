const mongoose = require('mongoose');

/** Uses the database in the address, unless another name is given. */
async function connectDatabase(uri, dbName) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...(dbName && { dbName }) });
  // Build the unique indexes before accepting requests, because duplicate checks rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

module.exports = { connectDatabase };
