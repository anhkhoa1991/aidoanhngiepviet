# AI Doanh Nghiệp Việt — website giới thiệu giải pháp tự động hoá spa

Website mẫu hoàn thiện, chạy được ngay, không cần cài đặt và không cần build.

- **Tên miền:** https://aidoanhngiepviet.com/
- **Điện thoại / Zalo:** 0933 715 559
- **Email:** hello@aidoanhngiepviet.com

## Mở website

Bấm đúp vào `index.html` là xem được ngay trên máy.

Muốn chạy như một website thật (link sạch, không cảnh báo), mở terminal tại thư mục này:

```
python -m http.server 8080
```

rồi vào `http://localhost:8080`.

## Trang gồm 9 khối

| # | Khối | Nội dung |
|---|---|---|
| 1 | Hero | “Spa không thiếu khách. Thiếu người giữ chỗ trống.” + nút gọi 0933 715 559 + thẻ chat minh hoạ |
| 2 | Số liệu | <60 giây · 22% · 91 giờ · ~18 triệu |
| 3 | Bốn chỗ rò rỉ | Trả lời chậm · khách không đến · không lấp chỗ trống · không nhắc tái khám |
| 4 | Ba quy trình | QT-01 chatbot AI 24/7 · QT-02 chống khách không đến · QT-03 nhắc tái khám + báo cáo, kèm dải 4 bước |
| 5 | Chatbot AI | Nói về chăm sóc khách hàng tự động + **khung chat thử được** |
| 6 | Chi phí | 3 gói: 1,5tr · 9tr + 1,5tr/tháng · 18tr + 2tr/tháng |
| 7 | Tự tính nhanh | Kéo 3 thanh trượt → thu hồi, lãi ròng, ROI, ngày hoàn vốn |
| 8 | Cam kết + FAQ | Hoàn phí 30 ngày, dữ liệu sức khoẻ, 4 câu hỏi thường gặp |
| 9 | Liên hệ | Số điện thoại lớn, Zalo, form khảo sát |

## Chatbot AI bản thử

`assets/js/chatbot.js` chạy hoàn toàn trong trình duyệt, mô phỏng đúng kịch bản thật:

- Không báo giá ngay — hỏi tình trạng da trước.
- Không bịa giờ — luôn đưa 2 lựa chọn 14h00 / 16h30.
- Chốt bằng kỹ thuật 2 lựa chọn, không hỏi “chị rảnh lúc nào”.
- Gặp phàn nàn, đòi hoàn tiền, nhắc “kiện”: chuyển người ngay.

Thử nhanh: `Bao nhiêu tiền?` → `Da em bị mụn ẩn` → `14h` → `Chị Hương` → bấm **Phàn nàn**.

## Cấu trúc

```
website/
├── index.html
├── robots.txt
├── sitemap.xml
├── assets/
│   ├── css/style.css
│   ├── js/chatbot.js
│   ├── js/main.js
│   └── img/favicon.svg, og-cover.png
└── preview/            # ảnh chụp bản dựng
```

## Đưa lên hosting

Cách nhanh nhất — kéo thả thư mục `website` vào:

- **Cloudflare Pages** hoặc **Netlify** (kéo thả, miễn phí, có HTTPS).
- **GitHub Pages**: tạo repo, đẩy toàn bộ nội dung thư mục này lên nhánh `main`, bật Pages.
- **Hosting có cPanel**: nén thư mục thành `.zip`, giải nén vào `public_html`.

Sau khi có tên miền `aidoanhngiepviet.com`, trỏ bản ghi `A` (hoặc `CNAME`) về hosting theo hướng dẫn của nhà cung cấp.

## Sửa gì ở đâu

| Muốn sửa | Vào file |
|---|---|
| Số điện thoại, email, tên thương hiệu | `index.html` (tìm `0933715559`) |
| Bảng giá 3 gói | `index.html` — mục `id="chi-phi"` |
| Giá dịch vụ trong chatbot | `assets/js/chatbot.js` — mảng `SERVICES` |
| Kịch bản trả lời của chatbot | `assets/js/chatbot.js` — hàm `respond()` |
| Hệ số tính ROI | `assets/js/main.js` — `NOSHOW_CUT`, `WAITLIST_FILL`, `FEE_MONTHLY`… |
| Màu sắc, font, khoảng cách | `assets/css/style.css` — khối `:root` |
| Ảnh chia sẻ khi gửi link | `assets/img/og-cover.png` (1200×630) |

## Lưu ý trước khi chạy thật

- Form liên hệ **chưa nối máy chủ**: dữ liệu nhập vào không được gửi đi đâu. Muốn nhận đơn thật, nối form vào Formspree / Google Sheets / máy chủ của bạn.
- Số liệu, tên khách, địa chỉ trong trang là **giả định để minh hoạ**.
- Nội dung pháp lý chỉ mang tính minh hoạ, cần đối chiếu văn bản gốc trước khi cam kết với khách.
- Trang không dùng thư viện ngoài, không gọi API, không cần Internet để hiển thị.