/**
 * Asserts an incremental-priority-check verdict: whether the new message
 * should trigger a full priority recalculation, and optionally which way the
 * suggested urgency delta points.
 *
 * config:
 *   needsFullRecalc:  boolean          — expected verdict
 *   urgencyDirection: "up" | "down"    — optional; the delta must be > 0 / < 0
 */

const URGENCY_DIRECTIONS = {
  up: (delta) => delta > 0,
  down: (delta) => delta < 0,
};

function parseResult(output) {
  const text = typeof output === 'string' ? output : JSON.stringify(output);
  const parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  return parsed.result || parsed;
}

module.exports = (output, context) => {
  const { needsFullRecalc, urgencyDirection } = context.config || {};
  let result;
  try {
    result = parseResult(output);
  } catch (error) {
    return { pass: false, score: 0, reason: `Unparseable output: ${error.message}` };
  }
  const detail = `needsFullRecalc=${result.needsFullRecalc} delta=${result.suggestedUrgencyDelta} reason=${result.reason}`;
  if (typeof result.needsFullRecalc !== 'boolean' || typeof result.suggestedUrgencyDelta !== 'number') {
    return { pass: false, score: 0, reason: `Missing fields — ${detail}` };
  }
  if (result.needsFullRecalc !== needsFullRecalc) {
    return { pass: false, score: 0, reason: `Expected needsFullRecalc=${needsFullRecalc} — ${detail}` };
  }
  const isRightDirection = URGENCY_DIRECTIONS[urgencyDirection];
  if (isRightDirection && !isRightDirection(result.suggestedUrgencyDelta)) {
    return { pass: false, score: 0, reason: `Expected urgency to go ${urgencyDirection} — ${detail}` };
  }
  return { pass: true, score: 1, reason: detail };
};
