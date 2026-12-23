import {copyFileSync,mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {X509Certificate} from 'node:crypto'
const ca=process.env.SBER_CA_FILE||'.ai/sber-root.pem'
const cert=new X509Certificate(readFileSync(ca))
if(!cert.ca||!cert.subject.includes('Russian Trusted Root CA'))throw Error('Check SBER_CA_FILE')
mkdirSync('.ai',{recursive:true})
const dir=mkdtempSync('.ai/yandex-')
mkdirSync(dir+'/app/server',{recursive:true})
for(const [a,b] of [['cloud/index.cjs','index.js'],['gigachat.js','app/gigachat.js'],['server/giga.js','app/server/giga.js'],[ca,'sber-root.pem']])copyFileSync(a,dir+'/'+b)
writeFileSync(dir+'/app/package.json','{"type":"module"}')
writeFileSync(dir+'/package.json','{"type":"commonjs","private":true}')
const archive=resolve('Ferrum-Cloud.zip')
writeFileSync(archive,execFileSync('zip',['-q','-r','-','.'],{cwd:dir}))
console.log(dir)
