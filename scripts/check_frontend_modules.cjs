const fs=require('fs'),path=require('path'),vm=require('vm');
const base=path.resolve(__dirname,'../site/assets'),cache=new Map();
const context=vm.createContext({});
function get(file){if(!cache.has(file))cache.set(file,new vm.SourceTextModule(fs.readFileSync(file,'utf8'),{identifier:file,context}));return cache.get(file)}
(async()=>{for(const file of fs.readdirSync(base).filter(n=>n.endsWith('.js'))){const module=get(path.join(base,file));if(module.status==='unlinked')await module.link((name,ref)=>{if(!name.startsWith('.'))throw Error(`Unbundled dependency: ${name}`);return get(path.resolve(path.dirname(ref.identifier),name))})}console.log(`PASS: ${cache.size} frontend modules parse and all static imports match their exports.`)})().catch(e=>{console.error(e);process.exitCode=1});
