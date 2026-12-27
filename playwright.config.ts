import { defineConfig,devices } from "@playwright/test";
const origin=process.env.CAMPUS_TEST_ORIGIN??"http://127.0.0.1:3101";
const port=new URL(origin).port;
export default defineConfig({
 reporter:[["list"],["html",{open:"never"}],["json",{outputFile:".apcc-state/course-e2e-results.json"}]],
 testDir:"./tests/e2e",fullyParallel:false,workers:1,retries:0,
 use:{baseURL:origin,trace:"retain-on-failure"},
 webServer:{command:`npm run dev -- --hostname 127.0.0.1 --port ${port}`,url:`${origin}/login`,reuseExistingServer:false,timeout:120000,env:{DATABASE_URL:"file:./prisma/p1-test.db",APP_ENV:"test",DEMO_AUTH:"true",APP_ORIGIN:origin}},
 projects:[{name:"chromium",use:{...devices["Desktop Chrome"],...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})}}],
});
