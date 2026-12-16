# Luyện đọc nốt

Web app luyện đọc nốt nhạc piano (nhận nốt đơn, luyện nốt chậm), chạy trên điện thoại và máy tính, cài được ra màn hình chính (PWA), dữ liệu lưu trên máy.

Thư viện kèm theo: VexFlow 5.11.0 (MIT), Tone.js 15.1.22 (MIT), supabase-js 2.120.1 (MIT), mẫu tiếng piano từ tonejs-instrument-piano-mp3 (MIT).

## Chữ trên màn hình (song ngữ VI/EN)

Mọi chữ hiển thị nằm trong bảng `STR` ở đầu phần script của `index.html`. Khi thêm màn hình mới, đừng viết chữ thẳng vào code:

- Thêm khóa vào `STR.vi` (và `STR.en` nếu đã có bản dịch; thiếu thì app tự dùng tiếng Việt).
- Trong JS dùng `tr('khoa',{n:3})`; chỗ trống viết `{n}`. Khóa có đuôi `_h` được phép chứa HTML.
- Chữ tĩnh trong HTML: thêm `data-i18n="khoa"` (hoặc `data-i18n-aria` cho aria-label).
- Số thập phân dùng `dec()`, ngày giờ dùng `dt()`.

## Số liệu sử dụng (PostHog)

App gửi vài event ẩn danh lên PostHog (máy chủ US, đã bật bỏ IP) để biết người dùng mở app, bắt đầu và luyện xong phiên ra sao. Mọi thứ nằm ở khối `// ---- analytics` gần cuối `index.html`.

- Gửi bằng `track('ten_event',{...})`. Event vào hàng đợi `docnot.evq` trong localStorage (tối đa 500), gửi lô 50 cái khi online, khi mở app và khi app chuyển xuống nền. Mỗi event có `uuid` nên gửi lại không bị đếm đôi.
- Mã người dùng là `docnot.aid`, ngẫu nhiên, không gắn với email hay tài khoản. Không gửi email, id tài khoản hay nội dung trả lời.
- `PH_KEY` là project token công khai (chỉ ghi được). Để rỗng thì app chỉ xếp hàng, không gửi gì.
- Event hiện có: `app_open`, `screen_view`, `progress_tab`, `session_start`, `session_end`, `session_abandon` (rời app giữa phiên; nếu quay lại làm tiếp vẫn có `session_end`), `level_up`, `setting_change`, `signin_start` / `signin_success` / `signin_fail` / `sign_out`, `backup_export`, `backup_import`, `data_copy`, `data_wipe`, `stats_on`, `app_error` (tối đa 5 lần mỗi lần mở, email bị che).
- Nút tắt ở màn Tài khoản và sao lưu, lưu ở `docnot.statsOff` (riêng từng máy). Tắt là xoá hàng đợi và ngừng gửi.
