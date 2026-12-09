import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const base = mkdtempSync(join(tmpdir(),'aqel-demo-'));
try {
  function run(args, expected) {
    const {status, stdout, stderr} = spawnSync(process.execPath,['src/cli.mjs',...args],{encoding:'utf8'});
    assert.equal(status,expected,stdout+'\n'+stderr);
  }
  const bad = join(base,'blocked');
  run(['--out',bad,'--gate'],1);
  assert.equal(JSON.parse(readFileSync(join(bad,'report.json'),'utf8')).gate.passed,false);
  assert.match(readFileSync(join(bad,'report.md'),'utf8'), /Regression gate: FAIL/);
  assert.match(readFileSync(join(bad,'index.html'),'utf8'), /Case explorer/);
  const good = join(base,'passed');
  run(['--out',good,'--gate','--candidate','fixtures/baseline.json'],0);
  assert.equal(JSON.parse(readFileSync(join(good,'report.json'),'utf8')).gate.passed,true);
  run(['--out',join(base,'invalid'),'--max-drop','-1'],2);

  const encoded = join(base,'encoded');
  const untrusted = JSON.parse(readFileSync('fixtures/baseline.json','utf8'));
  const poison='<'+ '/script><script>window.injected = true</script>';
  untrusted[0].reply += ' '+poison;
  const response = join(base,'untrusted.json');
  writeFileSync(response,JSON.stringify(untrusted));
  run(['--out',encoded,'--candidate',response],0);
  const html = readFileSync(join(encoded,'index.html'),'utf8');
  assert(!html.includes(poison));
  const embedded = html.match(/<script type="application\/json" id="evaluation-report">([^]*?)<\/script>/)[1];
  assert(JSON.parse(embedded).candidate.items[0].reply.includes(poison));
  console.log('CLI smoke passed: regression, clean baseline, invalid configuration, escaped dashboard payload.');
} finally {
  rmSync(base,{recursive:true,force:true});
}
