import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { provisional, blank, parse, lock, score, questions, digest } from './ballot.mjs';
import { envelope, reveal } from './sealed.mjs';
test('early results remain provisional across exports until explicitly re-entered after cutoff',()=>{
  const b = lock(full());
  b.results[0]=1;
  b.entered[0]=questions[0].date;
  assert.equal(provisional(roundTrip(b),0),true);
  assert.equal(provisional(roundTrip({...b, entered:undefined}),0),true);
  b.entered[0]='2028-01-01';
  assert.equal(provisional(roundTrip(b),0),false);
});
const full = () => ({...blank(), picks:[0,100,40,50,20,73]});
const roundTrip = b => parse(JSON.stringify(b));
test('only complete, locked ballots open the matching edition', () => {
  assert.equal(createHash('sha256').update(envelope).digest('hex'), digest);
  assert.throws(() => reveal(blank()));
  assert.throws(() => lock(blank()));
  assert.throws(() => reveal(full()));
  const b = lock(full());
  assert.throws(() => lock(b));
  assert.deepEqual(roundTrip(b),b);
  const rows = reveal(b);
  assert.equal(rows.length,questions.length);
  assert.ok(rows.every(([p,r])=>Number.isInteger(p)&&p>=0&&p<=100&&r.length>45));
});
test('imports reject wrong editions, hidden gaps and premature results',()=>{
  assert.deepEqual(roundTrip(blank()),blank());
  for (const bad of [{edition:'x'},{picks:[]},{locked:'x'}, {results:[1,null,null,null,null,null]},
    ...[101,-1,1.5,'10',true].map(p=>({picks:[p,1,2,3,4,5]}))]) assert.throws(()=>roundTrip({...full(),...bad}));
  assert.throws(()=>roundTrip({...blank(),locked:new Date().toISOString()}));
});
test('Brier mean excludes voids and open questions and handles endpoints',()=>{
  const b=full();
  assert.equal(score(b.picks,b.results),null);
  assert.equal(score(b.picks,[0,1,null,null,null,null]),0);
  assert.equal(score(b.picks,[1,0,null,null,null,null]),1);
  assert.equal(score(b.picks,[0,1,1,'void',null,null]),0.12);
});
