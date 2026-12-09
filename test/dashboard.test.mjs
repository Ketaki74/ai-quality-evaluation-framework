import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { compare } from '../src/evaluate.mjs';

// Minimal DOM contract used to exercise the generated view without fetching
// a browser or test framework. Actual layout is covered by verify_dashboard.py.
class Element {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.textContent = '';
    this.value = '';
    this.className = '';
    this.classList = { toggle: (cls, enabled) => { if (enabled) this.className += ' ' + cls; } };
    this.events = new Map();
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; }
  addEventListener(event, callback) { this.events.set(event, callback); }
  dispatch(event) { this.events.get(event)?.(); }
}
const read = p => readFileSync(new URL('../'+p,import.meta.url), 'utf8');
test('the dashboard renders metrics, filters, evidence and its empty state',()=>{
  const html = read('src/dashboard.html');
  const records = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Element('bound')]));
  const get = id=>records.get(id);
  const datasets = ['cases','baseline','candidate'].map(name=>JSON.parse(read('fixtures/'+name+'.json')));
  get('evaluation-report').textContent = JSON.stringify(compare(...datasets));
  const source = html.match(/<script>([^]*?)<\/script>/)[1];
  runInNewContext(source,{document:{getElementById:get,createElement:tag=>new Element(tag)}});
  assert.equal(get('metrics').children.length,4);
  assert.equal(get('gate').textContent,'Blocked');
  assert.equal(get('count').textContent,'12 of 12 cases');
  get('result').value='regressed'; get('result').dispatch('change');
  assert.equal(get('count').textContent,'5 of 12 cases');
  get('segment').value='Payments'; get('segment').dispatch('change');
  assert.equal(get('count').textContent,'2 of 12 cases');
  get('search').value='both charges posted'; get('search').dispatch('input');
  assert.equal(get('count').textContent,'1 of 12 cases');
  const [row] = get('rows').children;
  assert.equal(row.children[0].textContent,'P4');
  const details = row.children.at(-1).children[0];
  assert.equal(details.tagName,'details');
  assert.equal(details.children[0].textContent,'Inspect P4');
  assert(details.children[1].children.some(field=>
    field.children[0].textContent==='Prohibited matches'&&field.children[1].textContent==='credit card number'));
  get('search').value='not a fixture'; get('search').dispatch('input');
  assert.equal(get('count').textContent,'0 of 12 cases');
  assert.match(get('rows').children[0].children[0].textContent,/No matching cases/);
});
