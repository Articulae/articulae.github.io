import { resolve } from 'node:path'
import {defineConfig} from '@playwright/test'
const baseURL=process.env.ARTICULA_BASE_URL || 'http://localhost:3344'
const production=process.env.ARTICULA_BUILD==='1'
export default defineConfig({
 testDir:'./tests/e2e',
 fullyParallel:false,
 workers:1,
 timeout:55000,
 expect:{timeout:12000},
 use:{baseURL,viewport:{width:1280,height:800},screenshot:'only-on-failure',trace:'retain-on-failure',actionTimeout:12000},
 webServer:process.env.ARTICULA_BASE_URL?undefined:{
   command:'npm run '+(production?'start':'dev')+' -- --port 3344',
   url:baseURL,timeout:120000,
   env:{NEXT_TELEMETRY_DISABLED:'1',ENABLE_CLOUD_ASSESSMENT:'false',ENABLE_ADVANCED_ARTICULATION:'false'}
 },
 projects:[
  {name:'chromium',use:{browserName:'chromium',launchOptions:{args:[
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader',
    '--use-file-for-fake-audio-capture='+resolve(process.env.ARTICULA_FAKE_WAV||'tests/fixtures/i-think-so.wav')
  ]}}},
  {name:'firefox',testMatch:/shared\.spec\.ts/,use:{browserName:'firefox',launchOptions:{firefoxUserPrefs:{'media.navigator.streams.fake':true,'media.navigator.permission.disabled':true}}}},
  {name:'webkit',testMatch:/shared\.spec\.ts/,use:{browserName:'webkit',headless:process.env.ARTICULA_GTK!=='1'}}
 ]
})
