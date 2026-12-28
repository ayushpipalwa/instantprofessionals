(function(){
"use strict";
const $=(s,a=false)=>a?[...document.querySelectorAll(s)]:document.querySelector(s);
const on=(t,s,f,a=false)=>{const e=$(s,a);if(!e)return;a?e.forEach(x=>x.addEventListener(t,f)):e.addEventListener(t,f)};
const VERSION="20260901-mobile-performance-2";
// Match static markup so the browser can reuse one logo request.
const BRAND_LOGO="assets/img/logo-64.png?v=20261228-logo";
const LIFECYCLE_LOGO="assets/img/logo-192.png?v=20261228-logo";

function loadVisionStyles(){
  if(!document.querySelector('[data-ip-vision="2"]')){
    const l=document.createElement("link");
    l.rel="stylesheet";
    l.href=`assets/css/vision-2.css?v=${VERSION}`;
    l.dataset.ipVision="2";
    document.head.appendChild(l);
  }
}
function loadCurrentLaw(){
  if(document.querySelector('script[data-ip-current-law="1"]'))return;
  const s=document.createElement("script");
  s.src=`assets/js/current-law.js?v=${VERSION}`;
  s.dataset.ipCurrentLaw="1";
  s.defer=true;
  document.head.appendChild(s);
}
loadVisionStyles();
// Current-law content is now generated statically on service pages.

const navlinks=$("#navbar .scrollto",true);
const header=$("#header");
const topBtn=$(".back-to-top");
function updateScrollState(){
  const y=window.scrollY;
  if(header)header.classList.toggle("header-scrolled",y>80);
  if(topBtn)topBtn.classList.toggle("active",y>100);
}
let scrollFrame=0;
function scheduleScrollUpdate(){if(scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;updateScrollState()})}
window.addEventListener("load",scheduleScrollUpdate,{once:true});
window.addEventListener("scroll",scheduleScrollUpdate,{passive:true});
function initNavigationObserver(){
  if(!("IntersectionObserver" in window))return;
  const targets=navlinks.map(link=>link.hash?$(link.hash):null).filter(Boolean);
  if(!targets.length)return;
  const observer=new IntersectionObserver(entries=>{
    const current=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    if(!current)return;
    const hash=`#${current.target.id}`;
    navlinks.forEach(link=>link.classList.toggle("active",Boolean(link.hash)&&link.hash===hash));
  },{rootMargin:"-20% 0px -60% 0px",threshold:[0,.2,.5]});
  targets.forEach(target=>observer.observe(target));
}
function scrollto(sel){
  const target=$(sel);
  if(!target)return;
  // Off-screen sections use estimated heights until rendered. Materialize the
  // sections before this anchor before measuring its final document position.
  document.querySelectorAll("#about,#services,#team,#social-presence,#contact,#footer").forEach(section=>{
    if(section===target||section.contains(target)||
       (section.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING)){
      section.style.contentVisibility="visible";
    }
  });
  const h=$("#header");
  const top=target.getBoundingClientRect().top+window.scrollY-(h?h.offsetHeight:0);
  window.scrollTo({top:Math.max(0,top),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}
on("click",".mobile-nav-toggle",function(){const n=$("#navbar");if(!n)return;n.classList.toggle("navbar-mobile");this.classList.toggle("bi-list");this.classList.toggle("bi-x")});
on("click",".navbar .dropdown > a",function(e){const n=$("#navbar");if(n&&n.classList.contains("navbar-mobile")){e.preventDefault();if(this.nextElementSibling)this.nextElementSibling.classList.toggle("dropdown-active")}},true);
on("click",".scrollto",function(e){if(!this.hash||!$(this.hash))return;e.preventDefault();const n=$("#navbar");if(n&&n.classList.contains("navbar-mobile")){n.classList.remove("navbar-mobile");const b=$(".mobile-nav-toggle");if(b){b.classList.toggle("bi-list");b.classList.toggle("bi-x")}}scrollto(this.hash)},true);
window.addEventListener("load",()=>{if(location.hash&&$(location.hash))scrollto(location.hash)});

function modernizeHeader(){
  const logo=$("#header .logo-brand img");
  if(logo){
    logo.src=BRAND_LOGO;
    logo.alt="Instant Professionals logo";
    logo.removeAttribute("style");
    logo.removeAttribute("srcset");
    logo.width=64;
    logo.height=64;
    logo.decoding="async";
    logo.style.width="68px";
    logo.style.height="68px";
    logo.style.objectFit="contain";
    logo.style.display="block";
  }
}

function modernizeHome(){
  const c=$("#carouselExampleCaptions");
  if(!c||c.dataset.ipModernized)return;
  c.dataset.ipModernized="1";
  const hero=document.createElement("section");
  hero.className="ip-home-hero ip-os-home";
  hero.setAttribute("aria-label","Instant Professionals — compliance operating system");
  hero.innerHTML=`
    <div class="ip-os-grid-bg" aria-hidden="true"></div>
    <div class="container ip-os-shell">
      <div class="ip-os-copy">
        <div class="ip-os-index"><img src="${BRAND_LOGO}" width="64" height="64" decoding="async" alt="Instant Professionals logo"><b>NEW-GENERATION COMPLIANCE PARTNER</b></div>
        <h1>Compliance,<br><em>engineered around</em><br>your business.</h1>
        <p class="ip-os-lead">One professional relationship connecting corporate compliance, tax, audit, registrations, intellectual property and business advisory — structured around how your business actually operates.</p>
        <div class="ip-os-actions">
          <a class="ip-os-btn ip-os-btn-primary" href="#services">Explore services <i class="bi bi-arrow-right"></i></a>
          <a class="ip-os-btn ip-os-btn-ghost" href="#team">Meet our professionals</a>
        </div>
        <div class="ip-os-credibility">
          <div><strong>2018</strong><span>Built on professional practice</span></div>
          <div><strong>360°</strong><span>Compliance and advisory coverage</span></div>
          <div><strong>1</strong><span>Coordinated professional relationship</span></div>
        </div>
      </div>
      <aside class="ip-os-system" aria-label="Business compliance lifecycle">
        <div class="ip-os-system-top">
          <div><span>IP / OPERATING SYSTEM</span><small>BUSINESS COMPLIANCE LIFECYCLE</small></div>
          <b>01—05</b>
        </div>
        <div class="ip-os-core">
          <div class="ip-os-center"><span class="ip-os-logo-mark"><img src="${LIFECYCLE_LOGO}" alt="Instant Professionals logo" width="192" height="192" loading="lazy" decoding="async" fetchpriority="low"></span><span class="ip-os-center-copy"><b>ONE TEAM</b><small>Coordinated oversight</small></span></div>
          <div class="ip-os-track ip-os-track-1"><i>01</i><div><b>START</b><small>Registration & setup</small></div></div>
          <div class="ip-os-track ip-os-track-2"><i>02</i><div><b>RUN</b><small>Tax & recurring compliance</small></div></div>
          <div class="ip-os-track ip-os-track-3"><i>03</i><div><b>VERIFY</b><small>Audit, accounts & controls</small></div></div>
          <div class="ip-os-track ip-os-track-4"><i>04</i><div><b>PROTECT</b><small>IPR & documentation</small></div></div>
          <div class="ip-os-track ip-os-track-5"><i>05</i><div><b>GROW</b><small>Advisory & business support</small></div></div>
        </div>
        <div class="ip-os-system-foot"><span>Clarity</span><span>Control</span><span>Continuity</span></div>
      </aside>
    </div>
    <div class="container ip-os-bottom">
      <span>INSTANT PROFESSIONALS</span>
      <p>Professional judgement <i></i> Practical execution <i></i> Long-term support</p>
    </div>`;
  c.replaceWith(hero);
}

function modernizeServices(){
  const section=$("#services");
  if(!section||section.dataset.ipServiceHub)return;
  section.dataset.ipServiceHub="1";
  section.className="services ip-service-hub";
  const services=[
    {no:"01",icon:"bi-receipt",title:"GST",desc:"GST registration, amendments and returns under the current GST law, with a document check and portal filing support across India.",primary:"gst-registration.html",links:[["GST registration","gst-registration.html"],["GST returns","gst-returns.html"],["GST amendment","gst-registration-amendment.html"]]},
    {no:"02",icon:"bi-calculator",title:"Income Tax / ITR",desc:"Income-tax return preparation and filing for salary, business and professional income, including the records the e-filing portal needs.",primary:"income-tax-return-filing.html",links:[["ITR filing","income-tax-return-filing.html"],["TDS returns","tds-returns.html"],["Tax notice response","tax-notice-response.html"]]},
    {no:"03",icon:"bi-diagram-3",title:"MCA / ROC Compliance",desc:"Annual ROC filings and event-based MCA forms for companies and LLPs under the Companies Act, 2013 and the LLP Act, 2008.",primary:"company-annual-filing.html",links:[["Company annual filing","company-annual-filing.html"],["LLP annual filing","llp-annual-filing.html"],["DIR-3 KYC","dir-3-kyc.html"]]},
    {no:"04",icon:"bi-building",title:"Company Incorporation",desc:"Private limited, LLP and One Person Company incorporation through SPICe+ or FiLLiP, including name reservation and DSC or DIN where required.",primary:"private-limited-company-registration.html",links:[["Private limited (SPICe+)","private-limited-company-registration.html"],["LLP (FiLLiP)","llp-registration.html"],["OPC (SPICe+)","opc-registration.html"]]},
    {no:"05",icon:"bi-shield-check",title:"Trademark",desc:"Trademark search and filing before the Trade Marks Registry, with support for examination replies, opposition, renewal and watch.",primary:"trademark-registration.html",links:[["Trademark registration","trademark-registration.html"],["Objection reply","trademark-objection-reply.html"],["Trademark watch","trademark-watch-service.html"]]},
    {no:"06",icon:"bi-check2-square",title:"FSSAI",desc:"FSSAI basic registration or a State or Central food licence through FoSCoS, matched to the food activity, premises and turnover.",primary:"fssai-registration.html",links:[["FSSAI registration","fssai-registration.html"],["GST registration","gst-registration.html"],["Udyam registration","udyam-registration.html"]]}
  ];
  section.innerHTML=`<div class="container">
    <div class="ip-service-head" data-aos="fade-up">
      <div><span class="ip-service-kicker">SERVICES / 360° COVERAGE</span><h2>One relationship.<br><em>Multiple professional capabilities.</em></h2></div>
      <p>Choose your service. Get <strong>clear scope, pricing and next steps</strong>—with one coordinated team.</p>
    </div>
    <div class="ip-service-grid">
      ${services.map((s,i)=>`<article class="ip-service-card" data-aos="fade-up" data-aos-delay="${Math.min(i*65,260)}">
        <div class="ip-service-top"><span>${s.no}</span><i class="bi ${s.icon}"></i></div>
        <h3>${s.title}</h3><p>${s.desc}</p>
        <div class="ip-service-links">${s.links.map(l=>`<a href="${l[1]}">${l[0]} <i class="bi bi-arrow-up-right"></i></a>`).join("")}</div>
        <a class="ip-service-primary" href="${s.primary}"><span>Explore service</span><i class="bi bi-arrow-right"></i></a>
      </article>`).join("")}
    </div>
    <div class="ip-service-foot" data-aos="fade-up"><span>Need something else?</span><p>Use the Registration, Returns, Compliances and Trademark & other IPR menus above to access the complete service directory.</p><a href="#contact">Talk to our team <i class="bi bi-arrow-right"></i></a></div>
  </div>`;
}

const SERVICE_RATE_MULTIPLIER=1;
function updateServiceRates(){
  document.querySelectorAll(".card-header h1, .card-header h2, .card-header h3, .card-header h4").forEach(el=>{
    if(el.dataset.ipRateAdjusted==="1")return;
    const text=el.textContent.trim();
    const match=text.match(/(₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)(\s*\/-)?/i);
    if(!match)return;
    const oldRate=Number(match[2].replace(/,/g,""));
    if(!Number.isFinite(oldRate)||oldRate<=0)return;
    const revisedRate=Math.round(oldRate*SERVICE_RATE_MULTIPLIER);
    const formatted=new Intl.NumberFormat("en-IN",{maximumFractionDigits:0}).format(revisedRate);
    const suffix=match[3]||"";
    el.textContent=text.replace(match[0],`₹ ${formatted}${suffix}`);
    el.dataset.ipRateAdjusted="1";
    el.setAttribute("data-original-rate",String(oldRate));
    el.setAttribute("data-rate-multiplier",String(SERVICE_RATE_MULTIPLIER));
  });
}

const team=[
{name:"Ayush Pipalwa",role:"Founder",experience:"10+ Years",photo:"assets/img/team/optimized/ayush-pipalwa.webp",bio:"Practising professional with more than a decade of experience across corporate and secretarial compliance, governance, risk advisory and business consulting.",expertise:["Corporate Compliance","Risk Advisory","Business Consulting"]},
{name:"Mayank Jain",role:"Founder",experience:"Direct Tax Professional",photo:"assets/img/team/optimized/mayank-jain.webp",bio:"Direct tax professional advising individuals, founders and businesses on income-tax compliance, assessments, tax planning and practical tax-efficient structuring.",expertise:["Direct Tax","Tax Advisory","Assessments"]},
{name:"Renu Sharma",role:"Indirect Tax & GST Advisor",experience:"Senior Professional",photo:"assets/img/team/optimized/renu-sharma.webp",bio:"Specialises in indirect taxation, GST advisory and tax litigation, supporting businesses with compliance, departmental proceedings, notices, assessments and dispute resolution.",expertise:["GST Advisory","Indirect Tax","Tax Litigation"]},
{name:"Navdha Puri",role:"Audit & Assurance Advisor",experience:"15+ Years",photo:"assets/img/team/optimized/navdha-puri.webp",photoWidth:800,photoHeight:1000,bio:"Experienced Chartered Accountant focused on statutory audit, internal audit and assurance, with emphasis on controls, reliable reporting and risk-based recommendations.",expertise:["Statutory Audit","Internal Audit","Risk & Controls"]},
{name:"Rohit Sharma",role:"Audit & Assurance Advisor",experience:"10+ Years",photo:"assets/img/team/optimized/rohit-sharma.webp",bio:"Chartered Accountant specialising in audit and assurance, financial reporting, audit readiness and internal-control reviews for growing businesses.",expertise:["Audit & Assurance","Financial Reporting","Internal Controls"]},
{name:"Mayank Hoiyani",role:"Chartered Accountant",experience:"7+ Years",photo:"assets/img/team/optimized/mayank-hoiyani.webp",bio:"With 7+ years of professional experience, he advises businesses on GST, income tax, audit and assurance, statutory compliance and financial reporting. He also develops practical SOPs and internal-control frameworks to strengthen accuracy, accountability and operational efficiency.",expertise:["GST & Income Tax","Audit & Assurance","SOP Development","Financial Reporting"]},
{name:"Surbhi Sharma",role:"Cost & Management Accountant",experience:"5+ Years",photo:"assets/img/team/optimized/surbhi-sharma.webp",bio:"Cost and management accounting professional focused on budgeting, costing, MIS reporting, financial planning and operational efficiency.",expertise:["Costing","Budgeting","MIS & Analysis"]},
{name:"Nisha Pal",role:"Manager",experience:"Client Operations",photo:"assets/img/team/optimized/nisha-pal.webp",bio:"Manages client engagements, compliance coordination, documentation and timely delivery across recurring professional assignments.",expertise:["Client Management","Operations","Compliance Coordination"]},
{name:"Yash Sharma",role:"Accounts Executive",experience:"Accounts & Compliance",photo:"assets/img/team/optimized/yash-sharma.webp",bio:"Supports bookkeeping, GST reconciliations, financial records and routine statutory compliance assignments.",expertise:["Bookkeeping","GST Reconciliation","Documentation"]},
{name:"Vishal",role:"Accounts Executive",experience:"Accounts & Compliance",photo:"assets/img/team/optimized/vishal.webp",bio:"Supports accounting operations, financial documentation, GST assistance and recurring compliance processes.",expertise:["Accounting Support","GST","Compliance"]},
{name:"Aaradhya",role:"Accounts Executive",experience:"Accounts & Compliance",photo:"assets/img/team/optimized/aaradhya.webp",bio:"Supports financial record-keeping, accounting documentation and day-to-day compliance execution.",expertise:["Record Keeping","Accounts Support","Compliance"]},
{name:"Prashant",role:"Executive Assistant",experience:"Professional Support",photo:"assets/img/team/optimized/prashant.webp",bio:"Supports client assignments, documentation and coordinated professional-service delivery.",expertise:["Client Support","Documentation","Compliance"]},
{name:"Sachin",role:"Executive Assistant",experience:"Professional Support",photo:"assets/img/team/optimized/sachin.webp",bio:"Supports client assignments, documentation and coordinated professional-service delivery.",expertise:["Client Support","Documentation","Compliance"]},
{name:"Ashutosh",role:"Executive Assistant",experience:"Professional Support",photo:"assets/img/team/optimized/ashutosh.webp",bio:"Supports client assignments, documentation and coordinated professional-service delivery.",expertise:["Client Support","Documentation","Compliance"]},
{name:"Sparsh",role:"Executive Assistant",experience:"Statutory & Digital Coordination",photo:"assets/img/team/optimized/sparsh.webp",bio:"Supports executive coordination, tracks statutory and regulatory updates, and manages the organisation’s social-media calendar, publishing and routine engagement.",expertise:["Executive Assistance","Statutory Updates","Social Media Management"]}
];

function renderTeam(){const s=$("#team");if(!s)return;s.className="team ip-team-section";s.innerHTML=`<div class="container"><div class="text-center" data-aos="fade-up"><div class="ip-team-eyebrow">Our Professionals</div><h2 class="ip-team-title">Expertise that works together.</h2><p class="ip-team-subtitle">A coordinated team across corporate compliance, taxation, audit, accounting and operations — aligned around timely execution and practical advice.</p></div><div class="ip-team-grid">${team.map((m,i)=>`<article class="ip-profile-card" data-aos="fade-up" data-aos-delay="${Math.min(i*45,270)}">${m.photo?`<img class="ip-profile-photo" src="${m.photo}?v=${VERSION}" width="${m.photoWidth||800}" height="${m.photoHeight||800}" alt="${m.name}" loading="lazy" decoding="async" fetchpriority="low" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">`:""}<div class="ip-profile-placeholder" style="${m.photo?"display:none":"display:grid"}">${m.initials||m.name.split(" ").map(x=>x[0]).slice(0,2).join("")}</div><div class="ip-profile-body"><h3 class="ip-profile-name">${m.name}</h3><div class="ip-profile-role">${m.role}</div><span class="ip-experience">${m.experience}</span><p class="ip-profile-bio">${m.bio}</p><div class="ip-tags">${m.expertise.map(x=>`<span class="ip-tag">${x}</span>`).join("")}</div></div></article>`).join("")}</div></div>`}

function modernizeSocialPresence(){
  const main=$("#main");
  if(!main||document.getElementById("social-presence"))return;
  const section=document.createElement("section");
  section.id="social-presence";
  section.className="ip-social-presence";
  section.innerHTML=`<div class="container"><div class="ip-social-shell" data-aos="fade-up"><div class="ip-social-copy"><span class="ip-social-kicker">SOCIAL / COMMUNITY</span><h2>Stay connected with<br><em>Instant Professionals.</em></h2><p>Follow our updates on compliance, taxation, registrations, business advisory and important professional developments — without the clutter of an outdated embedded social feed.</p><div class="ip-social-actions"><a href="https://www.facebook.com/instantprofessionals" target="_blank" rel="noopener" class="ip-social-btn ip-social-btn-primary"><i class="bi bi-facebook"></i> Follow on Facebook</a><a href="#contact" class="ip-social-btn ip-social-btn-secondary"><i class="bi bi-chat-dots"></i> Talk to our team</a></div></div><div class="ip-social-card"><div class="ip-social-brand"><img src="${BRAND_LOGO}" width="64" height="64" decoding="async" alt="Instant Professionals"><div><strong>Instant Professionals</strong><span>Professional updates • Compliance • Tax • Advisory</span></div></div><div class="ip-social-feature"><span class="ip-social-pill">LATEST FROM OUR NETWORK</span><h3>Professional insights, timely updates and practical guidance.</h3><p>We are simplifying the website experience by replacing the dated embedded Facebook window with a clean, responsive social presence panel.</p></div><div class="ip-social-links"><a href="https://www.facebook.com/instantprofessionals" target="_blank" rel="noopener"><i class="bi bi-facebook"></i><span>Facebook</span><b>Follow</b></a><a href="https://wa.me/918209785294" target="_blank" rel="noopener"><i class="bi bi-whatsapp" aria-hidden="true"></i><span>WhatsApp</span><b>Connect</b></a><a href="#services"><i class="bi bi-grid"></i><span>Services</span><b>Explore</b></a></div></div></div></div>`;
  const contact=$("#contact");
  if(contact)main.insertBefore(section,contact);else main.appendChild(section);
}

function modernizeContact(){const s=$("#contact");if(!s)return;s.classList.add("ip-contact-modern");const t=s.querySelector(".section-title");if(t){const p=t.querySelector("p");if(p)p.textContent="Talk to a professional"}}

function runSafely(label,fn){try{fn()}catch(error){console.error("[Instant Professionals] "+label+" failed",error)}}
function boot(){
  [["header",modernizeHeader],["homepage",modernizeHome],["services",modernizeServices],["rates",updateServiceRates],["team",renderTeam],["social",modernizeSocialPresence],["contact",modernizeContact]]
    .forEach(([label,fn])=>runSafely(label,fn));
  initNavigationObserver();
  scheduleScrollUpdate();
}
if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",boot,{once:true});
}else{
  boot();
}
})();
