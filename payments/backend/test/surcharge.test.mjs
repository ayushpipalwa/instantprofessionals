import test from 'node:test';import assert from 'node:assert/strict';
import {verifiedAmounts,config,openStore,createQuote,findQuote,beginCheckout,encrypt,acceptNotification} from '../core.mjs';
import {nativeLinkOperations} from '../native-links.mjs';
const verified={order_amt:10.24,order_gross_amt:10,order_fee_flat:0,order_fee_perc_value:0.24,order_tax:0,order_discount:0,order_capt_amt:10.24,order_status:'Shipped'};
test('verified gross plus surcharge and full capture; no amount tolerance',()=>{
 assert.deepEqual(verifiedAmounts(verified,1000,true),{principal:1000,total:1024,surcharge:24});
 assert.equal(verifiedAmounts({order_amt:10,order_capt_amt:10},1000,true).surcharge,0);
 for(const patch of [{order_gross_amt:9.99},{order_fee_perc_value:0.23},{order_tax:0.01},{order_amt:10.25},{order_amt:9.99},{order_fee_flat:null},{order_discount:0.01},{order_fee_perc_value:-0.24},{order_capt_amt:10},{order_capt_amt:0}])assert.throws(()=>verifiedAmounts({...verified,...patch},1000,true));
 assert.throws(()=>verifiedAmounts({order_amt:10.24,order_capt_amt:10.24},1000,true));
});
test('callback surcharge credits principal once, never the provider fee',async()=>{
 const cfg=config({PAYMENT_MODE:'test',CCAVENUE_MERCHANT_ID:'12345',CCAVENUE_ACCESS_CODE:'fixture',CCAVENUE_WORKING_KEY:'fixture',CCAVENUE_API_ACCESS_CODE:'fixture',CCAVENUE_API_WORKING_KEY:'fixture',CCAVENUE_KIT_VERIFIED:'true',ALLOWED_ORIGIN:'http://localhost:8080',PAYMENT_PUBLIC_ORIGIN:'http://localhost:3001',PAYMENT_DB_PATH:'/tmp/not-used.sqlite'});
 const db=openStore(':memory:');try{
 const q=createQuote(db,cfg,{label:'Internal surcharge test',scope:'Synthetic',amount:1000,expires:Date.now()+60000});
 beginCheckout(db,cfg,findQuote(db,cfg,q.token));const row=findQuote(db,cfg,q.token);
 const api=async()=>({...verified,order_no:q.id,reference_no:'123456',order_currncy:'INR'});
 const callback=amount=>encrypt(new URLSearchParams({order_id:q.id,tracking_id:'123456',currency:'INR',amount,merchant_param1:row.nonce}).toString(),cfg.workingKey);
 await assert.rejects(()=>acceptNotification(db,cfg,callback('10.25'),api));
 assert.equal(db.prepare('SELECT count(*) n FROM cca_receipts').get().n,0);
 await acceptNotification(db,cfg,callback('10.24'),api);await acceptNotification(db,cfg,callback('10.24'),api);
 assert.equal(findQuote(db,cfg,q.token).state,'paid');const rows=db.prepare('SELECT * FROM cca_receipts').all();assert.equal(rows.length,1);assert.equal(rows[0].amount,1000);
 }finally{db.close();}
});
test('scoped automatic receipt posts only selected invoice principal once',async()=>{
 const quoteId='ip_'+'a'.repeat(24);let posted=false,posts=0;
 const row={payment_id:'123456',quote_id:quoteId,amount:1000,invoice_id:'internal-six',invoice_number:'IPW/26-27/6',state:'paid'};
 const db={query:async(sql,args)=>{
 if(sql.startsWith('SELECT r.*,q.invoice_id')){assert.match(sql,/AND q.id=\$2/);assert.equal(args[1],quoteId);return {rows:posted?[]:[row]};}
 if(sql.includes('UPDATE ip_payments.receipts SET posted_at')){assert.deepEqual(args,['live:12345','123456']);posted=true;return {rows:[]};}
 throw Error('Unexpected query outside selected quote');
 }};
 const native=nativeLinkOperations(null,{mode:'live',account:'live:12345',merchantId:'12345'},db,async()=>({...verified,order_no:quoteId,reference_no:'123456',order_currncy:'INR',order_date_time:'2026-12-24 16:21:22'}),{IPREPORT_RECEIPT_ENDPOINT:'https://instantadvice.in/api/payments/verified-receipt',PAYMENT_BRIDGE_SECRET:'fixture'.repeat(8)},async(url,options)=>{const b=JSON.parse(options.body);assert.equal(b.amountPaise,1000);assert.equal(b.invoiceNumber,'IPW/26-27/6');posts++;return {ok:true,json:async()=>({recorded:true,paymentId:b.paymentId})};});
 assert.equal((await native.flushReceipts({quoteId})).posted,1);assert.equal((await native.flushReceipts({quoteId})).posted,0);assert.equal(posts,1);
});
