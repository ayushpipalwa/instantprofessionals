const {test,expect}=require('@playwright/test');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const origin='https://www.instantprofessionals.in';
const landing=origin+'/online-ca-services.html';
const types={'.xml':'application/xml','.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.ico':'image/x-icon'};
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
      catch{
        if(request.isNavigationRequest())return route.fulfill({status:404,contentType:'text/html',body:await readFile(path.join(root,'404.html'))});
        return route.fulfill({status:404,body:'Missing candidate file'});
      }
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

test('missing nested pages retain 404 status and offer working recovery routes',async({page})=>{
  const missing=origin+'/qa-missing-page-check/nested-not-found.html';
  const response=await page.goto(missing);
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain('noindex');
  await expect(page.locator('meta[http-equiv="refresh"]')).toHaveCount(0);
  const logo=page.getByRole('img',{name:'Instant Professionals logo',exact:true});
  expect(await logo.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
  expect(await page.evaluate(()=>Array.from(document.styleSheets).some(s=>s.href&&s.href.includes('/assets/css/service-page-v3.css')))).toBe(true);
  await page.evaluate(()=>document.fonts.ready);
  const contact=page.getByRole('link',{name:'Contact Instant Professionals on WhatsApp',exact:true});
  await expect(contact).toBeVisible();
  expect((await contact.getAttribute('href')).startsWith('https://wa.me/918209785294')).toBe(true);
  for(const selector of ['.ip-whatsapp .bi-whatsapp','.ip-nav-toggle .bi-list']){
    const icon=page.locator(selector);
    expect(await icon.evaluate(el=>{
      const style=getComputedStyle(el,'::before');
      return style.content!=='none' && style.content!=='normal' &&
        style.fontFamily.includes('bootstrap-icons') && document.fonts.check('16px bootstrap-icons');
    })).toBe(true);
  }
  await noOverflow(page);
  await page.getByRole('link',{name:'Browse all services',exact:true}).click();
  await expect(page).toHaveURL(origin+'/services.html');
  await page.getByRole('searchbox').fill('GST');
  await expect(page.locator('a[data-service-link][href="gst-registration.html"]')).toBeVisible();
  await page.getByRole('link',{name:'Ask us to identify it',exact:true}).click();
  await expect(page).toHaveURL(origin+'/index.html#contact');
  await sectionVisible(page,'contact');
  await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service:'General enquiry'});
  expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  await page.goto(missing);
  await page.getByRole('link',{name:'Return to the homepage',exact:true}).click();
  await expect(page).toHaveURL(origin+'/index.html');
});
test('missing-page recovery works without JavaScript',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false});
  const page=await context.newPage();
  // Candidate files are routed by the standard test context; production verifies
  // the real server fallback. Use the staged page only in the candidate run.
  if(process.env.SITE_DIR){
    await page.route(origin+'/**',async route=>{
      const u=new URL(route.request().url()),root=path.resolve(process.env.SITE_DIR);
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      try{return route.fulfill({status:200,contentType:types[path.extname(file)]||'application/octet-stream',body:await readFile(file)});}
      catch{return route.fulfill({status:404,contentType:'text/html',body:await readFile(path.join(root,'404.html'))});}
    });
  }
  await page.goto(origin+'/qa-missing-page-check/no-script.html');
  await page.getByRole('link',{name:'Browse all services',exact:true}).click();
  await expect(page).toHaveURL(origin+'/services.html');
  await expect(page.locator('a[data-service-link][href="gst-registration.html"]')).toBeVisible();
  await context.close();
});

test('legacy sitemap delegates to the complete primary sitemap',async({page})=>{
  const response=await page.goto(origin+'/seo-sitemap.xml');
  expect(response.status()).toBe(200);
  const xml=await response.text();
  const pointer=await page.evaluate(text=>{
    const doc=new DOMParser().parseFromString(text,'application/xml');
    return {root:doc.documentElement.localName,namespace:doc.documentElement.namespaceURI,
      urls:Array.from(doc.getElementsByTagName('loc')).map(e=>e.textContent),
      dates:doc.getElementsByTagName('lastmod').length};
  },xml);
  expect(pointer).toEqual({root:'sitemapindex',namespace:'http://www.sitemaps.org/schemas/sitemap/0.9',urls:[origin+'/sitemap.xml'],dates:0});
  const primary=await page.goto(pointer.urls[0]);
  expect(primary.status()).toBe(200);
  const data=await page.evaluate(text=>{
    const doc=new DOMParser().parseFromString(text,'application/xml');
    return {root:doc.documentElement.localName,urls:Array.from(doc.getElementsByTagName('loc')).map(e=>e.textContent)};
  },await primary.text());
  expect(data.root).toBe('urlset');
  expect(data.urls).toContain(origin+'/');
  expect(data.urls).toContain(origin+'/services.html');
  expect(data.urls.length).toBe(new Set(data.urls).size);
  expect(data.urls.every(url=>url.startsWith(origin+'/')&&!url.endsWith('.xml'))).toBe(true);
});

