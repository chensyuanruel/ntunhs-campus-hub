import { defineConfig,devices } from "@playwright/test";
export default defineConfig({
 reporter:[["list"],["html",{open:"never"}],["json",{outputFile:".apcc-state/course-e2e-results.json"}]],
 testDir:"./tests/e2e",fullyParallel:false,workers:1,retries:0,
 use:{baseURL:"http://127.0.0.1:3101",trace:"retain-on-failure"},
 webServer:{command:"npm run dev -- --hostname 127.0.0.1 --port 3101",url:"http://127.0.0.1:3101/login",reuseExistingServer:false,timeout:120000,env:{DATABASE_URL:"file:./prisma/p1-test.db",APP_ENV:"test",DEMO_AUTH:"true",APP_ORIGIN:"http://127.0.0.1:3101"}},
 projects:[{name:"chromium",use:{...devices["Desktop Chrome"],...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})}}],
});
