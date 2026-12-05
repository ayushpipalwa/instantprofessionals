const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'.',testMatch:'*.spec.cjs',timeout:45000,globalTimeout:300000,
 fullyParallel:false,workers:1,retries:0,reporter:'list',
 use:{browserName:'chromium',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[
  {name:'desktop',use:{viewport:{width:1440,height:900}}},
  {name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}},
  {name:'narrow-mobile',use:{viewport:{width:320,height:740},isMobile:true,hasTouch:true}}
 ]
});