for(const [filename,service] of [
  ['tds-returns.html','TDS Return Filing'],
  ['tds-return-revision.html','TDS Return Revision'],
  ['pf-returns.html','PF Returns and Compliance'],
  ['esi-returns.html','ESI Returns and Compliance'],
  ['llp-annual-filing.html','LLP Annual Filing'],
  ['opc-annual-filing.html','OPC Annual Filing'],
  ['epf-registration.html','EPF Registration'],
  ['esic-registration.html','ESIC Registration'],
  ['digital-signature-certificate.html','Digital Signature Certificate'],
  ['iec-registration.html','IEC Registration'],
  ['udyam-registration.html','Udyam MSME Registration'],
  ['copyright-application.html','Copyright Application'],
  ['patent-registration.html','Patent Application Support'],
  ['appointment-of-auditor.html','Appointment of Auditor'],
  ['commencement-of-business.html','Commencement of Business Filing'],
  ['add-a-director.html','Add a Director'],
  ['change-registered-office.html','Change of Registered Office'],
  ['director-resignation-removal.html','Director Resignation or Removal'],
  ['change-din-particulars.html','Change in DIN Particulars'],
  ['din-surrender.html','DIN Surrender'],
  ['increase-authorised-capital.html','Increase Authorised Share Capital'],
  ['din-application.html','DIN Application'],
  ['moa-aoa-amendment.html','MOA and AOA Amendment'],
  ['company-name-change.html','Company Name Change'],
  ['share-transfer-transmission.html','Share Transfer and Transmission'],
  ['llp-name-change.html','LLP Name Change'],
  ['llp-strike-off.html','LLP Strike Off'],
  ['company-strike-off.html','Company Strike Off'],
  ['gst-cancellation.html','GST Registration Cancellation'],
  ['gst-lut.html','GST Letter of Undertaking (LUT)'],
  ['gst-registration-amendment.html','GST Registration Amendment'],
  ['tan-application.html','TAN Application'],
  ['dir-3-kyc.html','DIR-3 KYC'],
  ['trademark-objection-reply.html','Trademark Objection Reply'],
  ['trademark-renewal.html','Trademark Renewal'],
  ['trademark-opposition.html','Trademark Opposition'],
  ['trademark-rectification.html','Trademark Rectification'],
  ['trademark-assignment.html','Trademark Assignment'],
  ['trademark-watch-service.html','Trademark Watch Service'],
  ['trademark-withdrawal.html','Trademark Withdrawal'],
  ['international-trademark-registration.html','International Trademark Registration']
]){
  test(filename+' loads compact icons and preserves both enquiries',async({page})=>{
    const requests=[];page.on('request',r=>requests.push(r.url()));
    await page.goto(origin+'/'+filename);
    await page.evaluate(()=>document.fonts.ready);
    if (filename==='gst-registration-amendment.html'||filename==='gst-lut.html'){
      const description=await page.locator('meta[name="description"]').getAttribute('content');
      for(const price of filename==='gst-lut.html'?['₹2,600']:['₹700','₹1,900']){
        expect(description).toContain(price);
        await expect(page.locator('.ip-price-head strong',{hasText:price})).toHaveCount(1);
      }
    }
    if(filename==='gst-cancellation.html')
      await expect(page.getByText('GST registration amendment fees and documents',{exact:true})).toHaveAttribute('href','gst-registration-amendment.html');
    if(filename.includes('trademark') && filename!=='trademark-objection-reply.html'){
      const fee=await page.locator('.ip-price-head strong').first().innerText();
      expect(fee).toMatch(/^₹[\d,]+$/);
      for(const selector of ['meta[name="description"]','meta[property="og:description"]','meta[name="twitter:description"]']){
        expect(await page.locator(selector).getAttribute('content')).toContain(fee);
      }
      if(filename==='trademark-watch-service.html')
        await expect(page.getByText('trademark opposition fees by stage',{exact:true})).toHaveAttribute('href','trademark-opposition.html');
    }
    const icons=await page.locator('[class*="bi-"]').evaluateAll(elements=>elements.map(el=>{
      const style=getComputedStyle(el,'::before');
      return {content:style.content,font:style.fontFamily};
    }));
    expect(icons.length).toBeGreaterThan(0);
    expect(icons.every(i=>i.content!=='none'&&i.content!=='normal'&&i.font.includes('bootstrap-icons'))).toBe(true);
    expect(requests.some(url=>url.includes('bootstrap-icons-services.woff2'))).toBe(true);
    expect(requests.some(url=>/bootstrap-icons\.woff2?([?]|$)/.test(url))).toBe(false);
    await noOverflow(page);
    const ctas=page.locator('a[data-enquiry-cta]');
    await expect(ctas).toHaveCount(2);
    for(const index of [0,1]){
      if(index)await page.reload();
      await ctas.nth(index).click();
      await sectionVisible(page,'enquiry-title');
      await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service});
      const captured=await events(page);
      expect(captured.filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service}]);
      expect(captured.some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
    }
  });
}

