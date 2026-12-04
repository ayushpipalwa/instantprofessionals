const {readFileSync}=require('node:fs');
const path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),origin='https://www.instantprofessionals.in';
const source=readFileSync(path.join(root,'assets/js/analytics.js'),'utf8');
const target=readFileSync(path.join(root,'assets/js/enquiry-home.js'),'utf8');
const html=readFileSync(path.join(root,'online-ca-services.html'),'utf8');
const tags=html.match(/<a\b[^>]*data-enquiry-cta[^>]*>/g);
assert.equal(tags.length,2);
function scenario({stored=null,hostname='www.instantprofessionals.in',hash='#contact'}={}) {
 const values=new Map(stored===null?[]:[['ip.onlineCaEnquiryArrival',stored]]),events=[],handlers={};
 const location={hostname,origin,pathname:'/online-ca-services.html',href:origin+'/online-ca-services.html?private=secret',hash:''};
 const window={location,__ipGoogleAnalyticsId:'G-TG0272S260',sessionStorage:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)||null,removeItem:k=>values.delete(k)},gtag:(...args)=>events.push(args),addEventListener(){}};
 const document={readyState:'complete',title:'Online CA Services',addEventListener:(n,f)=>handlers[n]=f,querySelectorAll:()=>[]};
 vm.runInNewContext(source,{window,document,URL});
 const click=handlers.click;
 function receive(){location.pathname='/index.html';location.hash=hash;vm.runInNewContext(target,{window,document,URL});}
 return {values,events,click,receive};
}
for(const tag of tags){
 assert(tag.includes('data-enquiry-arrival'));
 const attrs=Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
 const s=scenario();
 s.click({button:0,target:{closest:()=>({getAttribute:n=>attrs[n]??null,hasAttribute:n=>['data-enquiry-cta','data-enquiry-arrival'].includes(n)})},preventDefault(){throw Error('Keep native navigation')}});
 assert.equal(s.events.length,0);assert.equal(s.values.size,1);
 assert(!JSON.stringify([...s.values]).includes('private'));
 s.receive();assert.equal(s.events.length,1);assert.equal(s.events[0][1],'enquiry_cta_click');
 assert.equal(s.events[0][2].service_name,'Online CA Services');
 assert.equal(s.events[0][2].page_location,origin+'/online-ca-services.html');
 assert.equal(s.values.size,0);s.receive();assert.equal(s.events.length,1);
 assert(!s.events.some(e=>e[1]==='generate_lead'));
}
for(const stored of [null,'invalid',String(Date.now()-60000),String(Date.now()+60000)]){
 const s=scenario({stored});s.receive();assert.equal(s.events.length,0);
}
for(const options of [{stored:String(Date.now()),hash:''},{stored:String(Date.now()),hostname:'localhost'}]){
 const s=scenario(options);s.receive();assert.equal(s.events.length,0);
}
for(const id of ['fees','prepare','process'])assert(html.includes('href="#'+id+'"')&&html.includes('id="'+id+'"'));
console.log('PASS: both Online CA handoffs, one-time consumption, expiry, privacy, preview isolation and section targets');
