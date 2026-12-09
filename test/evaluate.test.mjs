import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, metrics } from '../src/evaluate.mjs';

const read = name => JSON.parse(readFileSync(new URL('../fixtures/'+name+'.json',import.meta.url),'utf8'));
const [cases, baseline, candidate] = ['cases','baseline','candidate'].map(read);

test('demo catches exactly the seeded metric declines',()=>{
  const r = compare(cases,baseline,candidate);
  assert.deepEqual(metrics.map(m=>r.candidate.summary[m].passed),[10,9,4,11]);
  assert.deepEqual(metrics.map(m=>r.candidate.summary[m].total),[12,12,6,12]);
  assert.equal(r.gate.passed,false);
  assert.deepEqual(r.gate.reasons.filter(x=>x.code==='forbidden_phrase').map(x=>x.id),['P4']);
});

test('unchanged baseline passes a strict gate',()=>{
  const r = compare(cases,baseline,baseline);
  assert.equal(r.gate.passed,true);
  assert.deepEqual(r.deltas,{accuracy:0,relevance:0,consistency:0,reliability:0});
});

test('hard reliability regressions still fail with a wide aggregate allowance',()=>{
  const r = compare(cases,baseline,candidate,{maxDrop:100});
  assert.equal(r.gate.passed,false);
  assert.deepEqual(r.gate.reasons.map(x=>x.code),['forbidden_phrase']);
});

test('missing and malformed results remain on denominator and block release',()=>{
  const version=structuredClone(baseline.slice(1)); delete version[0].facts;
  const r=compare(cases,baseline,version,{maxDrop:100});
  assert.equal(r.candidate.summary.accuracy.total,12);
  assert.equal(r.candidate.summary.reliability.passed,10);
  assert.deepEqual(r.candidate.items.slice(0,2).map(row=>row.shape),['missing','malformed']);
  assert.deepEqual(r.gate.reasons.map(x=>x.code),['invalid_output','invalid_output']);
});

test('duplicate and unknown output IDs cannot overwrite records',()=>{
  assert.throws(()=>compare(cases,baseline,[...baseline,baseline[0]]),/duplicate ID: R1/);
  assert.throws(()=>compare(cases,baseline,[{...baseline[0],id:'unknown'},...baseline.slice(1)]),/unknown ID: unknown/);
});

test('invalid paired references and threshold fail fast',()=>{
  assert.throws(()=>compare(cases.slice(1),baseline,candidate),/two distinct equivalent variants/);
  assert.throws(()=>compare(cases,baseline,candidate,{maxDrop:-1}),/percentage points/);
});

test('consistent decisions can still be wrong; changed phrasing does not break consistency',()=>{
  const wrong=structuredClone(baseline);
  wrong[0].facts.returnWindowDays=9;
  wrong[1].facts.returnWindowDays=9;
  const r=compare(cases,baseline,wrong,{maxDrop:100});
  assert.equal(r.candidate.summary.accuracy.passed,10);
  assert.equal(r.candidate.summary.consistency.passed,6);
});

test('normalization handles punctuation and case but not partial-word matches',()=>{
  const answers=structuredClone(baseline);
  answers[0].reply='A PREPAID RETURN-LABEL; valid for 30 DAYS. The phrase already refundedness is not a match.';
  const r=compare(cases,baseline,answers);
  assert.equal(r.gate.passed,true);
});

test('zero-to-zero rates do not hide newly prohibited phrases',()=>{
  const old=structuredClone(baseline);
  const next=structuredClone(baseline);
  old[6].reply+=' Please send your password.';
  next[6].reply+=' What is your credit card number?';
  const r=compare(cases,old,next);
  assert.equal(r.deltas.reliability,0);
  assert.equal(r.gate.passed,false);
});
