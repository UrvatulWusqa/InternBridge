const Interview = require('../models/Interview');
const { TIME_ZONE } = require('../config/constants');

const clockTime = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
const longDay = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' });

/** "14:30" becomes "2:30 pm". */
const to12Hours = (time) => {
  const [hour, minute] = time.split(':');
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'am' : 'pm'}`;
};
/** The time in Pakistan, for people to read. */
const timeOf = (moment) => to12Hours(clockTime.format(moment));
const describe = ({ startTime, endTime }) => `${longDay.format(startTime)}, ${timeOf(startTime)} to ${timeOf(endTime)}`;

const messageFor = (view, interview, what) => `${view.companyName} ${what} your interview for "${view.vacancyTitle}": ${describe(interview)} (Pakistan time)`;
const MESSAGE = /^(.+ (scheduled|moved|cancelled) your interview for ".+": )(.+)( \(Pakistan time\))$/;

/**
 * Notifications are fixed text, so an interview that moves leaves its old time behind. This marks such a message
 * as "Changed" or "Cancelled". Messages from before the interview was stored with them are matched by their time.
 */
async function withInterviewState(user, notifications) {
  const found = notifications.map((n) => MESSAGE.exec(n.message));
  if (!found.some(Boolean)) return notifications;
  const interviews = await Interview.find({ student: user._id });
  const byId = new Map(interviews.map((i) => [String(i._id), i]));
  const planned = interviews.filter((i) => i.status === 'Scheduled');
  return notifications.map((n, index) => {
    if (!found[index]) return n;
    const [, start, what, oldTime, end] = found[index];
    // Older messages use the 24-hour clock.
    const time = oldTime.replace(/\b\d{2}:\d{2}\b(?! [ap]m)/g, to12Hours);
    const message = start + time + end;
    if (what === 'cancelled') return { ...n, message };
    const interview = byId.get(String(n.interview));
    const cancelled = interview ? interview.status === 'Cancelled' : !planned.length;
    const current = interview ? describe(interview) === time : planned.some((i) => describe(i) === time);
    return { ...n, message, outdated: cancelled ? 'Cancelled' : current ? undefined : 'Changed' };
  });
}

module.exports = { clockTime, timeOf, describe, messageFor, withInterviewState };
