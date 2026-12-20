// SPDX-License-Identifier: Apache-2.0
// Rebuild only the public cards. Exercise Knolo itself over stdio, including
// a control where a perfectly valid citation belongs to the wrong query.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { solve } from './countback.js';

const here = dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(join(tmpdir(),'countback-'));
const read = p => fs.readFileSync(p,'utf8');
const load = name => JSON.parse(read(resolve(here,name)));
const put = (path, data) => fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const bin = (pkg, name) => join(here,'node_modules','@knolo',pkg,'bin',name+'.mjs');
const box = bin('box','knolo-box');
const cli = bin('cli','knolo');
const conf = join(dir,'box.json');
const config = join(dir,'build','knolo-mcp.json');
const original = join(here,'countback.v5');
function run(script,...args) {
  return JSON.parse(execFileSync(process.execPath,[script,...args],
    {cwd:dir,encoding:'utf8',timeout:20000,stdio:['ignore','pipe','pipe']}));
}
function build() {
  const cards = load('playbook.json');
  assert.deepEqual(Object.keys(cards).sort(),['coupling','handoff','rounding','scope','witness']);
  fs.mkdirSync(join(dir,'cards'));
  for (const [name,text] of Object.entries(cards)) {
    fs.writeFileSync(join(dir,'cards',name+'.md'),text+'\n');
  }
  put(conf,{grokHome:dir,output:join(dir,'build'),agents:['box'],agentId:'box',
    sessionId:'countback',autoRebuild:false,scopes:{skills:{roots:[]},
    files:{roots:[join(dir,'cards')]},memory:{roots:[]},transcripts:{roots:[]}}});
  run(box,'build','--config',conf);
  const out = join(dir,'export');
  const result = run(box,'export','--config',conf,'--out',out,'--license','Apache-2.0');
  assert.equal(result.ok,true);
  assert.deepEqual(result.findings,[]);
  assert.equal(result.images.length,1);
  assert.equal(result.images[0].chunks,5);
  assert.deepEqual(fs.readFileSync(join(out,'files.v5')),fs.readFileSync(original));
  assert.deepEqual(load(join(dir,'build','policy.json')),load('policy.json'));
  const {sha256,stateRoot} = result.images[0];
  return {byteSha256:sha256,stateRoot};
}
async function search(queries) {
  const server = spawn(process.execPath,[bin('mcp','knolo-mcp'),'--config',config],
    {cwd:dir,stdio:['pipe','pipe','inherit']});
  const timer = setTimeout(()=>server.kill(),20000);
  const lines = createInterface({input:server.stdout,crlfDelay:Infinity});
  const output = lines[Symbol.asyncIterator]();
  const send = obj => server.stdin.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\n');
  let id = 0;
  async function rpc(method,params) {
    send({id:++id, method, params});
    for (;;) {
      const row = await output.next();
      assert(!row.done,'MCP ended without a reply');
      const msg = JSON.parse(row.value);
      if (msg.id !== id) continue;
      assert(!msg.error && !msg.result?.isError,JSON.stringify(msg));
      return msg.result;
    }
  }
  try {
    await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},
      clientInfo:{name:'countback',version:'1.0.0'}});
    send({method:'notifications/initialized'});
    const found = [];
    for (const query of queries) {
      const r = await rpc('tools/call',{name:'knolo_search', arguments:{query,limit:1}});
      const [hit] = r.structuredContent.hits;
      assert.equal(hit.match,'all');
      found.push(hit);
    }
    return found;
  } finally {
    clearTimeout(timer);
    lines.close();
    server.stdin.end();
    server.kill();
  }
}
function verify(path) {
  const checked = run(cli,'receipt','verify',path,'--pack',original);
  assert.equal(checked.ok,true);
  assert.equal(checked.integrity,'record-and-replay');
  assert.equal(checked.decision,'allow');
  const citation = run(cli,'receipt','cite',path,'--pack',original);
  return {checked,citation,bundle:load(path)};
}
// Call only on the returned objects of verify(). The application also requires
// the independently rerun playbook query, allowed object and returned byte span.
function bind(verified, pin, query, expectedHit) {
  const {bundle,citation} = verified;
  const r = bundle.receipt;
  assert.deepEqual(citation.pack,pin);
  assert.equal(r.query,query,'Wrong query for this explanation');
  assert.equal(r.match,'all');
  assert.equal(r.queryResult.planRoot,expectedHit.planRoot);
  assert.equal(r.queryResult.resultRoot,expectedHit.resultRoot);
  assert.deepEqual(r.returned,[{objectId:expectedHit.objectId,start:expectedHit.start,end:expectedHit.end}]);
}
try {
  const pin = build();
  console.log('Rebuilt the pinned V5 image, five cards, no export findings.');
  const query = 'hidden failures rounded reports';
  const [hit,other] = await search([query,'partition conclusions']);
  assert.ok(hit.excerpt.includes(load('playbook.json').witness));
  assert.ok(other.excerpt.includes(load('playbook.json').coupling));
  const shipped = verify(join(here,'receipt.json'));
  assert.deepEqual(shipped.checked,load('verification.json'));
  assert.deepEqual(shipped.citation,load('citation.json'));
  bind(shipped,pin,query,hit);
  const exportHit = entry => {
    const file = join(dir,entry.receiptId+'.json');
    run(cli,'receipt','export',entry.receiptId,'--config',config,'--out',file);
    return verify(file);
  };
  const a = exportHit(hit);
  const b = exportHit(other);
  bind(a,pin,query,hit);
  console.log('Shipped receipt and fresh MCP retrieval agree on the exact returned card.');
  assert.throws(()=>bind(b,pin,query,hit), /Wrong query/);
  console.log('Valid citation for a different card verified, then rejected for this explanation.');
  const report = load('report.json');
  const {min,max} = solve(report);
  assert.deepEqual(min.counts,['201','0','0']);
  assert.deepEqual(max.counts,['200','1','0']);
  console.log(JSON.stringify({report,min,max,method:shipped.citation.bundleSha256},null,2));
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
