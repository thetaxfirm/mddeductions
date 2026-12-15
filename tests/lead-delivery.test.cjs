const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const source = fs.readFileSync(require.resolve('../api/lead.js'),'utf8');
const campaign={utm_source:'linkedin',utm_medium:'paid_social',utm_campaign:'md_deductions_20261208_14d',utm_content:'md_paid01'};
// All transport and environment state is isolated. No network calls or real credentials.
function harness(configured,fail=false){
 const logs=[],writes=[]; let connections=0;
 const fakeTls={connect(){
   connections++;
   const socket=new EventEmitter(); let index=0;
   socket.setTimeout=()=>{}; socket.destroy=()=>{};socket.end=()=>{};
   socket.write=(text)=>{writes.push(text);const code=[250,334,334,235,250,250,354,250][index++];if(code)setImmediate(()=>socket.emit('data',`${fail?550:code} local mock response\r\n`));};
   setImmediate(()=>socket.emit('data','220 local mock greeting\r\n'));return socket;
 }};
 const module={exports:{}};
 const context={module,exports:module.exports,Buffer,URLSearchParams,Date,Promise,console:{log:(...x)=>logs.push(x),error:(...x)=>logs.push(x),info:(...x)=>logs.push(x)},process:{env:configured === true ? {SMTP_USER:'sender@example.invalid',SMTP_PASS:'isolated-test',LEAD_TO_EMAIL:'receiver@example.invalid'} : configured || {}},require:(name)=>name==='tls'?fakeTls:require('../campaign-attribution.js')};
 vm.runInNewContext(source,context);
 return {logs,writes,get connections(){return connections;},call:async(body)=>{let status,payload;const res={setHeader(){},status(n){status=n;return this;},json(value){payload=value;return this;}};await module.exports({method:'POST',body},res);return {status,payload};}};
}
const body={name:'Isolated fixture',email:'fixture@example.invalid',income:'fixture value',message:'fixture message',campaign};
test('unconfigured SMTP is an error and never logs submitted contact or financial details',async()=>{
 const h=harness(false);const r=await h.call(body);assert.equal(r.status,503);assert.equal(r.payload.delivered,undefined);
 assert.doesNotMatch(JSON.stringify(h.logs),/fixture|income|message|example.invalid/);
});
test('only SMTP acceptance emits a campaign-only event; campaign reference reaches notification',async()=>{
 const h=harness(true);const r=await h.call(body);assert.equal(r.status,200);assert.equal(r.payload.delivered,true);
 const events=h.logs.filter(x=>x[0]==='[campaign_conversion]');assert.equal(events.length,1);
 assert.deepEqual(JSON.parse(events[0][1]),{event:'lead_notification_accepted',campaign});
 assert.doesNotMatch(JSON.stringify(h.logs),/fixture|income|example.invalid/);
 assert.match(h.writes.join(''),/md_paid01/);
});
test('SMTP rejection, invalid fields and bot honeypot never count as conversions',async()=>{
 const h=harness(true,true);assert.equal((await h.call(body)).status,502);
 assert.equal(h.logs.some(x=>x[0]==='[campaign_conversion]'),false);
 assert.doesNotMatch(JSON.stringify(h.logs),/fixture|example.invalid/);
 const h2=harness(false);assert.equal((await h2.call({...body,name:{bad:true}})).status,400);
 const bot=await h2.call({...body,company_website:'trap'});assert.equal(bot.payload.delivered,undefined);
 assert.equal(h2.logs.length,0);
});
test('unknown campaign values are omitted instead of becoming report dimensions',async()=>{
 const h=harness(true);await h.call({...body,campaign:{...campaign,utm_content:'someone@example.invalid'}});
 assert.equal(JSON.parse(h.logs.find(x=>x[0]==='[campaign_conversion]')[1]).campaign,null);
 assert.doesNotMatch(h.writes.join(''),/someone@example.invalid/);
});

for (const [label,env] of [['missing user',{SMTP_PASS:'isolated-test'}],['missing password',{SMTP_USER:'sender@example.invalid'}]]) {
 test(`partial SMTP configuration (${label}) fails before any connection or conversion`,async()=>{
  const h=harness(env);const r=await h.call(body);assert.equal(r.status,503);assert.equal(h.connections,0);
  assert.equal(h.logs.some(x=>x[0]==='[campaign_conversion]'),false);
  assert.doesNotMatch(JSON.stringify(h.logs),/fixture|example.invalid/);
 });
}

test('real frontend requires delivered true before resetting or claiming email acceptance',async()=>{
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 const block=html.split('/* ---------- lead form:')[1].split('*/')[1].split('})();')[0];
 for (const payload of [{ok:true},{ok:true,delivered:false},{ok:true,delivered:true}]) {
  let submit,reset=0;const button={disabled:false,firstChild:{nodeValue:'Send inquiry'}};
  const field={focus(){},addEventListener(){},setAttribute(){},removeAttribute(){},getAttribute(){return null;}};
  const form={company_website:{value:''},name:{...field,value:'Isolated fixture'},email:{...field,value:'fixture@example.invalid',checkValidity:()=>true},querySelector:()=>button,reset:()=>reset++,addEventListener:(_,fn)=>submit=fn};
  const msg={className:'',textContent:'',innerHTML:''};
  const context={$:(id)=>id==='leadForm'?form:msg,window:{},FormData:class{entries(){return [['name','Isolated fixture'],['email','fixture@example.invalid']];}},fetch:async()=>({ok:true,json:async()=>payload}),Object,JSON};
  vm.runInNewContext(block,context);submit({preventDefault(){}});await new Promise(setImmediate);
  assert.equal(reset,payload.delivered===true?1:0);
  assert.equal(msg.className,payload.delivered===true?'form-msg ok':'form-msg err');
  assert.equal(button.disabled,false);
 }
});
