const { Schema, model } = require('mongoose');
const { templates } = require('../config/documents');

// One blank Word form of the university. The officer uploads it, and a new upload replaces it.
const templateSchema = new Schema(
  {
    key: { type: String, enum: Object.keys(templates), required: true, unique: true },
    name: { type: String, required: true }, // The name of the uploaded file
    file: { type: Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

module.exports = model('Template', templateSchema);
