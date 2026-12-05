const {test,expect}=require('@playwright/test');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const origin='https://www.instantprofessionals.in';
const landing=origin+'/online-ca-services.html';
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.ico':'image/x-icon'};
test.beforeEach(async({context})=>{
  // Keep production hostname for real tracking guards. CI must never submit
  // forms or send synthetic page views/clicks into the production GA4 property.
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(/(^|\.)(google-analytics\.com|googletagmanager\.com|doubleclick\.net)$/.test(url.hostname) ||
       url.hostname==='script.google.com' || url.hostname==='script.googleusercontent.com')
      return route.abort();
    if(url.origin===origin && process.env.SITE_DIR){
      const root=path.resolve(process.env.SITE_DIR);
      const filename=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
      if(!filename.startsWith(root+path.sep))return route.fulfill({status:403,body:''});
      try{return await route.fulfill({status:200,contentType:types[path.extname(filename)]||'application/octet-stream',body:await readFile(filename)});}
      catch{return route.fulfill({status:404,body:'Missing candidate file'});}
    }
    return route.continue();
  });
});
async function sectionVisible(page,id){
  await expect.poll(async()=>page.locator('#'+id).evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.top>=0 && r.top<innerHeight-40;
  })).toBe(true);
}
async function noOverflow(page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function events(page){
  return page.evaluate(()=>Array.from(window.dataLayer||[]).filter(e=>e[0]==='event').map(e=>({name:e[1],service:e[2]?.service_name})));
}
test('primary navigation and all guide shortcuts work',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(landing);await noOverflow(page);
  for(const name of ['Home','All services','Contact']){
    const link=page.locator('.ip-header .ip-nav').getByRole('link',{name,exact:true});
    await expect(link).toBeVisible();
    const box=await link.boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);
    await link.click();
    const target=name==='Home'?'/index.html':name==='All services'?'/services.html':'/index.html#contact';
    await expect(page).toHaveURL(origin+target);
    if(name==='Contact')await sectionVisible(page,'contact');
    await page.goto(landing);
  }
  for(const [name,id] of [['Compare fees and scope','fees'],['Prepare for consultation','prepare'],['Engagement process','process']]){
    await page.getByRole('link',{name,exact:true}).click();
    await expect(page).toHaveURL(landing+'#'+id);
    await sectionVisible(page,id);
  }
  await noOverflow(page);expect(errors).toEqual([]);
});
test('both same-tab enquiries emit one correctly named click, never a lead',async({page})=>{
  for(const index of [0,1]){
    await page.goto(landing);
    await page.getByRole('link',{name:'Start an enquiry',exact:true}).nth(index).click();
    await expect(page).toHaveURL(origin+'/index.html#contact');
    await sectionVisible(page,'contact');
    await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service:'Online CA Services'});
    const captured=await events(page);
    expect(captured.filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'Online CA Services'}]);
    expect(captured.some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
    await page.reload();
    await sectionVisible(page,'contact');
    expect((await events(page)).some(e=>['enquiry_cta_click','generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  }
});
test('fresh homepage enquiry scrolls and keeps General enquiry semantics',async({page})=>{
  await page.goto(origin+'/');
  await page.getByRole('link',{name:'Discuss your requirement',exact:false}).click();
  await sectionVisible(page,'contact');
  await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service:'General enquiry'});
  expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  await noOverflow(page);
});

test('all four directory enquiries retain General enquiry attribution',async({page})=>{
  for(const name of ['Start an enquiry','Ask us to identify it','Describe the situation','Request a scope review']){
    await page.goto(origin+'/services.html');
    const link=page.getByRole('link',{name,exact:false});
    if(name==='Describe the situation')await page.getByRole('searchbox').fill('no-matching-service-qa');
    if(name==='Start an enquiry'&&!await link.isVisible())await page.getByRole('button',{name:'Menu',exact:true}).click();
    await link.click();
    await expect(page).toHaveURL(origin+'/index.html#contact');
    await sectionVisible(page,'contact');
    await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service:'General enquiry'});
    const captured=await events(page);
    expect(captured.filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'General enquiry'}]);
    expect(captured.some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
    expect(await page.evaluate(()=>Array.from(window.dataLayer||[]).find(e=>e[1]==='enquiry_cta_click')[2].page_location)).toBe(origin+'/services.html');
    await page.reload();await sectionVisible(page,'contact');
    expect((await events(page)).some(e=>['enquiry_cta_click','generate_lead'].includes(e.name))).toBe(false);
  }
});

const breadcrumbPages=['services.html','din-application-documents-process.html','llp-name-change-procedure.html','trademark-watch-service-cost.html'];
test('directory and guide breadcrumbs match structured data and canonical URLs',async({page})=>{
  for(const filename of breadcrumbPages){
    await page.goto(origin+'/'+filename);
    const trail=page.getByRole('navigation',{name:'Breadcrumb',exact:true});
    await expect(trail).toBeVisible();
    const data=await page.evaluate(()=>{
      const graphs=Array.from(document.querySelectorAll('script[type="application/ld+json"]')).flatMap(el=>{
        const d=JSON.parse(el.textContent);return d['@graph']||[d];
      });
      const trail=document.querySelector('nav[aria-label="Breadcrumb"]');
      return {
        schemas:graphs.filter(d=>d['@type']==='BreadcrumbList'),
        links:Array.from(trail.querySelectorAll('a')).map(a=>({name:a.textContent.trim(),item:new URL(a.href).pathname==='/index.html'?a.origin+'/':a.href})),
        current:trail.querySelector('[aria-current="page"]').textContent.trim(),
        canonical:document.querySelector('link[rel="canonical"]').href
      };
    });
    expect(data.schemas).toHaveLength(1);
    const items=data.schemas[0].itemListElement;
    expect(items.map(i=>i.position)).toEqual(items.map((_,i)=>i+1));
    expect(items.slice(0,-1).map(({name,item})=>({name,item}))).toEqual(data.links);
    expect(items.at(-1).name).toBe(data.current);
    expect(items.at(-1).item).toBe(data.canonical);
    await noOverflow(page);
    await trail.getByRole('link',{name:'Instant Professionals',exact:true}).click();
    await expect(page).toHaveURL(origin+'/index.html');
  }
});
for(const [filename,service,destination] of [
  ['din-application-documents-process.html','DIN Application','din-application.html'],
  ['llp-name-change-procedure.html','LLP Name Change','llp-name-change.html'],
  ['trademark-watch-service-cost.html','Trademark Watch Service','trademark-watch-service.html']
]){
  test(filename+' retains enquiry tracking after breadcrumb changes',async({page})=>{
    await page.goto(origin+'/'+filename);
    await page.getByRole('link',{name:'Discuss '+service,exact:true}).click();
    await expect(page).toHaveURL(origin+'/'+destination+'#enquiry-title');
    await sectionVisible(page,'enquiry-title');
    await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service});
    const captured=await events(page);
    expect(captured.filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service}]);
    expect(captured.some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  });
}
