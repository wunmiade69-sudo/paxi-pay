const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path'),{stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..'),ctx={crypto,Uint8Array,TextEncoder,TextDecoder,atob,btoa};vm.createContext(ctx);
vm.runInContext(stripTypeScriptTypes(fs.readFileSync(path.join(root,'supabase/functions/kyc-submit/_shared/paxiCrypto.ts'),'utf8').replace(/export /g,'')),ctx);
(async()=>{
 const key=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'),value='00000000001';
 for(const aad of ['paxi-kyc:synthetic-submission:NIN','paxi-kyc-photo:synthetic-user:synthetic-request:NIN']){
  const encrypted=await ctx.encryptText(value,key,aad);assert.equal(await ctx.decryptText(encrypted.ciphertext,encrypted.iv,key,aad),value);await assert.rejects(()=>ctx.decryptText(encrypted.ciphertext,encrypted.iv,key,aad+'-wrong-owner'));assert(!encrypted.ciphertext.includes(value));
 }
 const source=fs.readFileSync(path.join(root,'supabase/functions/flutterwave-virtual-account/index.ts'),'utf8');assert(source.includes('String(secret.encryption_context || `paxi-kyc:${submission.id}:${submission.id_type}`)'));
 console.log('PASS: real AES-GCM encryption/decryption with legacy and photo contexts; altered identity context rejected; virtual-account reader keeps the legacy fallback. Synthetic data only, no provider call.');
})().catch(e=>{console.error(e);process.exitCode=1});
