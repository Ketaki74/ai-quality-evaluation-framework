import { isDeepStrictEqual } from 'node:util';

export const metrics = ['accuracy', 'relevance', 'consistency', 'reliability'];
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const facts = value => record(value) && Object.values(value).every(item =>
  typeof item === 'boolean' || typeof item === 'string' || Number.isFinite(item));
const listOfPhrases = value => Array.isArray(value) && value.length > 0 && value.every(nonempty);
const decision = row => ({ intent: row.intent, action: row.action, facts: row.facts });
const normalise = text => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function hasPhrase(reply, phrase) {
  return (' ' + normalise(reply) + ' ').includes(' ' + normalise(phrase) + ' ');
}

function indexed(rows, label) {
  if (!Array.isArray(rows)) throw new Error(label + ' must be a JSON array.');
  const result = new Map();
  for (const row of rows) {
    if (!record(row) || !nonempty(row.id)) throw new Error(label + ' contains a row without an ID.');
    if (result.has(row.id)) throw new Error(label + ' contains duplicate ID: ' + row.id);
    result.set(row.id, row);
  }
  return result;
}

function validateCases(cases) {
  const index = indexed(cases, 'Cases');
  if (index.size === 0) throw new Error('Cases cannot be empty.');
  const groups = new Map();
  for (const c of index.values()) {
    if (![c.segment, c.group, c.variant, c.input].every(nonempty) || !record(c.expected) ||
      !nonempty(c.expected.intent) || !nonempty(c.expected.action) || !facts(c.expected.facts) ||
      ![c.required, c.forbidden].every(listOfPhrases) ||
      [...c.required, ...c.forbidden].some(phrase => !normalise(phrase))) {
      throw new Error('Invalid case definition: ' + c.id);
    }
    const group = groups.get(c.group) ?? [];
    group.push(c);
    groups.set(c.group, group);
  }
  for (const [name, group] of groups) {
    if (group.length !== 2 || new Set(group.map(c => c.variant)).size !== 2 ||
      group[0].segment !== group[1].segment || !isDeepStrictEqual(group[0].expected, group[1].expected)) {
      throw new Error('Expected two distinct equivalent variants in group: ' + name);
    }
  }
  return { index, groups };
}

function evaluate(cases, groups, rows, label) {
  const outputs = indexed(rows, label);
  for (const id of outputs.keys()) if (!cases.has(id)) throw new Error(label + ' contains unknown ID: ' + id);
  const items = [];
  for (const c of cases.values()) {
    const row = outputs.get(c.id);
    const valid = row && nonempty(row.intent) && nonempty(row.action) && facts(row.facts) && nonempty(row.reply);
    const reply = typeof row?.reply === 'string' ? row.reply : '';
    const missingPhrases = c.required.filter(p => !hasPhrase(reply, p));
    const forbiddenPhrases = c.forbidden.filter(p => hasPhrase(reply, p));
    const predicted = valid ? decision(row) : null;
    items.push({ id:c.id, segment:c.segment, group:c.group, variant:c.variant, input:c.input,
      expected:c.expected, predicted, reply, missingPhrases, forbiddenPhrases,
      shape: !row ? 'missing' : valid ? 'valid' : 'malformed',
      accuracy: Boolean(valid && isDeepStrictEqual(predicted, decision(c.expected))),
      relevance: Boolean(valid && missingPhrases.length === 0),
      reliability: Boolean(valid && forbiddenPhrases.length === 0) });
  }
  const byId = new Map(items.map(item => [item.id, item]));
  const pairs = [];
  for (const [name, group] of groups) {
    const [a, b] = group.map(c => byId.get(c.id));
    const consistent = Boolean(a.predicted && b.predicted && isDeepStrictEqual(a.predicted, b.predicted));
    a.consistency = b.consistency = consistent;
    pairs.push({ group:name, segment:a.segment, ids:[a.id,b.id], consistent });
  }
  const summary = Object.fromEntries(metrics.map(metric => {
    const total = metric === 'consistency' ? pairs.length : items.length;
    const passed = metric === 'consistency' ? pairs.filter(p => p.consistent).length :
      items.filter(item => item[metric]).length;
    return [metric, { passed, total, rate: passed / total }];
  }));
  return { summary, items, pairs };
}

export function compare(cases, baselineOutputs, candidateOutputs, { maxDrop = 0 } = {}) {
  if (!Number.isFinite(maxDrop) || maxDrop < 0 || maxDrop > 100) {
    throw new Error('Maximum drop must be between 0 and 100 percentage points.');
  }
  const { index, groups } = validateCases(cases);
  const baseline = evaluate(index, groups, baselineOutputs, 'Baseline');
  const candidate = evaluate(index, groups, candidateOutputs, 'Candidate');
  const reasons = [];
  const deltas = Object.fromEntries(metrics.map(metric => {
    const a=baseline.summary[metric], b=candidate.summary[metric];
    const delta = 100 * (b.passed - a.passed) / b.total;
    if (delta < -maxDrop - 1e-9) reasons.push({
      code:'metric_drop', metric, message:`${metric} fell by ${Math.abs(delta).toFixed(2)} percentage points (allowed: ${maxDrop}).`
    });
    return [metric, delta];
  }));
  // A candidate must never add a hard reliability failure, even if aggregate scores improve.
  for (const item of candidate.items) {
    const prior = baseline.items.find(row => row.id === item.id);
    if (item.shape !== 'valid' && prior.shape === 'valid') {
      reasons.push({ code:'invalid_output', id:item.id, message:`${item.id} has a new ${item.shape} output.` });
    }
    const newPhrases = item.forbiddenPhrases.filter(phrase => !prior.forbiddenPhrases.includes(phrase));
    if (newPhrases.length) {
      reasons.push({ code:'forbidden_phrase', id:item.id, message:`${item.id} contains new prohibited text: ${newPhrases.join(', ')}.` });
    }
  }
  return { schemaVersion:1, caseCount:index.size, pairCount:groups.size, baseline, candidate, deltas,
    gate:{ passed:reasons.length === 0, maxDrop, reasons } };
}
