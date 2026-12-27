const { Schema, model } = require('mongoose');

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    link: { type: String, required: true }, // A page inside the app.
    interview: { type: Schema.Types.ObjectId, ref: 'Interview' }, // Tells whether the time in the message is still right.
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = model('Notification', notificationSchema);
