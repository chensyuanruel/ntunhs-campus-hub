export function startInsights($, courses, normal) {
  const choice = "hub.stats.v1",
    visitor = "hub.browser.v1";
  let enabled = false,
    id = "",
    feedbackId = "",
    lastAction = Date.now(),
    lastPing = 0;
  const newId = () => crypto.randomUUID();
  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function save(key, v) {
    try {
      if (v) localStorage.setItem(key, v);
      else localStorage.removeItem(key);
    } catch {}
  }
  function consent(v) {
    enabled = v === "yes";
    $("metricsChoice").hidden = !!v;
    $("statsOpt").checked = enabled;
    if (enabled) {
      id = read(visitor) || newId();
      save(visitor, id);
      lastAction = Date.now();
      record("pulse");
    } else {
      id = "";
      save(visitor, null);
    }
  }
  const post = (path, payload) =>
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify(payload),
      keepalive: true,
      signal: AbortSignal.timeout(15000),
    });
  function record(action, course = "") {
    if (!enabled || document.hidden) return;
    lastPing = Date.now();
    post("/pulse", {
      id,
      action,
      course,
      device:
        (navigator.userAgentData?.mobile ??
        /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))
          ? "mobile"
          : "desktop",
    }).catch(() => {});
  }
  $("allowStats").onclick = () => {
    save(choice, "yes");
    consent("yes");
  };
  $("skipStats").onclick = () => {
    save(choice, "no");
    consent("no");
  };
  $("statsOpt").onchange = () =>
    ($("statsOpt").checked ? $("allowStats") : $("skipStats")).click();
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === choice) consent(read(choice));
  });
  consent(read(choice));
  function active() {
    if (document.hidden) return;
    lastAction = Date.now();
    if (lastAction - lastPing >= 25000) record("pulse");
  }
  for (const type of ["pointerdown", "keydown", "scroll", "visibilitychange"])
    document.addEventListener(type, active, { passive: true });
  setInterval(() => {
    if (Date.now() - lastAction < 25000 && Date.now() - lastPing >= 25000)
      record("pulse");
  }, 5000);
  let timer;
  $("q").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = normal($("q").value);
      if (!enabled || !q) return;
      const course = courses.find((c) => normal(c.name) === q || c.code === q);
      record("search", course?.code || "");
    }, 900);
  });
  document.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (["ics", "simulate", "when", "auto"].includes(b.id)) record(b.id);
      if (
        ["browse", "plan", "guide", "books", "student", "teacher"].includes(
          b.dataset.view,
        )
      )
        record(b.dataset.view);
    },
    true,
  );
  $("giveFeedback").onclick = () => {
    $("sentStatus").textContent = "";
    $("siteFeedback").showModal();
  };
  $("closeFeedback").onclick = () => $("siteFeedback").close();
  for (const field of ["stars", "comment", "category"])
    $(field).oninput = () => {
      feedbackId = "";
    };
  $("sendFeedback").onclick = async () => {
    const text = $("comment").value.trim(),
      stars = Number($("stars").value),
      button = $("sendFeedback");
    if (!text || !stars) {
      $("sentStatus").textContent = "請選擇評分並寫下意見。";
      return;
    }
    feedbackId ||= newId();
    button.disabled = true;
    for (const field of ["stars", "comment", "category"])
      $(field).disabled = true;
    $("sentStatus").textContent = "正在送出…";
    try {
      const r = await post("/feedback", {
        ticket: feedbackId,
        stars,
        text,
        kind: $("category").value,
      });
      if (!r.ok) {
        $("sentStatus").textContent =
          r.status === 429
            ? "送出次數過多，請稍後再試。"
            : r.status === 400
              ? "請移除個資並檢查內容。"
              : "暫時無法確認收件，請稍後重試。";
        return;
      }
      $("comment").value = "";
      $("stars").value = "";
      feedbackId = "";
      $("sentStatus").textContent = "已送達網站擁有者，謝謝你的回饋！";
    } catch {
      $("sentStatus").textContent = "無法確認收件，請稍後重試。";
    } finally {
      button.disabled = false;
      for (const field of ["stars", "comment", "category"])
        $(field).disabled = false;
    }
  };
}