test('ROC service and format guide preserve scope, shortcuts and enquiry attribution',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const service=origin+'/roc-search-report.html',guide=origin+'/roc-search-report-fees-format.html';
  await page.goto(service);
  await expect(page).toHaveTitle('ROC Search Report & MCA Charge Search | Instant Professionals');
  await expect(page.locator('h1')).toHaveText('ROC Search Report and MCA Company Records');
  for(const [name,id] of [['Compare fees and included work','pricing'],['Prepare your search records','search-checklist'],['Define a charge search','charge-review']]){
    await page.getByRole('link',{name,exact:true}).click();await sectionVisible(page,id);
  }
  await expect(page.locator('.ip-price-head strong')).toHaveText(['₹2,700','₹5,200']);
  for(const value of ['Focused — ₹2,700','Extended — ₹5,200']){
    await page.locator('[data-package="'+value+'"]').click();
    await expect(page.locator('#enquiry-package')).toHaveValue(value);
  }
  for(const url of [service,guide]){
    await page.goto(url);await noOverflow(page);
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(url);
    await expect(page.locator('a[data-enquiry-cta]')).toHaveCount(2);
    for(const index of [0,1]){
      await page.goto(url);
      await page.locator('a[data-enquiry-cta]').nth(index).click();
      await sectionVisible(page,'enquiry-title');
      await expect.poll(()=>events(page)).toContainEqual({name:'enquiry_cta_click',service:'ROC Search Report'});
      expect((await events(page)).filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'ROC Search Report'}]);
      expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
    }
  }
  await page.goto(guide);
  for(const [name,id] of [['View the report format','sample-format'],['Compare fees','fees'],['Charge-search checklist','charge-search'],['Prepare your records','report-preparation']]){
    await page.getByRole('link',{name,exact:true}).click();await sectionVisible(page,id);
  }
  await page.getByRole('link',{name:'Review the ROC report service and agree an MCA charge-search scope',exact:true}).click();
  await expect(page).toHaveURL(service+'#charge-review');await sectionVisible(page,'charge-review');
  await page.getByRole('link',{name:'free illustrative report format',exact:true}).click();
  await expect(page).toHaveURL(guide+'#sample-format');await sectionVisible(page,'sample-format');
  await noOverflow(page);expect(errors).toEqual([]);
});

test('FSSAI registration shortcuts and five enquiries preserve attribution',async({page})=>{
  const url=origin+'/fssai-registration.html';
  await page.goto(url);
  await noOverflow(page);
  await expect(page.locator('h1')).toContainText('FoSCoS');
  await expect(page.locator('.ip-lead a')).toHaveAttribute('href','https://foscos.fssai.gov.in/');
  for(const id of ['application-process','consultation-checklist','service-preparation','professional-fees','service-questions']){
    await page.locator('nav[aria-label="On this page"] a[href="#'+id+'"]').click();
    await sectionVisible(page,id);
  }
  const links=page.locator('a[data-enquiry-cta]');
  await expect(links).toHaveCount(5);
  for(let i=0;i<5;i++){
    await page.reload();
    await links.nth(i).click();
    await sectionVisible(page,'fssai-enquiry');
    await expect.poll(async()=> (await events(page)).filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'FSSAI Registration'}]);
    expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  }
  await noOverflow(page);
});

test('TAN form guidance, packages and enquiry attribution',async({page})=>{
  await page.goto(origin+'/tan-application.html');
  await noOverflow(page);
  for(const id of ['tan-forms','service-preparation','pricing']){
    await page.locator('.ip-hero a[href="#'+id+'"]').click();
    await sectionVisible(page,id);
  }
  await expect(page.locator('#pricing .ip-price-head strong')).toHaveText(['₹700','₹2,200','₹6,700']);
  const links=page.locator('a[data-enquiry-cta]');
  await expect(links).toHaveCount(2);
  for(const link of await links.all()){
    await page.reload();
    await link.click();
    await sectionVisible(page,'enquiry-title');
    await expect.poll(async()=> (await events(page)).filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'TAN Application'}]);
    expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  }
  await noOverflow(page);
});

