import { test,expect } from "@playwright/test";
const origin="http://127.0.0.1:3101";
const headers={Origin:origin};
test("API denies unauthenticated reads and writes; rejects cross-origin login",async({request})=>{
 for(const url of ["/api/auth/me","/api/profile/student-a","/api/admin/users","/api/teaching/ntunhs-1151-111200002011A0"])expect((await request.get(url)).status()).toBe(401);
 expect((await request.patch("/api/profile/student-a",{headers,data:{displayName:"bad",privateNote:"bad",version:1}})).status()).toBe(401);
 expect((await request.post("/api/auth/demo",{headers:{Origin:"https://example.com"},data:{accountId:"admin"}})).status()).toBe(403);
 expect((await request.post("/api/auth/demo",{headers,data:{accountId:"student-a",role:"ADMIN"}})).status()).toBe(422);
});
test("all five accounts receive server roles; cookie flags and no-store present",async({request})=>{
 for(const [accountId,role] of [["student-a","STUDENT"],["student-b","STUDENT"],["teacher-a","TEACHER"],["teacher-b","TEACHER"],["admin","ADMIN"]]){
 const response=await request.post("/api/auth/demo",{headers,data:{accountId}});expect(response.status()).toBe(200);const cookie=response.headers()["set-cookie"];expect(cookie).toContain("HttpOnly");expect(cookie).toContain("SameSite=strict");
 const me=await request.get("/api/auth/me");expect((await me.json()).user.role).toBe(role);expect(me.headers()["cache-control"]).toContain("no-store");
 expect((await request.get("/api/admin/users")).status()).toBe(role==="ADMIN"?200:403);
 await request.post("/api/auth/logout",{headers});expect((await request.get("/api/auth/me")).status()).toBe(401);
 }
});
test("forged IDs, profile role injection, stale writes and teacher scope rejected",async({request})=>{
 await request.post("/api/auth/demo",{headers,data:{accountId:"student-b"}});
 expect((await request.get("/api/profile/student-a")).status()).toBe(403);
 expect((await request.patch("/api/profile/student-a",{headers,data:{displayName:"bad",privateNote:"bad",version:1}})).status()).toBe(403);
 const profile=(await (await request.get("/api/profile/student-b")).json()).profile;
 expect((await request.patch("/api/profile/student-b",{headers,data:{displayName:"B",privateNote:"B",version:profile.version,role:"ADMIN"}})).status()).toBe(422);
 expect((await request.patch("/api/profile/student-b",{headers,data:{displayName:profile.displayName,privateNote:profile.privateNote,version:profile.version}})).status()).toBe(200);
 expect((await request.patch("/api/profile/student-b",{headers,data:{displayName:"stale",privateNote:"stale",version:profile.version}})).status()).toBe(409);
 await request.post("/api/auth/demo",{headers,data:{accountId:"teacher-b"}});
 expect((await request.get("/api/teaching/ntunhs-1151-111200002011A0")).status()).toBe(403);expect((await request.get("/api/teaching/ntunhs-1151-111200002011C0")).status()).toBe(200);
});
test("browser login, save and reload, logout and protected-page redirect",async({page})=>{
 const errors:string[]=[];page.on("pageerror",error=>errors.push(error.message));page.on("console",message=>{if(message.type()==="error"&&message.text().includes("unstable value"))errors.push(message.text());});
 await page.goto("/login");await expect(page.getByText("非官方私人測試平台｜公開課程快照與模擬資料分別標示｜校務操作僅本站模擬",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:/學生 A 查看自己的/}).click();await expect(page).toHaveURL(/dashboard/);await expect(page.getByRole("heading",{name:"本站作業待辦"})).toBeVisible();
 await page.goto("/profile");await expect(page.getByRole("heading",{name:"個人中心",exact:true})).toBeVisible();await page.getByLabel("本站顯示名稱").click();await expect(page.getByLabel("本站顯示名稱")).toBeFocused();await page.keyboard.press("Tab");await expect(page.getByLabel("私人測試備註")).toBeFocused();await page.getByLabel("私人測試備註").fill("P1 瀏覽器持久化測試");await page.getByRole("button",{name:"儲存本站資料"}).click();await expect(page.getByRole("status")).toHaveText("本站模擬完成，未送交學校");await page.reload();await expect(page.getByLabel("私人測試備註")).toHaveValue("P1 瀏覽器持久化測試");
 await page.getByRole("button",{name:"登出本站"}).click();await expect(page).toHaveURL(/login/);await page.goto("/dashboard");await expect(page).toHaveURL(/login/);
 await page.getByRole("button",{name:/學生 B 獨立資料/}).click();await expect(page).toHaveURL(/dashboard/);await page.goto("/profile");await expect(page.getByLabel("私人測試備註")).not.toHaveValue("P1 瀏覽器持久化測試");expect(errors).toEqual([]);
});
test("mobile 360 / tablet 768 / desktop 1440 have usable navigation and no page overflow",async({page})=>{
 for(const width of [360,768,1440]){
 await page.setViewportSize({width,height:900});await page.goto("/login");await page.getByRole("button",{name:/教師 A 僅查看/}).click();await expect(page).toHaveURL(/dashboard/);
 if(width<=700)await page.getByText("開啟工作區導覽",{exact:true}).click();await page.getByRole("link",{name:"教師工作區",exact:true}).click();await expect(page.getByRole("heading",{name:"逐課請假審核",exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:`test-results/p1-teacher-${width}.png`,fullPage:true});await page.getByRole("button",{name:"登出本站"}).click();await expect(page).toHaveURL(/login/);
 }
});
test("unknown route renders a meaningful 404",async({page})=>{const response=await page.goto("/does-not-exist-p1");expect(response?.status()).toBe(404);await expect(page.getByRole("heading",{name:"找不到這個頁面"})).toBeVisible();});
