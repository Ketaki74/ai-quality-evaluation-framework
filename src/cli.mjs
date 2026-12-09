import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { compare, metrics } from './evaluate.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const percent = n => (n * 100).toFixed(1) + '%';
const delta = n => (n > 0 ? '+' : '') + n.toFixed(1) + ' pp';
const title = s => s[0].toUpperCase()+s.slice(1);
const defaultFile = name => resolve(root, 'fixtures', name + '.json');
const help = `Usage: node src/cli.mjs [--cases PATH] [--baseline PATH] [--candidate PATH]
                       [--out DIR] [--max-drop PP] [--gate]
Compare recorded support replies. Fixture defaults are synthetic.
--gate  Exit 1 for a quality regression after writing all outputs.
Configuration / input errors exit 2. Default allowed drop is 0 percentage points.`;

function markdown(r) {
  const quality = metrics.map(m => {
    const a = r.baseline.summary[m], b = r.candidate.summary[m];
    return `| ${title(m)} | ${a.passed}/${a.total} (${percent(a.rate)}) | ${b.passed}/${b.total} (${percent(b.rate)}) | ${delta(r.deltas[m])} |`;
  });
  const result = r.gate.passed ? 'PASS' : 'FAIL';
  const regressed = r.candidate.items.filter((row,i) => metrics.some(m => r.baseline.items[i][m] && !row[m]));
  return ['# Support Reply Evaluation', '', `**Regression gate: ${result}** · ${r.caseCount} cases · ${r.pairCount} paraphrase pairs`, '',
    '| Metric | Baseline | Candidate | Change |','|---|---:|---:|---:|',...quality,'', '## Gate findings','',
    ...(r.gate.reasons.length ? r.gate.reasons.map(x=>'- '+x.message) : ['No blocked regressions.']),
    '', '## Cases with a regressed check','',
    ...(regressed.length ? regressed.map(row=>`- **${row.id}** (${row.segment}): ${metrics.filter(m=>r.baseline.items.find(a=>a.id===row.id)[m]&&!row[m]).join(', ')}`) : ['None.']),
    '', 'Automated checks are deterministic proxies. Human review is required for tone, semantic equivalence, and policy caveats.',''].join('\n');
}

try {
  const {values} = parseArgs({options: {
    cases:{type:'string'}, baseline:{type:'string'}, candidate:{type:'string'},
    out:{type:'string', default:'out'}, 'max-drop':{type:'string', default:'0'}, gate:{type:'boolean'}, help:{type:'boolean',short:'h'}
  }});
  if (values.help) console.log(help);
  else {
    if (!values['max-drop'].trim()) throw new Error('Maximum drop cannot be empty.');
    const [cases, baseline, candidate] = await Promise.all(['cases','baseline','candidate'].map(async name =>
      JSON.parse(await readFile(values[name] ?? defaultFile(name), 'utf8'))));
    const report = compare(cases, baseline, candidate, {maxDrop:Number(values['max-drop'])});
    const out = resolve(values.out);
    await mkdir(out,{recursive:true});
    const source = await readFile(resolve(root,'src','dashboard.html'),'utf8');
    // Escape HTML-sensitive characters so an evaluated reply cannot break the JSON script element.
    const safeJson = JSON.stringify(report).replace(/[<>&]/g, c => ({'<':'\\u003c','>':'\\u003e','&':'\\u0026'}[c]));
    const dashboard = source.replace('/*__REPORT_JSON__*/', () => safeJson);
    await Promise.all([
      writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n'),
      writeFile(resolve(out,'report.md'),markdown(report)),
      writeFile(resolve(out,'index.html'),dashboard)
    ]);
    console.log(`Gate ${report.gate.passed?'PASS':'FAIL'} · ${report.caseCount} cases / ${report.pairCount} pairs · ${out}`);
    if (values.gate && !report.gate.passed) process.exitCode = 1;
  }
} catch (error) {
  console.error('Evaluation error: '+error.message);
  process.exitCode = 2;
}
