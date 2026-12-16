# Luyện đọc nốt

Web app luyện đọc nốt nhạc piano (nhận nốt đơn, luyện nốt chậm), chạy trên điện thoại và máy tính, cài được ra màn hình chính (PWA), dữ liệu lưu trên máy.

Thư viện kèm theo: VexFlow 5.11.0 (MIT), Tone.js 15.1.22 (MIT), supabase-js 2.120.1 (MIT), mẫu tiếng piano từ tonejs-instrument-piano-mp3 (MIT).

## Chữ trên màn hình (song ngữ VI/EN)

Mọi chữ hiển thị nằm trong bảng `STR` ở đầu phần script của `index.html`. Khi thêm màn hình mới, đừng viết chữ thẳng vào code:

- Thêm khóa vào `STR.vi` (và `STR.en` nếu đã có bản dịch; thiếu thì app tự dùng tiếng Việt).
- Trong JS dùng `tr('khoa',{n:3})`; chỗ trống viết `{n}`. Khóa có đuôi `_h` được phép chứa HTML.
- Chữ tĩnh trong HTML: thêm `data-i18n="khoa"` (hoặc `data-i18n-aria` cho aria-label).
- Số thập phân dùng `dec()`, ngày giờ dùng `dt()`.
