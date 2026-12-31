import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
const data = 'src/data/previously/episodes.json';
test('every 2026 episode has a stable distinct fragment and verifiable public sources', () => {
  assert.ok(existsSync(data), 'season data missing');
  const episodes = JSON.parse(readFileSync(data,'utf8'));
  assert.equal(new Set(episodes.map(e => e.slug)).size, 6);
  assert.equal(episodes.length, 6);
  for (const e of episodes) {
    assert.match(e.slug, /^[a-z][a-z-]+$/);
    assert.ok(e.sources.length && e.note);
    for (const [,url] of e.sources) {
      assert.match(url, /^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/);
      const base = 'src/pages'+url.slice(0,-1);
      assert.ok([base+'.astro',base+'/index.astro','src/content'+url.slice(0,-1).replace('/golf/venues/', '/golf-venues/')+'.md','src/content'+url.slice(0,-1)+'.mdx'].some(existsSync),url);
    }
    if (e.quote) {
      const path = e.sources[e.credit][1].slice(0,-1);
      const file = ['src/pages'+path+'/index.astro','src/content'+path+'.md','src/content'+path+'.mdx'].find(existsSync);
      assert.ok(readFileSync(file,'utf8').replace(/\s+/g,' ').includes(e.quote),e.quote);
    }
  }
});


test('static season includes episode targets, postcredits and a public canonical URL', async () => {
  const file = 'src/pages/previously.astro';
  assert.ok(existsSync(file), 'page missing');
  const src = readFileSync(file,'utf8');
  const {transform} = await import('@astrojs/compiler');
  const {diagnostics} = await transform(src,{filename:file});
  assert.deepEqual(diagnostics.filter(d=>d.severity===1), []);
  assert.ok(src.includes('href="https://www.dandenney.com/previously/"'));
  assert.doesNotMatch(src,/noindex/);
  for(const route of ['/predictions/', '/abandoned/']) assert.ok(src.includes(`href="${route}"`));
  assert.match(src,/id=\{episode.slug\}/);
  assert.match(src,/article:target/);
  assert.match(src,/prefers-reduced-motion/);
});
