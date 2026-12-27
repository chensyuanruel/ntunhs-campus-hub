import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [360, 1366]) {
    const p = await browser.newPage({
      viewport: { width, height: 820 },
      acceptDownloads: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(3500);
    await p.goto(process.argv[2]);
    const click = (s) => p.locator(s).first().click();
    const nav = async (id) => {
      await click("nav [data-view=" + id + "]");
      await fits(id);
    };
    const fits = async (label) =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        label + " overflow",
      );
    const submit = async (id, values = {}) => {
      const f = p.locator("form[data-form=" + id + "]").first();
      for (const [name, v] of Object.entries(values))
        await f.locator("[name=" + name + "]").fill(v);
      await f.locator("button").click();
    };
    const visible = (t) => p.getByText(t, { exact: false }).first().waitFor();
    await visible("1,274");
    await fits("home");
    await p.selectOption("#major", "資訊管理系日間部四技");
    await p.selectOption("#year", "1");
    await click("#auto");
    await visible("復原排課");
    assert(+(await p.innerText("#count")) > 0);
    console.log(width, await p.innerText("#credits"));
    await fits("plan");
    await click("#reason button");
    assert.equal(await p.innerText("#count"), "0");
    await nav("teacher");
    await submit("task", { name: "驗收作業", text: "驗收要求" });
    await submit("note", { name: "範例講義", text: "教材內容" });
    await nav("student");
    await visible("驗收要求");
    const dl = p.waitForEvent("download");
    await click("[data-action=download]");
    assert.equal((await dl).suggestedFilename(), "lecture.txt");
    await submit("answer", { text: "驗收回答" });
    await submit("leave", { date: "2026-12-28", text: "示範假單" });
    await submit("grade", { text: "評量示範" });
    await submit("feedback", { text: "意見示範" });
    await submit("reserve", { date: "2026-12-28" });
    await visible("取消預約");
    await nav("teacher");
    await visible("驗收回答");
    await visible("評量示範");
    await submit("mark", { score: "92", text: "評語示範" });
    await submit("review", { text: "審核通過" });
    await p.reload();
    await nav("student");
    await visible("92 分");
    await visible("審核通過");
    await nav("books");
    await p.fill("#bookQuery", "系統分析");
    await click("[data-action=borrow]");
    await click("[data-action=renew]");
    await visible("已續借");
    await click("[data-action=return]");
    await click("[data-action=all]");
    await click('[data-action=borrow][data-index="1"]');
    await visible("取消預約");
    await nav("admin");
    await submit("user", { name: "驗收學生" });
    await visible("驗收學生");
    await click("[data-action=toggleUser]");
    await nav("student");
    await visible("此角色已停用");
    await nav("admin");
    await click("[data-action=owner]");
    await click("[data-action=toggleUser]");
    await submit("reply", { text: "回覆示範" });
    await nav("student");
    await visible("回覆示範");
    await click("[data-action=out]");
    await submit("login");
    await visible("作業與成績");
    assert.deepEqual(errors, []);
    console.log("PASS workspace", width);
    await p.close();
  }
} finally {
  await browser.close();
}
