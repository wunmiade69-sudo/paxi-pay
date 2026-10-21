const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const assets=path.join(__dirname,'../site/assets'),read=prefix=>fs.readFileSync(path.join(assets,fs.readdirSync(assets).find(n=>n.startsWith(prefix))),'utf8');
const context={URL,Error};vm.createContext(context);vm.runInContext(read('SecurityAPI.').replace(/^export /gm,''),context);
for(const value of ['https://evil.test','//evil.test','/\\evil.test','/\nevil.test','javascript:alert(1)'])assert.equal(context.safeSecurityReturn(value),'/wallet');assert.equal(context.safeSecurityReturn('/security?check=pin'),'/security?check=pin');
const calls=[];let assurance='aal2',assuranceError=false,verifyError=false;let nonce=0;
const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>assuranceError?{error:Error('offline')}:{data:{currentLevel:assurance}},challenge:async({factorId})=>{calls.push(['challenge',factorId]);return{data:{id:'challenge-'+ ++nonce}}},verify:async args=>{calls.push(['verify',args]);return verifyError?{error:Error('invalid verification code')}:{data:{}}}}}};
(async()=>{
 const totp={id:'factor-totp',factor_type:'totp'};
 await context.verifySecurityFactor(client,totp,'123456');assert.equal(calls[0][0],'challenge');assert.equal(calls[1][1].challengeId,'challenge-1');await context.verifySecurityFactor(client,totp,'654321');assert.equal(calls.at(-1)[1].challengeId,'challenge-2');
 await assert.rejects(context.verifySecurityFactor(client,{id:'phone',factor_type:'phone'},'123456'),/Request a new/);const count=calls.length;await context.verifySecurityFactor(client,{id:'phone',factor_type:'phone'},'123456','sms-id');assert.equal(calls.length,count+1);assert.equal(calls.at(-1)[1].challengeId,'sms-id');
 assurance='aal1';await assert.rejects(context.verifySecurityFactor(client,totp,'123456'),e=>e.code==='AAL2_REQUIRED');assurance='aal2';assuranceError=true;await assert.rejects(context.verifySecurityFactor(client,totp,'123456'),/offline/);assuranceError=false;
 verifyError=true;await assert.rejects(context.verifySecurityFactor(client,totp,'123456'),/invalid/);verifyError=false;
 assert.equal(context.hasNativeRecovery(client),false);await assert.rejects(context.generateNativeRecovery(client),/unavailable/);
 client.auth.mfa.recoveryCodes={generate:async()=>({data:{codes:['CODE-ONE','CODE-TWO']}}),verify:async()=>({data:{}})};
 assert.equal(context.hasNativeRecovery(client),true);assert.deepEqual(Array.from(await context.generateNativeRecovery(client)),['CODE-ONE','CODE-TWO']);assurance='aal1';await assert.rejects(context.verifyNativeRecovery(client,'CODE-ONE'),e=>e.code==='AAL2_REQUIRED');
 // Guard against restoring the custom SQL fallback or fail-open assurance state.
 const app=read('App-gbMQUM7z.');assert(!app.includes('.rpc("paxi_generate_recovery_codes"'));assert(app.includes('catch{return a(!0),!0}},[])'));assert(app.includes('pinBusy.current=true'));assert(!read('CreatePin-').includes('mirror(data.user.id,pin)'));
 console.log('PASS: fresh TOTP challenges, SMS challenge requirement, invalid codes, confirmed AAL2, network denial, native-only recovery, safe return paths and PIN submit guards.');
})().catch(e=>{console.error(e);process.exitCode=1});
