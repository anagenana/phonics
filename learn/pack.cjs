// Run with Node and esbuild installed whenever app.js, sync.js, weekly.json or style.css changes.
const fs=require('node:fs'),esbuild=require('esbuild'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const js=esbuild.transformSync(read("sync.js")+"\n;\n"+read("app.js"),{target:'es2017',format:'iife',charset:'utf8',minify:true,legalComments:'none'}).code
const css=read('style.css')
const seed=JSON.stringify(JSON.parse(read("weekly.json"))).replace(/</g,'\\u003c')
if(/<\/script/i.test(js)||/<\/style/i.test(css))throw Error("Unexpected markup")
const html=read('shell.html.in').replace("/*YQ_INLINE_STYLE*/",()=>css).replace("__YQ_LESSONS__",()=>seed).replace("/*YQ_INLINE_JS*/",()=>js)
fs.writeFileSync(path.join(__dirname,'index.html'),html)
console.log("Learning station",Buffer.byteLength(html),"bytes")

