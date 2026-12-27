// Where an interview takes place. Meeting services open a page even for a wrong code, so the server cannot ask them
// whether a meeting exists. It checks that the link has the form of a real meeting link of a known service.
const SERVICES = [
  { host: /^meet\.google\.com$/, path: /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/i },
  { host: /^([\w-]+\.)?zoom\.us$/, path: /^\/(j\/\d{9,11}|my\/[\w.-]+)\/?$/ },
  { host: /^teams\.(microsoft\.com|live\.com|cloud\.microsoft)$/, path: /^\/(l\/meetup-join\/.+|meet\/\d+.*)$/ },
  { host: /^[\w-]+\.webex\.com$/, path: /^\/.{3,}$/ }
];

/** Adds "https://", because people often copy a link without it. */
function tidyPlace(mode, value) {
  const text = value.trim().replace(/\s+/g, ' ');
  return mode === 'Video call' ? `https://${text.replace(/^https?:\/\//i, '')}` : text;
}

function linkProblem(value) {
  if (/\s/.test(value) || !URL.canParse(value)) return 'Enter only the meeting link, such as https://meet.google.com/abc-defg-hij';
  const { hostname, pathname, username, port } = new URL(value);
  const service = !username && !port && SERVICES.find(({ host }) => host.test(hostname));
  if (!service) return 'Use a link from Google Meet, Zoom, Microsoft Teams or Webex';
  return service.path.test(pathname) ? '' : 'This is not a complete meeting link. Copy the whole link from the invitation';
}

/** An address has at least a building, a street or area, and a city. */
function addressProblem(value) {
  if (/https?:|www\./i.test(value)) return 'Enter an address. For a link, choose "Video call"';
  const parts = value.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean);
  const complete = new Set(parts).size >= 3 && value.length >= 15 && parts.every((part) => /[\p{L}\d]{2}|\d/u.test(part));
  const city = /^\p{L}[\p{L} .'-]{2,}(\d{5})?$/u.test(parts.at(-1) ?? '');
  return complete && city ? '' : 'Enter the building, street or area, and city with commas, such as "Office 4, Blue Area, Islamabad"';
}

const placeProblem = (mode, value) => (mode === 'Video call' ? linkProblem(value) : addressProblem(value));

module.exports = { tidyPlace, placeProblem };
