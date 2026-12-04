/* =========================================================
   Senvàng AI — tương tác trang
   ========================================================= */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Header ---------- */
  var header = document.querySelector(".site-header");
  var navToggle = document.getElementById("navToggle");
  var navLinks = document.getElementById("navLinks");

  function onScroll() {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", function () {
      var open = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    navLinks.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        navLinks.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Reveal ---------- */
  var revealItems = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));

  if (!("IntersectionObserver" in window) || reduceMotion) {
    revealItems.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    revealItems.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Counters ---------- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count")) || 0;
    var prefix = el.getAttribute("data-prefix") || "";
    var suffix = el.getAttribute("data-suffix") || "";
    if (reduceMotion) {
      el.textContent = prefix + target + suffix;
      return;
    }
    var start = null;
    var duration = 1100;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased) + suffix;
      if (p < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  var counters = Array.prototype.slice.call(document.querySelectorAll("[data-count]"));
  if (!("IntersectionObserver" in window)) {
    counters.forEach(animateCount);
  } else {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          countObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countObserver.observe(el); });
  }

  /* ---------- Máy tính ROI ---------- */
  var FEE_MONTHLY = 2500000;
  var FEE_SETUP = 12000000;
  var HOUR_COST = 40000;
  var OPEN_DAYS = 26;
  var ADMIN_HOURS_DAY = 3.5;
  var CLOSE_BEFORE = 0.25;
  var CLOSE_AFTER = 0.30;
  var NOSHOW_CUT = 0.45;
  var WAITLIST_FILL = 0.40;

  var inBookings = document.getElementById("inBookings");
  var inNoshow = document.getElementById("inNoshow");
  var inTicket = document.getElementById("inTicket");

  function vnd(n) {
    return Math.round(n).toLocaleString("vi-VN") + "đ";
  }
  function num(n, digits) {
    return n.toLocaleString("vi-VN", { maximumFractionDigits: digits === undefined ? 1 : digits });
  }
  function setFill(input) {
    var min = parseFloat(input.min);
    var max = parseFloat(input.max);
    var val = parseFloat(input.value);
    var pct = ((val - min) / (max - min)) * 100;
    input.style.setProperty("--fill", pct + "%");
  }

  function calcROI() {
    if (!inBookings || !inNoshow || !inTicket) return;

    var bookings = parseFloat(inBookings.value);
    var noshowRate = parseFloat(inNoshow.value) / 100;
    var ticket = parseFloat(inTicket.value);

    var noShowSlots = bookings * noshowRate;
    var noShowAfter = bookings * (noshowRate * (1 - NOSHOW_CUT));
    var recovered = noShowSlots - noShowAfter;
    var gain1 = recovered * ticket;

    var filled = noShowAfter * WAITLIST_FILL;
    var gain2 = filled * ticket;

    var inbound = Math.round(bookings * (300 / 180));
    var extra = inbound * (CLOSE_AFTER - CLOSE_BEFORE);
    var gain3 = extra * ticket;

    var hoursBefore = ADMIN_HOURS_DAY * OPEN_DAYS;
    var hoursSaved = hoursBefore * 0.70;
    var gain4 = hoursSaved * HOUR_COST;

    var total = gain1 + gain2 + gain3 + gain4;
    var net = total - FEE_MONTHLY;
    var roi = net / FEE_MONTHLY;
    var payback = net > 0 ? Math.round((FEE_SETUP / net) * 30) : Infinity;

    document.getElementById("outBookings").textContent = num(bookings, 0);
    document.getElementById("outNoshow").textContent = num(noshowRate * 100, 0) + "%";
    document.getElementById("outTicket").textContent = vnd(ticket);

    document.getElementById("roiTotal").textContent = vnd(total);
    document.getElementById("roiBreak").textContent =
      "No-show " + num(noShowSlots) + " → " + num(noShowAfter) + " lượt · lấp thêm " + num(filled) + " chỗ trống";

    document.getElementById("roiG1").textContent = vnd(gain1);
    document.getElementById("roiG2").textContent = vnd(gain2);
    document.getElementById("roiG3").textContent = vnd(gain3);
    document.getElementById("roiG4").textContent = vnd(gain4);

    document.getElementById("roiNet").textContent = vnd(net);
    document.getElementById("roiRoi").textContent = net > 0 ? num(roi) + " lần" : "—";
    document.getElementById("roiPay").textContent = isFinite(payback) ? payback + " ngày" : "—";

    setFill(inBookings);
    setFill(inNoshow);
    setFill(inTicket);
  }

  [inBookings, inNoshow, inTicket].forEach(function (el) {
    if (!el) return;
    el.addEventListener("input", calcROI);
    setFill(el);
  });
  calcROI();

  /* ---------- Trợ lý AI ---------- */
  var demo = null;
  var panel = null;

  /* Gọi máy chủ AI thật. Nếu không có máy chủ (mở file trực tiếp,
     hosting tĩnh, hoặc lỗi mạng) thì trả về null và dùng kịch bản mẫu. */
  function askServer(text, history) {
    var ctrl = new AbortController();
    var timer = window.setTimeout(function () { ctrl.abort(); }, 14000);
    return fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: history || [] }),
      signal: ctrl.signal
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && d.reply) return { text: d.reply, handoff: !!d.handoff };
        return null;
      })
      .catch(function () { return null; })
      .then(function (v) {
        window.clearTimeout(timer);
        return v;
      });
  }

  if (window.SenvangChat) {
    var demoLog = document.getElementById("demoLog");
    if (demoLog) {
      demo = window.SenvangChat.create({
        log: demoLog,
        form: document.getElementById("demoForm"),
        input: document.getElementById("demoInput"),
        chips: document.getElementById("demoChips"),
        reset: document.getElementById("demoReset"),
        remote: askServer
      });
    }

    var panelLog = document.getElementById("panelLog");
    if (panelLog) {
      panel = window.SenvangChat.create({
        log: panelLog,
        form: document.getElementById("panelForm"),
        input: document.getElementById("panelInput"),
        chips: document.getElementById("panelChips"),
        remote: askServer
      });
    }
  }

  var fab = document.getElementById("chatFab");
  var chatPanel = document.getElementById("chatPanel");
  var chatClose = document.getElementById("chatClose");

  function openChat() {
    if (!chatPanel) return;
    chatPanel.classList.add("open");
    chatPanel.setAttribute("aria-hidden", "false");
    if (fab) fab.setAttribute("aria-expanded", "true");
    var input = document.getElementById("panelInput");
    if (input) window.setTimeout(function () { input.focus(); }, 260);
  }
  function closeChat() {
    if (!chatPanel) return;
    chatPanel.classList.remove("open");
    chatPanel.setAttribute("aria-hidden", "true");
    if (fab) fab.setAttribute("aria-expanded", "false");
  }
  function toggleChat() {
    if (!chatPanel) return;
    if (chatPanel.classList.contains("open")) closeChat(); else openChat();
  }

  if (fab) fab.addEventListener("click", toggleChat);
  if (chatClose) chatClose.addEventListener("click", closeChat);

  Array.prototype.forEach.call(document.querySelectorAll("[data-open-chat]"), function (btn) {
    btn.addEventListener("click", function () {
      openChat();
      if (chatPanel) {
        var y = chatPanel.getBoundingClientRect().top;
        if (y < 0) chatPanel.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeChat();
  });

  /* ---------- Toast ---------- */
  var toast = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove("show"); }, 4200);
  }

  /* ---------- Form liên hệ ---------- */
  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("cName");
      var phone = document.getElementById("cPhone");
      var spa = document.getElementById("cSpa");
      var city = document.getElementById("cCity");
      var note = document.getElementById("cNote");
      var btn = document.getElementById("sendBtn");
      var ok = true;

      [name, phone].forEach(function (field) {
        if (!field) return;
        var empty = !field.value.trim();
        field.classList.toggle("invalid", empty);
        if (empty) ok = false;
      });

      var digits = phone ? phone.value.replace(/[^0-9]/g, "") : "";
      if (digits.length > 0 && (digits.length < 9 || digits.length > 11)) {
        if (phone) phone.classList.add("invalid");
        ok = false;
      }

      if (!ok) {
        showToast("Chị ơi, cho em xin tên và số điện thoại để em gọi lại ạ.");
        return;
      }

      var payload = {
        name: name.value.trim(),
        phone: phone.value.trim(),
        spa: spa ? spa.value.trim() : "",
        city: city ? city.value : "",
        note: note ? note.value.trim() : ""
      };

      var oldLabel = btn ? btn.textContent : "";
      var fallback = document.getElementById("formFallback");
      var mailLink = document.getElementById("mailLink");
      if (fallback) fallback.hidden = true;
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Đang gửi…";
      }

      function showFallback() {
        if (mailLink) {
          var subject = "Yêu cầu khảo sát spa";
          var body =
            "Xin chào AI Doanh Nghiệp Việt,\n\n" +
            "Tôi là " + payload.name + ", điện thoại " + payload.phone + ".\n" +
            (payload.spa ? "Spa: " + payload.spa + "\n" : "") +
            (payload.city ? "Khu vực: " + payload.city + "\n" : "") +
            (payload.note ? "Tôi đang mất tiền ở: " + payload.note + "\n" : "") +
            "\nMong bên mình gọi lại giúp tôi.";
          mailLink.href = "mailto:hello@aidoanhngiepviet.com?subject=" +
            encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
        }
        if (fallback) fallback.hidden = false;
      }

      var ctrl = new AbortController();
      var timer = window.setTimeout(function () { ctrl.abort(); }, 15000);

      fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      })
        .then(function (r) {
          return r.json().then(function (d) { return { status: r.status, data: d }; },
            function () { return { status: r.status, data: null }; });
        })
        .then(function (res) {
          if (res.status === 200 && res.data && res.data.ok) {
            showToast("Đã gửi yêu cầu. Bên mình gọi lại trong 15 phút ạ.");
            contactForm.reset();
            Array.prototype.forEach.call(contactForm.querySelectorAll(".invalid"), function (el) {
              el.classList.remove("invalid");
            });
          } else {
            var msg = (res.data && res.data.error) || "Chưa gửi được. Chị gọi 0933 715 559 giúp em nhé.";
            showToast(msg);
            showFallback();
          }
        })
        .catch(function () {
          showToast("Chưa gửi được — chị gọi 0933 715 559 giúp em nhé.");
          showFallback();
        })
        .then(function () {
          window.clearTimeout(timer);
          if (btn) {
            btn.disabled = false;
            btn.textContent = oldLabel;
          }
        });
    });

    Array.prototype.forEach.call(contactForm.querySelectorAll("input, textarea"), function (field) {
      field.addEventListener("input", function () { field.classList.remove("invalid"); });
    });
  }

  /* ---------- Năm hiện tại ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();