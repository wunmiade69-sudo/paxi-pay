const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),reviewDir=path.join(root,'review');fs.mkdirSync(reviewDir,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.PAXI_CHROMIUM_PATH?{executablePath:process.env.PAXI_CHROMIUM_PATH}:{}),args:['--no-sandbox']});const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,deviceScaleFactor:1});
const user={id:'10000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'review@example.test',phone:'2348012345678',email_confirmed_at:'2026-01-01',user_metadata:{},app_metadata:{provider:'email'},identities:[],factors:[]};
const profile={...user,name:'Ada Okafor',tier:1,kyc_status:'verified',account_status:'active',paxi_account_number:'1234567890',created_at:'2026-01-01T00:00:00Z'};
const token='eyJhbGciOiJIUzI1NiJ9.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,aal:'aal1',amr:[{method:'password'}],session_id:'20000000-0000-4000-8000-000000000001'})).toString('base64url')+'.test';
await context.addInitScript(({user,token})=>{localStorage.setItem('sb-xbhfducgxdzpertcjdpy-auth-token',JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}));},{user,token});
const requests=[];let tierSubmission=null;
await context.route('**/*.supabase.co/**',async route=>{const req=route.request(),u=new URL(req.url()),name=u.pathname.split('/').at(-1);requests.push(name);let data=[];let body={};try{body=req.postDataJSON()||{}}catch{}
if(name==='paxi_list_utility_billers')data=[{id:'30000000-0000-4000-8000-000000000001',name:body.p_category==='electricity'?'Ikeja Electric':body.p_category==='cable'?'DStv':'MTN',category:body.p_category,active:true}];
else if(name==='paxi_list_utility_products')data=[{id:'40000000-0000-4000-8000-000000000001',biller_id:'30000000-0000-4000-8000-000000000001',product_name:body.p_category==='data'?'1GB Monthly':body.p_category==='cable'?'DStv Compact':'Top up',price_minor:100000,price:1000,provider_product_code:'test-product',duration_days:30,metadata:{min_amount:100,max_amount:50000},active:true}];
else if(name==='paxi_prepare_utility_purchase')data={ok:true,purchase_id:'50000000-0000-4000-8000-000000000001',amount_minor:10000,fee_minor:100,total_minor:10100};
else if(name==='paxi_utility_fee')data=100;
else if(name==='utilities-validate')data={ok:true,verified:true,customer:{name:'Test Customer',meter_type:'prepaid'},price:{min_amount:100,max_amount:50000}};
else if(name==='customer-notifications')data={ok:true,items:[]};
else if(u.pathname.includes('/auth/v1/user'))data=user;
else if(name==='profiles')data=profile;
else if(name==='paxi_has_transaction_pin')data=true;
else if(name==='paxi_wallet_summary')data=[{available_balance_minor:1250050,held_balance_minor:0,currency:'NGN'}];
else if(name==='paxi_get_latest_kyc_submission')data={id:'30000000-0000-4000-8000-000000000001',id_type:'NIN',status:'approved',id_number_last4:'1234'};
else if(name==='paxi_get_latest_kyc_tier_submission')data=tierSubmission;
else if(name==='flutterwave-bank-directory')data={banks:[{id:'1',code:'044',name:'Access Bank'},{id:'2',code:'058',name:'Guaranty Trust Bank'},{id:'3',code:'057',name:'Zenith Bank'},{id:'4',code:'999',name:'Unlisted Test Bank'}]};
else if(name==='paxi_minimum_amount')data=5000;
else if(/minimum|fee/.test(name))data=5000;
else if(name==='paxi_savings_overview')data={total_balance_minor:0,goals:[]};
else if(name==='kyc-tier-submit'){tierSubmission={status:'pending',target_tier:2};data={ok:true,submission_id:'40000000-0000-4000-8000-000000000001'}}
else if(u.pathname.includes('/storage/v1/object/'))data={Key:'test'};
else if(u.pathname.includes('/functions/'))data={ok:true};
await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});});
await context.route('http://localhost:8765/**',async route=>{if(route.request().isNavigationRequest()){await route.fulfill({status:200,contentType:'text/html',body:fs.readFileSync(path.join(root,'site/index.html'))});}else {const file=path.join(root,'site',decodeURIComponent(new URL(route.request().url()).pathname));try{await route.fulfill({status:200,contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':file.endsWith('.woff2')?'font/woff2':'image/svg+xml',body:fs.readFileSync(file)})}catch{await route.fulfill({status:404,body:''})}}});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
for(const route of ['airtime','data','bills?category=electricity','bills?category=cable']){
 await page.goto('http://localhost:8765/'+route);await page.locator('.payment-motion-page').waitFor();await page.waitForTimeout(800);console.log(route,page.url(),(await page.locator('body').innerText()).slice(0,1800));
 for(const width of [320,393,800]){await page.setViewportSize({width,height:640});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow '+route+' '+width)}
 if(route==='airtime'){await page.getByRole('button',{name:'My number',exact:true}).click();if(await page.locator('input[type=tel]').first().inputValue()!=='08012345678')throw Error('Own number not normalized');await page.locator('.network-chip').first().click();await page.locator('.airtime-quick-amounts button').first().click();if(!await page.locator('.network-chip.selected').count())throw Error('Network selection lost');await page.getByRole('button',{name:/^Review purchase/}).click();await page.getByRole('dialog').waitFor();if(!await page.evaluate(()=>document.documentElement.classList.contains('paxi-modal-scroll-lock')))throw Error('Payment dialog did not lock scroll');await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});if(await page.evaluate(()=>document.documentElement.classList.contains('paxi-modal-scroll-lock')))throw Error('Payment close left scroll locked');}
 if(route==='data'){await page.locator('input[type=tel]').first().fill('08012345678');await page.locator('.data-plan-row').first().click();if(await page.locator('.data-plan-row').first().getAttribute('aria-pressed')!=='true')throw Error('Plan selection lost');}
 if(route.includes('electricity')){if(await page.getByPlaceholder('08012345678',{exact:true}).inputValue()!=='08012345678')throw Error('Bill phone not normalized');await page.getByPlaceholder('Enter meter number').fill('12345678901');await page.getByPlaceholder('5000',{exact:true}).fill('1000');await page.getByRole('button',{name:'Verify meter',exact:true}).click();await page.locator('.utility-verified-card').waitFor();}
 if(route.includes('cable')){await page.getByPlaceholder('Enter smart-card number').fill('1234567890');await page.getByRole('button',{name:'Verify smart card',exact:true}).click();await page.locator('.utility-verified-card').waitFor();}
 const hero=page.locator('.airtime-intro-card,.utility-hero');if(await hero.evaluate(e=>getComputedStyle(e).animationName)!=='payment-reveal')throw Error('Missing hero animation '+route);
 await page.emulateMedia({reducedMotion:'reduce'});if(await hero.evaluate(e=>getComputedStyle(e).animationName)!=='none')throw Error('Reduced motion ignored '+route);await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:393,height:740});await page.waitForTimeout(600);if(await hero.evaluate(e=>Number(getComputedStyle(e).opacity))!==1)throw Error('Animation left hero hidden');await page.screenshot({path:path.join(reviewDir,'payment-'+route.replace(/[^a-z]/g,'-')+'.png'),fullPage:true});
}
if(errors.length)throw Error(errors.join('; '));console.log('PASS utility page loading, populated provider/product fixtures, four service screens, responsive widths and reduced motion. Mocked APIs only.');await browser.close();})();
