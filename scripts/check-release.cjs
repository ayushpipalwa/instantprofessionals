const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const base='https://www.instantprofessionals.in';
function checkManifest(manifest,sha) {
  assert.equal(manifest.sha,sha,'Production is not the expected commit');
  for(const file of ['index.html','online-ca-services.html','services.html','assets/js/analytics.js','assets/js/enquiry-home.js','assets/js/enquiry.js','assets/css/homepage.min.css','assets/css/service-page-v3.css'])
    assert.match(manifest.files?.[file]||'',/^[a-f0-9]{64}$/,'Missing file hash: '+file);
}
function checkRedirect(response) {
  assert(response.ok,'Redirect destination must succeed');
  assert(response.redirected,'Noncanonical URL must redirect');
  assert.equal(response.url,base+'/','Redirect must end at canonical HTTPS homepage');
}
async function main(){
  const root=join(__dirname,'..');
  const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  let manifest,lastError;
  for(let attempt=0;attempt<12;attempt++){
    try {
      const response=await fetch(base+'/release.json?release='+sha,{signal:AbortSignal.timeout(20000),cache:'no-store'});
      assert(response.ok,'Release manifest unavailable');
      manifest=await response.json();checkManifest(manifest,sha);lastError=null;break;
    }catch(error){lastError=error;if(attempt<11)await new Promise(resolve=>setTimeout(resolve,5000));}
  }
  if(lastError)throw lastError;
  for(const [file,expected] of Object.entries(manifest.files)){
    assert(!file.includes('..')&&!file.startsWith('/'),'Invalid manifest path');
    const sourceHash=createHash('sha256').update(readFileSync(join(root,'_site',file))).digest('hex');
    assert.equal(expected,sourceHash,'Manifest differs from independently rebuilt site: '+file);
    const response=await fetch(base+'/'+file+'?release='+sha,{signal:AbortSignal.timeout(20000),cache:'no-store'});
    assert(response.ok,'Missing live file: '+file);
    assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'),expected,'Stale or different live file: '+file);
  }
  for(const url of ['http://instantprofessionals.in/','https://instantprofessionals.in/','http://www.instantprofessionals.in/'])
    checkRedirect(await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'follow'}));
  console.log('PASS: expected deployed commit, 8 source-matched live files and 3 canonical redirects');
}
module.exports={checkManifest,checkRedirect};
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
