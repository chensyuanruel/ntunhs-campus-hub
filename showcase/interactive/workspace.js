// Public teaching sandbox. No production identity, credentials or network writes.
export function createDesk({ term, $, escapeText: h, chosen, times, flash }) {
  const key = term === "115-2" ? "ntunhs-work-demo-v1.1152" : "ntunhs-work-demo-v1";
  const roles = {
    student: "學生",
    teacher: "教師",
    admin: "課程管理員",
    owner: "帳號管理員",
  };
  const books = [
    ["系統分析與設計", "資訊管理 · 鄭同學", "312.2", 2],
    ["護理學導論", "護理系 · 林老師", "419", 0],
    ["基礎生理學", "醫學 · 王老師", "397", 3],
    ["R語言與健康資料分析", "統計 · 吳老師", "510", 2],
    ["公共衛生與流行病學", "健康 · 林老師", "412", 1],
    ["心理學概論", "心理 · 李老師", "170", 0],
    ["資料庫系統", "資訊管理 · 張老師", "312.7", 1],
    ["人工智慧與機器學習", "資訊 · 李老師", "312.8", 1],
  ];
  const initial = {
    users: Object.keys(roles).map((role, i) => ({
      role,
      name: ["小晴", "林老師", "教務處", "資訊中心"][i],
      active: true,
    })),
    tasks: [
      {
        name: "系統分析 · 繪製使用案例圖",
        text: "選擇一個校園流程，列出角色與主要步驟。",
      },
    ],
    notes: [
      {
        name: "第一週 · 需求分析",
        text: "先確認使用者和目標，再列出主要流程、替代流程及驗收條件。",
      },
    ],
    news: ["本週請完成系統分析作業，並確認試排課表。"],
    leaves: [],
    loans: {},
    feedback: [],
    events: [],
    log: [],
    rooms: [],
    grades: [],
    roll: [],
    portfolio: [],
    version: 1,
  };
  let db = initial,
    view = "",
    role = "admin",
    query = "",
    filter = "all";
  try {
    db = JSON.parse(localStorage.getItem(key)) || initial;
  } catch {
    flash("目前僅能暫存");
  }
  const now = () =>
    new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" });
  function audit(action) {
    if (action.startsWith("發布 ") || action.startsWith("下架 ")) {
      db.version++;
      if ($("version")) $("version").textContent = "目錄版本 " + db.version;
    }
    db.log.unshift(
      now() +
        " · " +
        (view === "admin" ? roles[role] : roles[view] || "讀者") +
        " · " +
        action,
    );
    try {
      localStorage.setItem(key, JSON.stringify(db));
    } catch {
      flash("儲存失敗，重新整理可能遺失操作。");
    }
  }
  const block = (title, body) =>
    "<section><h2>" + title + "</h2>" + body + "</section>";
  const list = (items, fn) =>
    items
      .map((x, i) => '<div class="record">' + fn(x, i) + "</div>")
      .join("") || "<small>目前沒有紀錄</small>";
  const button = (a, i, label) =>
    '<button data-action="' +
    a +
    '" data-index="' +
    i +
    '">' +
    label +
    "</button>";
  const field = (name, label, type = "text") =>
    "<label>" +
    label +
    '<input name="' +
    name +
    '" type="' +
    type +
    '" required maxlength="120" ' +
    (type === "number" ? 'min="0" max="100"' : "") +
    "></label>";
  const area = (label) =>
    "<label>" +
    label +
    '<textarea required maxlength="3000" name="text"></textarea></label>';
  const form = (a, body, label, i = 0) =>
    '<form data-form="' +
    a +
    '" data-index="' +
    i +
    '">' +
    body +
    '<button class="main">' +
    label +
    "</button></form>";
  const options = (name, items) =>
    '<select aria-label="' +
    name +
    '" name="' +
    name +
    '">' +
    items.map((s) => "<option>" + h(s) + "</option>").join("") +
    "</select>";
  const status = (x) => '<span class="pill">' + h(x) + "</span>";
  const hero = (title, sub) =>
    '<div class="hero"><p>' + h(term) + '　／　示範資料 · 同一瀏覽器共用，請勿輸入個資或真實密碼</p><h1>' +
    h(title) +
    "</h1><p>" +
    h(sub) +
    "</p></div>";
  const profile = (i) =>
    block(
      "個人設定",
      form(
        "profile",
        field("name", "新顯示名稱") +
          field(
            "pin",
            "本頁示範碼（4 位虛構數字，重新整理即清除）",
            "password",
          ).replace(
            'required maxlength="120"',
            'pattern="[0-9]{4}" maxlength="4"',
          ),
        "儲存設定",
        i,
      ) + button("out", i, "登出示範角色"),
    );
  const locked = new Set(),
    pins = new Map();
  const course = () =>
    options("course", ["系統分析與設計", ...chosen().map((c) => c.name)]);
  const attach =
    '<label>附加示範檔（PDF 或純文字，限 200 KB）<input type="file" name="attachment" accept=".pdf,.txt"></label>';
  const attachment = (x, a, i) =>
    x.file ? button(a, i, "下載附件 · " + h(x.file.name)) : "";
  function download(file) {
    const a = document.createElement("a");
    a.href = file.data;
    a.download = file.name;
    a.click();
  }
  const menu = '<div class="tools" id="jump"></div>';

  function learning(t) {
    const i = Number(t);
    return (
      hero(
        db.users[i].name + " · " + roles[view] + "工作區",
        t
          ? "發布教材、批改作業或審核假單，學生頁會同步更新。"
          : "系統分析與設計 · " +
              db.tasks.filter((a) => !a.answer).length +
              " 份待交作業",
      ) +
      menu +
      '<div class="tiles">' +
      block(
        "作業與成績",
        (t
          ? form(
              "task",
              course() + field("name", "作業名稱") + area("題目與繳交說明"),
              "發布作業",
            )
          : "") +
          list(
            db.tasks,
            (x, j) =>
              "<b>" +
              h((x.course || "系統分析與設計") + " · " + x.name) +
              "</b><p>" +
              h(x.text) +
              "</p>" +
              status(
                x.score != null
                  ? x.score + " 分"
                  : x.answer
                    ? "已繳交"
                    : "待繳",
              ) +
              (x.answer
                ? "<p>回答 · " +
                  h(x.answer) +
                  "<br>" +
                  h(x.at) +
                  "</p>" +
                  attachment(x, "answerFile", j)
                : "") +
              (x.comment ? "<p>回饋 · " + h(x.comment) + "</p>" : "") +
              (t
                ? x.answer
                  ? form(
                      "mark",
                      field("score", "分數", "number") + area("評語"),
                      "儲存批改",
                      j,
                    )
                  : ""
                : x.score == null
                  ? form(
                      "answer",
                      area("我的回答") + attach,
                      x.answer ? "重新繳交" : "繳交作業",
                      j,
                    )
                  : ""),
          ),
      ) +
      block(
        t ? "請假審核" : "線上請假",
        (!t
          ? form(
              "leave",
              course() +
                field("date", "日期", "date") +
                options(
                  "period",
                  Array.from({ length: 14 }, (_, i) => "第" + (i + 1) + "節"),
                ) +
                options("exam", ["無考試", "有考試"]) +
                options("kind", ["事假", "病假", "公假"]) +
                area("示範事由"),
              "送出假單",
            )
          : "") +
          list(
            db.leaves,
            (x, j) =>
              h(
                db.users[0].name +
                  " · " +
                  [x.course, x.date, x.period, x.exam, x.kind].join(" "),
              ) +
              " " +
              status(x.status) +
              "<p>" +
              h(x.text) +
              "</p>" +
              h(x.reply || "") +
              (x.status === "待審核"
                ? t
                  ? form(
                      "review",
                      options("decision", ["核准", "退回"]) + area("審核意見"),
                      "確認審核",
                      j,
                    )
                  : button("withdraw", j, "撤回假單")
                : ""),
          ),
      ) +
      block(
        "課程教材",
        (t
          ? form(
              "note",
              course() + field("name", "教材標題") + area("講義內容") + attach,
              "發布教材",
            )
          : "") +
          list(
            db.notes,
            (x, j) =>
              "<b>" +
              h((x.course || "系統分析與設計") + " · " + x.name) +
              "</b><p>" +
              h(x.text) +
              "</p>" +
              button("download", j, "下載講義") +
              attachment(x, "noteFile", j) +
              (t ? button("editNote", j, "編輯講義") : ""),
          ),
      ) +
      block(
        "公告與通知",
        (t ? form("news", area("課程公告"), "發布公告") : "") +
          list(db.news, h),
      ) +
      block(
        "出席紀錄",
        (t
          ? form(
              "roll",
              field("date", "上課日期", "date") +
                options("result", ["出席", "遲到", "缺席", "請假"]),
              "登記出席",
            )
          : "") + list(db.roll, (x) => h(x.date + " · " + x.result)),
      ) +
      block(
        "行事曆與課程",
        form(
          "event",
          field("date", "日期", "date") + field("name", "活動名稱"),
          "加入行事曆",
        ) +
          list(
            db.events,
            (x, j) =>
              h(x.date + " " + x.name) + button("removeEvent", j, "移除"),
          ) +
          list(chosen(), (c) => h(c.name + " · " + times(c))) +
          '<button data-view="plan">查看週課表</button>',
      ) +
      block(
        "教學評量",
        t
          ? list(db.grades, (x) => h(x.rating + " 星 · " + x.text))
          : form(
              "grade",
              options("rating", ["5", "4", "3", "2", "1"]) + area("課程意見"),
              "送出評量",
            ),
      ) +
      block(
        "預約空間",
        form(
          "reserve",
          options("room", ["討論室 A", "討論室 B"]) +
            field("date", "日期", "date") +
            options("hour", ["10:00", "13:00", "15:00"]),
          "預約",
        ) +
          list(
            db.rooms,
            (x, j) =>
              h(x.room + " " + x.date + " " + x.hour) +
              button("cancelRoom", j, "取消預約"),
          ),
      ) +
      block(
        "校園意見箱（僅本機演練）",
        form("feedback", area("意見"), "提出意見") +
          list(db.feedback, (x) => h(x.text + " · " + (x.reply || "待回覆"))),
      ) +
      (t
        ? ""
        : block(
            "學習歷程與學分",
            "<strong>已修 6 學分 · 試排 " +
              chosen().reduce((n, c) => n + c.credits, 0) +
              " 學分</strong><p>示範成績單 · 程式設計 85／3 學分、資料庫 90／3 學分。試排不列入已修。</p>" +
              form(
                "portfolio",
                field("name", "作品名稱") + area("成果與反思"),
                "保存作品",
              ) +
              list(
                db.portfolio,
                (x, j) =>
                  h(x.name + " · " + x.text) +
                  button("deleteWork", j, "移除作品"),
              ),
          )) +
      profile(i) +
      "</div>"
    );
  }
  function library() {
    return (
      hero("圖書館", "以下為虛構書目與借閱狀態，校方即時館藏需至館方核對。") +
      '<section class="row"><input type="search" id="bookQuery" aria-label="查詢館藏" placeholder="書名、作者、索書號" value="' +
      h(query) +
      '"><button data-action="all">全部館藏</button><button data-action="mine">借閱與預約</button><a target="_blank" rel="noopener" href="https://library.ntunhs.edu.tw/">學校圖書館 ↗</a></section><div class="tiles" id="shelf"></div>'
    );
  }
  function shelf() {
    $("shelf").innerHTML =
      books
        .map(([title, author, no, n], i) => {
          const l = db.loans[i];
          if (
            (filter === "mine" && !l) ||
            (query &&
              !(
                [title, author, no]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.toLowerCase()) ||
                title.includes(query.slice(0, 2))
              ))
          )
            return "";
          return block(
            h(title),
            h(author + " · " + no) +
              "<p>示範可借 " +
              (n - Number(!!l && n > 0)) +
              " 本</p>" +
              (l
                ? n
                  ? "到期 " +
                    h(l.due) +
                    (l.renewed
                      ? " · 已續借"
                      : button("renew", i, "續借 14 天")) +
                    button("return", i, "歸還")
                  : "已預約 " + button("return", i, "取消預約")
                : button("borrow", i, n ? "借閱" : "預約")),
          );
        })
        .join("") ||
      "<section>沒有符合的示範館藏，可清除條件或前往學校圖書館查詢。</section>";
  }
  function management() {
    const owner = role === "owner";
    return (
      hero(
        roles[role],
        owner
          ? "管理示範帳號、重設示範碼及回覆意見。"
          : "管理學生及課程。匯入、編輯與下架在下方。",
      ) +
      button("course", 0, "課程管理員") +
      button("owner", 0, "帳號管理員") +
      menu +
      '<div class="tiles">' +
      block(
        "帳號管理",
        '<input type="search" id="userFind" placeholder="搜尋姓名或角色" aria-label="搜尋帳號">' +
          form(
            "user",
            field("name", "顯示名稱") +
              (owner ? options("kind", Object.values(roles)) : ""),
            owner ? "建立示範帳號" : "新增學生",
          ) +
          list(db.users, (u, j) =>
            !owner && u.role !== "student"
              ? ""
              : h(u.name + " · " + roles[u.role]) +
                " " +
                status(u.active ? "啟用" : "停用") +
                (j === 3
                  ? ""
                  : (u.active || owner
                      ? button("toggleUser", j, u.active ? "停用" : "啟用")
                      : "") +
                    (owner ? button("resetPin", j, "重設示範碼") : "")),
          ),
      ) +
      (owner
        ? block(
            "意見處理",
            list(
              db.feedback,
              (x, j) =>
                h(x.text) +
                (x.reply ? h(x.reply) : form("reply", area("答覆"), "回覆", j)),
            ),
          )
        : "") +
      profile(owner ? 3 : 2) +
      block("最近操作", list(db.log.slice(0, 8), h)) +
      "</div>"
    );
  }
  function showDesk(v) {
    view = v;
    const d = $("desk"),
      m = $("management");
    d.hidden = !["student", "teacher", "books"].includes(v);
    d.replaceChildren();
    m.replaceChildren();
    if (d.hidden && v !== "admin") return;
    const i =
      v === "admin" ? (role === "admin" ? 2 : 3) : v === "student" ? 0 : 1;
    const target = v === "admin" ? m : d;
    const blocked = locked.has(i) || !db.users[i].active;
    for (const el of $("admin").children)
      if (el !== m) el.hidden = role === "owner" || blocked;
    if (v === "books") {
      d.innerHTML = library();
      $("bookQuery").oninput = () => {
        query = $("bookQuery").value.trim();
        filter = "all";
        shelf();
      };
      shelf();
    } else if (blocked) {
      target.innerHTML =
        hero(
          roles[db.users[i].role],
          db.users[i].active ? "示範角色已登出" : "此角色已停用",
        ) +
        (db.users[i].active
          ? form(
              "login",
              pins.has(i) ? field("pin", "示範碼", "password") : "",
              "登入示範角色",
              i,
            )
          : "") +
        (v === "admin"
          ? button(role === "owner" ? "course" : "owner", 0, "切換管理角色")
          : "");
    } else {
      target.innerHTML =
        v === "admin" ? management() : learning(v === "teacher");
      if ($("userFind"))
        $("userFind").oninput = () => {
          for (const el of $("userFind")
            .closest("section")
            .querySelectorAll(".record"))
            el.hidden = !el.textContent.includes($("userFind").value);
        };
      if ($("jump"))
        for (const title of (v === "admin"
          ? $("admin")
          : target
        ).querySelectorAll("section h2")) {
          const b = document.createElement("button");
          b.textContent = title.textContent;
          b.onclick = () => title.scrollIntoView({ block: "start" });
          $("jump").append(b);
        }
      if ($("version")) $("version").textContent = "目錄版本 " + db.version;
    }
  }
  function save(label) {
    audit(label);
    showDesk(view);
    flash(label);
  }
  for (const root of [$("desk"), $("management")]) {
    root.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target,
        x = Object.fromEntries(new FormData(f)),
        i = +f.dataset.index;
      const file = x.attachment;
      delete x.attachment;
      if (file?.size) {
        if (
          file.size > 204800 ||
          !/\.(txt|pdf)$/i.test(file.name) ||
          !["text/plain", "application/pdf"].includes(file.type)
        )
          return flash("限 200 KB 以下的 TXT 或 PDF");
        const data = await new Promise((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = () => resolve(null);
          r.readAsDataURL(file);
        });
        if (!data || !f.isConnected) return flash("附件讀取失敗，請重試");
        x.file = { data, name: file.name };
      }
      if (Object.values(x).some((s) => typeof s === "string" && !s.trim()))
        return flash("請填妥欄位");
      switch (f.dataset.form) {
        case "task":
          db.tasks.unshift(x);
          db.news.unshift("新作業 · " + x.name);
          break;
        case "note":
          db.notes.unshift(x);
          db.news.unshift("新教材 · " + x.name);
          break;
        case "answer":
          Object.assign(db.tasks[i], {
            answer: x.text,
            at: now(),
            file: x.file,
          });
          break;
        case "mark":
          Object.assign(db.tasks[i], { score: x.score, comment: x.text });
          db.news.unshift("已批改 · " + db.tasks[i].name);
          break;
        case "leave":
          db.leaves.unshift({ ...x, status: "待審核" });
          break;
        case "review":
          Object.assign(db.leaves[i], { status: x.decision, reply: x.text });
          db.news.unshift(x.date || db.leaves[i].date + " 假單已" + x.decision);
          break;
        case "roll":
          db.roll = [x, ...db.roll.filter((r) => r.date !== x.date)];
          break;
        case "portfolio":
          db.portfolio.unshift(x);
          break;
        case "grade":
          db.grades.unshift(x);
          break;
        case "news":
          db.news.unshift(x.text);
          break;
        case "feedback":
          db.feedback.unshift(x);
          break;
        case "reply":
          db.feedback[i].reply = x.text;
          break;
        case "event":
          db.events.push(x);
          db.events.sort((a, b) => a.date.localeCompare(b.date));
          break;
        case "reserve":
          if (
            db.rooms.some(
              (r) =>
                r.date === x.date && r.room === x.room && r.hour === x.hour,
            )
          )
            return flash("此時段已預約");
          db.rooms.push(x);
          break;
        case "user":
          if (db.users.some((u) => u.name === x.name)) return flash("名稱重複");
          db.users.push({
            name: x.name,
            role:
              role === "admin"
                ? "student"
                : Object.keys(roles).find((k) => roles[k] === x.kind),
            active: true,
          });
          break;
        case "profile":
          db.users[i].name = x.name;
          if (x.pin) pins.set(i, x.pin);
          break;
        case "login":
          if (pins.get(i) !== x.pin) return flash("示範碼不符");
          locked.delete(i);
          break;
        default:
          return;
      }
      save(f.querySelector("button").textContent + " · 已完成");
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-action]");
      if (!b) return;
      const i = Number(b.dataset.index),
        l = db.loans[i];
      switch (b.dataset.action) {
        case "deleteWork":
          db.portfolio.splice(i, 1);
          break;
        case "editNote": {
          const content = prompt("修改講義內容", db.notes[i].text);
          if (!content?.trim()) return;
          db.notes[i].text = content.slice(0, 3000);
          break;
        }
        case "noteFile":
          return download(db.notes[i].file);
        case "answerFile":
          return download(db.tasks[i].file);
        case "download": {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([db.notes[i].text], { type: "text/plain;charset=utf-8" }),
          );
          a.download = "lecture.txt";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 3000);
          return;
        }
        case "all":
        case "mine":
          filter = b.dataset.action;
          query = $("bookQuery").value = "";
          return shelf();
        case "borrow":
          db.loans[i] = {
            due: new Date(Date.now() + 14 * 86400000)
              .toISOString()
              .slice(0, 10),
          };
          break;
        case "renew":
          l.due = new Date(Date.parse(l.due) + 14 * 86400000)
            .toISOString()
            .slice(0, 10);
          l.renewed = true;
          break;
        case "return":
          delete db.loans[i];
          break;
        case "removeEvent":
          db.events.splice(i, 1);
          break;
        case "cancelRoom":
          db.rooms.splice(i, 1);
          break;
        case "withdraw":
          db.leaves[i].status = "已撤回";
          break;
        case "course":
        case "owner":
          role = b.dataset.action === "owner" ? "owner" : "admin";
          return showDesk("admin");
        case "toggleUser":
          if (
            i === 3 ||
            (role === "admin" &&
              (db.users[i].role !== "student" || !db.users[i].active))
          )
            return;
          db.users[i].active = !db.users[i].active;
          break;
        case "resetPin":
          if (role !== "owner") return;
          pins.delete(i);
          break;
        case "out":
          locked.add(i);
          break;
        default:
          return;
      }
      save(b.textContent + " · 已完成");
    });
  }
  return { showDesk, audit };
}
