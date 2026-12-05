const {test}=require('node:test'),assert=require('node:assert/strict');
const {checkManifest,checkRedirect}=require('./check-release.cjs');
const names=['index.html','online-ca-services.html','services.html','assets/js/analytics.js','assets/js/enquiry-home.js','assets/js/enquiry.js','assets/css/homepage.min.css','assets/css/service-page-v3.css'];
test('reject stale commits and incomplete manifests',()=>{
 const manifest={sha:'expected',files:Object.fromEntries(names.map(n=>[n,'a'.repeat(64)]))};
 checkManifest(manifest,'expected');
 assert.throws(()=>checkManifest(manifest,'newer'));
 delete manifest.files['assets/js/analytics.js'];
 assert.throws(()=>checkManifest(manifest,'expected'));
});
test('redirect must actually redirect to the successful canonical homepage',()=>{
 const good={ok:true,redirected:true,url:'https://www.instantprofessionals.in/'};
 checkRedirect(good);
 for(const bad of [{ok:false},{redirected:false},{url:'http://www.instantprofessionals.in/'},{url:'https://instantprofessionals.in/'},{url:'https://www.instantprofessionals.in/404.html'}])
   assert.throws(()=>checkRedirect({...good,...bad}));
});
