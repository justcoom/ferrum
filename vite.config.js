import {modelAssets} from './model-assets.js'
import {defineConfig} from 'vite'
import {VitePWA} from 'vite-plugin-pwa'
const version=process.env.GITHUB_SHA?.slice(0,7)||'local'
export default defineConfig({define:{__FERRUM_VERSION__:JSON.stringify(version)},base:process.env.FERRUM_BASE || '/',worker:{plugins:()=>[modelAssets()]},plugins:[{...modelAssets(),apply:'serve'},VitePWA({
 registerType:'autoUpdate',injectRegister:false,
 manifest:{name:'Ferrum',short_name:'Ferrum',lang:'ru',theme_color:'#170e0e',background_color:'#121110',display:'standalone',icons:[{src:'wings.png',type:'image/png',sizes:'512x512'}]},
 workbox:{skipWaiting:true,clientsClaim:true,globPatterns:['**/*.{js,mjs,css,html,png,jpg,svg,woff2}'],maximumFileSizeToCacheInBytes:6000000}
})]})