test('Company annual filing documents, package selection and three enquiries',async({page})=>{
  await page.goto(origin+'/company-annual-filing.html');
  await noOverflow(page);
  for(const id of ['filing-documents','service-preparation','pricing']){
    await page.locator('.ip-hero a[href="#'+id+'"]').click();
    await sectionVisible(page,id);
  }
  await expect(page.locator('#pricing .ip-price-head strong')).toHaveText(['₹4,200','₹16,500','₹28,800']);
  for(const value of ['Focused — ₹4,200','Plus — ₹16,500','Complete — ₹28,800']){
    await page.locator('[data-package="'+value+'"]').click();
    await expect(page.locator('#enquiry-package')).toHaveValue(value);
  }
  const links=page.locator('a[data-enquiry-cta]');
  await expect(links).toHaveCount(3);
  for(let i=0;i<3;i++){
    await page.reload();
    await links.nth(i).click();
    await sectionVisible(page,'enquiry-title');
    await expect.poll(async()=> (await events(page)).filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'Company Annual Filing'}]);
    expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  }
  await noOverflow(page);
});

test('DIN timing, preparation, prices and enquiry tracking',async({page})=>{
  await page.goto(origin+'/din-application.html');
  await noOverflow(page);
  for(const id of ['din-timing','service-preparation','pricing']){
    await page.locator('.ip-hero a[href="#'+id+'"]').click();
    await sectionVisible(page,id);
  }
  await expect(page.locator('#din-timing')).toContainText('Service Request Number');
  await expect(page.locator('#pricing .ip-price-head strong')).toHaveText(['₹2,700','₹3,200','₹4,200']);
  for(const value of ['Focused — ₹2,700','Plus — ₹3,200','Complete — ₹4,200']){
    await page.locator('[data-package="'+value+'"]').click();
    await expect(page.locator('#enquiry-package')).toHaveValue(value);
  }
  const links=page.locator('a[data-enquiry-cta]');
  await expect(links).toHaveCount(2);
  for(let i=0;i<2;i++){
    await page.reload();
    await links.nth(i).click();
    await sectionVisible(page,'enquiry-title');
    await expect.poll(async()=> (await events(page)).filter(e=>e.name==='enquiry_cta_click')).toEqual([{name:'enquiry_cta_click',service:'DIN Application'}]);
    expect((await events(page)).some(e=>['generate_lead','enquiry_submit_attempt'].includes(e.name))).toBe(false);
  }
  await noOverflow(page);
});

for (const [url, service] of [['/', 'General enquiry'], ['/din-application.html', 'DIN Application']]) {
  test(url + ' separates form engagement and direct WhatsApp from leads', async ({page, isMobile}) => {
    await page.goto(origin + url);
    const form = page.locator('.ip-enquiry-form').first();
    await form.locator('[name="name"]').fill('QA');
    await form.locator('[name="name"]').fill('');
    await form.evaluate(el => { el.checkValidity(); el.checkValidity(); });
    // Cancel only after the document tracking handler. Never launch WhatsApp.
    await page.evaluate(() => window.addEventListener('click', e => e.preventDefault(), {once:true}));
    const link = page.locator('a[href^="https://wa.me/"]:visible').last();
    if (isMobile) await link.tap();
    else await link.click();
    const tracked = await events(page);
    for (const name of ['enquiry_form_start','enquiry_form_invalid','whatsapp_click']) {
      expect(tracked.filter(e => e.name === name)).toEqual([{name,service}]);
    }
    expect(tracked.filter(e => ['generate_lead','enquiry_submit_attempt','enquiry_handoff'].includes(e.name))).toEqual([]);
    await noOverflow(page);
  });
}

