const {readFileSync}=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),origin='https://www.instantprofessionals.in';
let source=readFileSync(path.join(root,'assets/js/enquiry.js'),'utf8');
source=source.replace(/\}\)\(\);\s*$/,'window.testBind=bindAnalyticsLinks;})();');
const target=readFileSync(path.join(root,'assets/js/enquiry-home.js'),'utf8');
const html=readFileSync(path.join(root,'services.html'),'utf8');
const tags=[...html.matchAll(/<a\b[^>]*href="index.html#contact"[^>]*>/g)].map(x=>x[0]);
assert.equal(tags.length,4);
function scenario({stored=null,hostname='www.instantprofessionals.in',hash='#contact',blocked=false}={}){
 const values=new Map(stored===null?[]:[['ip.directoryEnquiryArrival',stored]]),events=[],timers=[],navigations=[],handlers={};
 const location={hostname,origin,pathname:'/services.html',href:origin+'/services.html?private=secret',hash:'',assign:url=>navigations.push(url)};
 const window={location,__ipGoogleAnalyticsId:'G-TG0272S260',gtag:(...args)=>events.push(args),setTimeout:fn=>timers.push(fn),
 sessionStorage:{setItem:(k,v)=>{if(blocked)throw Error('blocked');values.set(k,v)},getItem:k=>values.get(k)||null,removeItem:k=>values.delete(k)}};
 const document={readyState:'loading',addEventListener:(n,f)=>handlers[n]=f,querySelectorAll:()=>[]};
 vm.runInNewContext(source,{window,document,URL});window.testBind();
 const click=handlers.click;
 function receive(){location.pathname='/index.html';location.hash=hash;document.readyState='complete';vm.runInNewContext(target,{window,document,URL});}
 return{values,events,timers,navigations,click,receive};
}
function link(tag){const attrs=Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));return{getAttribute:n=>attrs[n]??null,hasAttribute:n=>tag.includes(n)};}
function click(s,tag,extra={}){s.click({button:0,target:{closest:()=>link(tag)},preventDefault(){throw Error('Native navigation required')},...extra});}
for(const tag of tags){
 assert(tag.includes('data-enquiry-cta')&&tag.includes('data-directory-arrival')&&tag.includes('data-service="General enquiry"'));
 const s=scenario();click(s,tag);assert.equal(s.events.length,0);assert.equal(s.values.size,1);
 assert(!JSON.stringify([...s.values]).includes('private'));
 s.receive();assert.equal(s.events.length,1);assert.equal(s.events[0][1],'enquiry_cta_click');
 assert.equal(s.events[0][2].service_name,'General enquiry');assert.equal(s.events[0][2].page_location,origin+'/services.html');
 s.receive();assert.equal(s.events.length,1);assert(!s.events.some(e=>e[1]==='generate_lead'));
}
for(const stored of [null,'invalid',String(Date.now()-60000),String(Date.now()+60000)]){
 const s=scenario({stored});s.receive();assert.equal(s.events.length,0);
}
for(const options of [{stored:String(Date.now()),hash:''},{stored:String(Date.now()),hostname:'localhost'}]){
 const s=scenario(options);s.receive();assert.equal(s.events.length,0);
}
for(const modifier of ['ctrlKey','metaKey','shiftKey','altKey']){
 const s=scenario();click(s,tags[0],{[modifier]:true});assert.equal(s.values.size,0);assert.equal(s.events[0][1],'enquiry_cta_click');
}
{
 const s=scenario();click(s,tags[0],{defaultPrevented:true});assert.equal(s.values.size,0);assert.equal(s.events.length,0);
}
{
 const s=scenario({blocked:true});let prevented=false;click(s,tags[0],{preventDefault(){prevented=true}});
 assert(prevented);assert.equal(s.events.length,1);assert.equal(s.values.size,0);
 s.events[0][2].event_callback();s.timers[0]();assert.deepEqual(s.navigations,[origin+'/index.html#contact']);
}
assert(html.includes('enquiry.js?v=20261205-directory-arrival'));
assert(readFileSync(path.join(root,'index.html'),'utf8').includes('enquiry-home.js?v=20261205-directory-arrival'));
console.log('PASS: all four directory enquiries, single arrival, privacy, expiry, preview isolation, modifiers, storage fallback and cache versions');
