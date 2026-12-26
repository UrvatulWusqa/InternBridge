const transitions = require('../config/transitions');
const { conflict, forbidden } = require('./errors');

// Throws unless this actor may move this kind of record from one status to the other.
function checkTransition(kind, from, to, actor) {
  const allowedActor = transitions[kind][from]?.[to];
  if (!allowedActor) throw conflict('INVALID_STATUS', `The status cannot change from "${from}" to "${to}"`);
  if (![allowedActor].flat().includes(actor)) throw forbidden('You cannot make this status change');
}

module.exports = { checkTransition };