for (const [file, service, contact] of [
  ['change-registered-office.html', 'Change of Registered Office', 'phone'],
  ['din-application.html', 'DIN Application', 'phone'],
  ['private-limited-company-registration.html', 'Private Limited Company Registration', 'email'],
  ['fssai-registration.html', 'FSSAI Registration', 'email']
]) {
  test(file + ' online and WhatsApp outcomes stay distinct', async ({page, isMobile}) => {
    // Replace fetch inside this isolated tab. Context routing also blocks the real receiver.
    await page.goto(origin + '/' + file);
    const form = page.locator('form[data-direct]');
    const press = button => isMobile ? button.tap() : button.click();
    await page.evaluate(() => {
      window.receipts = [];
      window.fetch = async (url, options) => {
        if (!String(url).startsWith('https://script.google.com/macros/s/')) throw Error('Unexpected URL');
        window.receipts.push(options.body.get('service'));
        return {ok:true,json:async()=>({success:true,enquiryId:'mock',duplicate:window.receipts.length>1})};
      };
      window.open = url => {window.draft = url.startsWith('https://wa.me/');};
    });
    await expect(form.locator('details')).not.toHaveAttribute('open','');
    await form.locator('[name=name]').fill('Sample Visitor');
    await form.locator('[name=consent]').check();
    const send = form.locator('[type=submit]');
    await press(send);
    expect(await page.evaluate(()=>window.receipts)).toEqual([]);
    await form.locator('[name='+contact+']').fill(contact==='email'?'visitor@example.com':'+12025550142');
    await press(form.locator('[data-whatsapp-submit]'));
    expect(await page.evaluate(()=>window.draft)).toBe(true);
    const leads = async()=> (await events(page)).filter(e=>e.name==='generate_lead');
    expect(await leads()).toEqual([]);
    expect((await events(page)).filter(e=>e.name==='whatsapp_click')).toEqual([{name:'whatsapp_click',service}]);
    await press(send);
    await expect(form.locator('.ip-form-status')).toContainText('has been recorded');
    expect(await leads()).toEqual([{name:'generate_lead',service}]);
    await press(send);
    expect(await page.evaluate(()=>window.receipts)).toEqual([service,service]);
    expect(await leads()).toHaveLength(1);
    await noOverflow(page);
  });
}

test('homepage keeps the draft after a failed receipt and confirms one explicit retry',async({page,isMobile})=>{
  await page.goto(origin+'/');
  const form=page.locator('.ip-home-form');
  await page.evaluate(()=>{
    window.mockAttempts=0;
    window.fetch=async(url,opts)=>{
      if(!String(url).startsWith('https://script.google.com/macros/s/') || opts.body.get('consent')!=='Yes' || opts.body.get('website')) throw Error('Unexpected form');
      window.mockAttempts++;
      return {ok:true,json:async()=>window.mockAttempts===1?{success:false,message:'PRIVATE'}:{success:true,enquiryId:'IP-MOCK'}};
    };
  });
  await form.locator('[name=name]').fill('Sample Visitor');
  await form.locator('[name=email]').fill('visitor@example.com');
  await form.locator('[name=phone]').fill('+12025550142');
  await form.locator('[name=preferredContact]').selectOption('Email');
  await form.locator('[name=consent]').check();
  const button=form.locator('button[type=submit]');
  const submit=()=>isMobile?button.tap():button.click();
  await submit();
  await expect(form.locator('.ip-form-status')).toContainText('rejected');
  await expect(form.locator('[name=email]')).toHaveValue('visitor@example.com');
  expect((await events(page)).filter(e=>e.name==='generate_lead')).toHaveLength(0);
  await submit();
  await expect(form.locator('.ip-form-status')).toContainText('has been recorded');
  expect(await page.evaluate(()=>window.mockAttempts)).toBe(2);
  expect((await events(page)).filter(e=>e.name==='generate_lead')).toHaveLength(1);
  await noOverflow(page);
});

test('a slow receiver keeps one request pending beyond 45 seconds',async({page,isMobile})=>{
  await page.goto(origin+'/');
  const form=page.locator('.ip-home-form');
  await page.clock.install();
  await page.evaluate(()=>{
    window.calls=0;
    window.fetch=(_,opts)=>new Promise((resolve,reject)=>{
      window.calls++;
      opts.signal.addEventListener('abort',()=>reject(Error('aborted')));
      window.finishReceipt=()=>resolve({ok:true,json:async()=>({success:true,enquiryId:'IP-DELAYED'})});
    });
  });
  await form.locator('[name=name]').fill('Sample Visitor');
  await form.locator('[name=phone]').fill('+12025550142');
  await form.locator('[name=consent]').check();
  const button=form.locator('[type=submit]');
  if(isMobile)await button.tap();else await button.click();
  await page.clock.fastForward(65000);
  await expect(button).toBeDisabled();
  await expect(form.locator('.ip-form-status')).toContainText('Still waiting');
  expect((await events(page)).filter(e=>e.name==='generate_lead')).toHaveLength(0);
  await page.evaluate(()=>window.finishReceipt());
  await expect(form.locator('.ip-form-status')).toContainText('IP-DELAYED');
  expect(await page.evaluate(()=>window.calls)).toBe(1);
  expect((await events(page)).filter(e=>e.name==='generate_lead')).toHaveLength(1);
});
