const { Schema } = require('mongoose');

// One entry for each status change of an application or internship.
module.exports = new Schema(
  {
    from: String,
    to: String,
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    comment: String,
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);
