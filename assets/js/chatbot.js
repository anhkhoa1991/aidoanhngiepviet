/* =========================================================
   Senvàng AI — trợ lý AI bản thử (mô phỏng kịch bản thật)
   Không gọi mạng. Toàn bộ phản hồi chạy trong trình duyệt.
   ========================================================= */
(function () {
  "use strict";

  /* Bỏ dấu để so khớp tiếng Việt không dấu ("bao nhieu", "dat lich") */
  function norm(s) {
    return (s || "")
      .toString()
      .toLowerCase()
      .replace(/đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* Ba điều bắt buộc: không bịa giá, không hứa giờ, biết lúc chuyển người */
  var RULES = {
    handoff: /(hoan tien|hoan lai|kien|bao cong an|dang to|lam hong|te qua|do qua|khong hai long|chuyen khoan tra lai)/,
    human: /(quan ly|gap quan ly|nguoi that|nhan vien that|tong dai|hotline)/,
    price: /(bao nhieu|gia bao|gia the|chi phi|hoc phi|bao nhieu tien|tien)/,
    slot: /(slot|lich trong|con cho|con trong|gio trong|lich|chieu mai|chieu nay|sang mai|ngay mai)/,
    book: /(dat lich|dat|giu cho|nhan lich|chuyen sang|dat giup)/,
    skin: /(mun|mun an|nam da|sạm|se o|skincare|lam da|tri mun|cham soc da|da em|da minh|da bi)/,
    address: /(o dau|dia chi|duong|may gio|dong cua|mo cua|mo may)/,
    thanks: /(cam on|thank|ok|oke|duoc roi|chot)/
  };

  var SERVICES = [
    { name: "làm da mụn", price: "350.000đ – 550.000đ/lần" },
    { name: "chăm sóc da chuyên sâu", price: "450.000đ – 650.000đ/lần" },
    { name: "trị nám, da sạm", price: "600.000đ – 900.000đ/lần" },
    { name: "massage body", price: "300.000đ – 450.000đ/lần" }
  ];

  function priceList() {
    var lines = SERVICES.map(function (s) { return "• " + s.name + ": " + s.price; });
    return "Dạ bên em có mấy nhóm chính ạ:\n" + lines.join("\n");
  }

  /**
   * Trả lời một tin nhắn.
   * Trả về { text, stage, handoff? }
   */
  function respond(raw, st) {
    var t = norm(raw);
    var stage = st.stage || "start";

    /* 1. Bắt buộc chuyển người — không để AI tự xử */
    if (RULES.handoff.test(t)) {
      return {
        handoff: true,
        stage: "handoff",
        text: "Em xin lỗi chị vì trải nghiệm chưa tốt ạ. Em chuyển chị sang bạn phụ trách ngay bây giờ — chị chờ em khoảng một phút nhé ạ."
      };
    }
    if (RULES.human.test(t)) {
      return {
        handoff: true,
        stage: "handoff",
        text: "Dạ em chuyển chị gặp bạn phụ trách ngay ạ. Chị giữ máy giúp em một chút nhé."
      };
    }

    /* 2. Giờ mở cửa, địa chỉ */
    if (RULES.address.test(t)) {
      return {
        stage: stage,
        text: "Dạ spa em ở 25 Nguyễn Thị Minh Khai, Quận 1 ạ. Mình mở cửa 9h00 – 20h00, chủ nhật làm đến 18h ạ. Chị muốn em giữ chỗ luôn không ạ?"
      };
    }

    /* 3. Hỏi giá — chưa báo giá, hỏi tình trạng trước */
    if (RULES.price.test(t)) {
      if (stage === "slot" || stage === "name") {
        return { stage: stage, text: priceList() + "\nChị muốn em xếp lịch cho dịch vụ nào ạ?" };
      }
      return {
        stage: "need",
        text: "Em chào chị ạ! Chị đang quan tâm dịch vụ nào bên em ạ? Chị cho em hỏi da mình hiện đang bị mụn ẩn hay khô sạm để em tư vấn đúng bước xử lý, tránh mình làm sai tốn tiền ạ."
      };
    }

    /* 4. Khách nói về da — tư vấn rồi mới báo giá */
    if (RULES.skin.test(t)) {
      if (stage === "name") {
        return { stage: "name", text: "Dạ em ghi nhận ạ. Chị cho em xin tên để em hoàn tất lịch nhé?" };
      }
      return {
        stage: "slot",
        text: "Dạ với da mụn ẩn thì mình nên làm sạch sâu và cân bằng da trước ạ, chưa nên can thiệp mạnh. Bên em có gói làm da mụn 350.000đ – 550.000đ/lần, tuỳ tình trạng ạ.\nEm thấy chiều mai 14h00 hoặc 16h30 còn kỹ thuật viên giỏi đang trống. Chị thuận tiện ca nào để em giữ chỗ ạ?"
      };
    }

    /* 5. Chọn giờ trong hai lựa chọn */
    var timeMatch = t.match(/\b(\d{1,2})h(\d{2})?\b/);
    if (timeMatch && (stage === "slot" || stage === "book")) {
      var hour = timeMatch[1] + "h" + (timeMatch[2] || "00");
      st.picked = hour;
      return {
        stage: "name",
        text: "Dạ em giữ " + hour + " cho chị ạ. Chị cho em xin tên và số điện thoại để em ghi lịch nhé?"
      };
    }

    /* 6. Hỏi còn slot không */
    if (RULES.slot.test(t) || RULES.book.test(t)) {
      if (stage === "name") {
        return { stage: "name", text: "Dạ em đang chờ tên của chị để ghi lịch ạ. Chị cho em xin tên nhé?" };
      }
      return {
        stage: "slot",
        text: "Dạ em kiểm tra lịch giúp chị ạ… Em thấy chiều mai 14h00 hoặc 16h30 còn kỹ thuật viên giỏi đang trống ạ. Chị thuận tiện ca nào để em giữ chỗ ạ?"
      };
    }

    /* 7. Khách đã chọn giờ, đang ở bước lấy tên */
    if (stage === "name") {
      var name = (raw || "").toString().trim().slice(0, 40)
        .replace(/^(chị|em|mình|anh|chú|cô|bro)\s+/i, "");
      if (!name) {
        return { stage: "name", text: "Dạ chị cho em xin tên để em ghi lịch nhé ạ?" };
      }
      var hour2 = st.picked || "14h00";
      return {
        stage: "done",
        text: "Dạ em ghi lịch cho chị " + name + " — " + hour2 + " ngày mai ạ. Em gửi tin xác nhận qua Zalo giúp chị nhé. Hẹn gặp chị ạ!"
      };
    }

    /* 8. Cảm ơn */
    if (RULES.thanks.test(t)) {
      return { stage: stage, text: "Dạ em cảm ơn chị ạ. Chị cần gì thêm cứ nhắn em nhé ạ." };
    }

    /* 9. Chào */
    if (/^(chào|chao|hello|hi|alo|chị ơi|em ơi)/.test(t) || stage === "start") {
      return {
        stage: "start",
        text: "Em chào chị ạ 👋 Em là trợ lý ảo của spa. Chị đang quan tâm dịch vụ nào ạ, hay chị muốn em kiểm tra lịch trống giúp mình?"
      };
    }

    /* 10. Không rõ ý */
    return {
      stage: stage,
      text: "Dạ em chưa rõ ý chị ạ. Chị cho em biết chị muốn hỏi về giá, muốn đặt lịch, hay cần gặp bạn phụ trách ạ?"
    };
  }

  /**
   * Gắn trợ lý vào một khung chat.
   * opts: { log, form, input, chips, reset, greeting }
   */
  function create(opts) {
    var log = opts.log;
    var form = opts.form;
    var input = opts.input;
    var busy = false;
    var st = { stage: "start", picked: null };
    var history = [];

    function scroll() {
      log.scrollTop = log.scrollHeight;
    }

    function addRow(mine) {
      var row = document.createElement("div");
      row.className = "msg-row" + (mine ? " mine" : "");
      if (!mine) {
        var av = document.createElement("span");
        av.className = "msg-avatar";
        av.textContent = "AI";
        row.appendChild(av);
      }
      log.appendChild(row);
      return row;
    }

    function addMsg(text, mine) {
      var row = addRow(mine);
      var b = document.createElement("div");
      b.className = "bubble " + (mine ? "in" : "out");
      b.textContent = text;
      row.appendChild(b);
      scroll();
      return row;
    }

    function addTyping() {
      var row = addRow(false);
      row.classList.add("is-typing");
      var t = document.createElement("div");
      t.className = "typing";
      t.innerHTML = "<span></span><span></span><span></span>";
      row.appendChild(t);
      scroll();
      return row;
    }

    function addHandoff(text) {
      var el = document.createElement("div");
      el.className = "handoff";
      el.textContent = text;
      log.appendChild(el);
      scroll();
    }

    function finish(typing, res, userText) {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      var local = respond(userText, st);
      st.stage = res && res.stage ? res.stage : local.stage;
      if (res && res.handoff) {
        addHandoff("Đã chuyển cho lễ tân · " + new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }));
      }
      var text = res && res.text ? res.text : local.text;
      addMsg(text, false);
      history.push({ role: "assistant", content: text });
      busy = false;
    }

    function send(text) {
      var clean = (text || "").toString().trim();
      if (!clean || busy) return;
      busy = true;
      addMsg(clean, true);
      history.push({ role: "user", content: clean });
      if (input) input.value = "";

      var typing = addTyping();
      var settled = false;

      function fallback() {
        if (settled) return;
        settled = true;
        finish(typing, respond(clean, st), clean);
      }

      if (typeof opts.remote === "function") {
        var timer = window.setTimeout(fallback, 15000);
        opts.remote(clean, history.slice(0, -1)).then(function (res) {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          if (res && res.text) finish(typing, res, clean);
          else fallback();
        }).catch(function () {
          window.clearTimeout(timer);
          fallback();
        });
        return;
      }

      window.setTimeout(fallback, 650 + Math.round(Math.random() * 500));
    }

    function reset() {
      busy = false;
      st = { stage: "start", picked: null };
      history = [];
      log.innerHTML = "";
      var greeting = opts.greeting || "Em chào chị ạ 👋 Em là trợ lý ảo của spa. Chị đang quan tâm dịch vụ nào ạ, hay chị muốn em kiểm tra lịch trống giúp mình?";
      addMsg(greeting, false);
      history.push({ role: "assistant", content: greeting });
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        send(input ? input.value : "");
      });
    }

    if (opts.chips) {
      opts.chips.addEventListener("click", function (e) {
        var btn = e.target.closest(".chip");
        if (!btn) return;
        send(btn.getAttribute("data-say") || btn.textContent);
      });
    }

    if (opts.reset) {
      opts.reset.addEventListener("click", reset);
    }

    reset();
    return { send: send, reset: reset };
  }

  window.SenvangChat = { create: create, respond: respond };
})();