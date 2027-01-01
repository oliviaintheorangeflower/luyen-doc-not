# Luyện đọc nốt

Web app luyện đọc nốt nhạc piano (nhận nốt đơn, luyện nốt chậm), chạy trên điện thoại và máy tính, cài được ra màn hình chính (PWA), dữ liệu lưu trên máy.

Thư viện kèm theo: VexFlow 5.11.0 (MIT), Tone.js 15.1.22 (MIT), supabase-js 2.120.1 (MIT), mẫu tiếng piano từ tonejs-instrument-piano-mp3 (MIT).


## Bài kiểm tra đầu vào

4 câu giai điệu có thật, mỗi câu một cấp (mảng `MEL` trong `index.html`; chỉ dùng giai điệu, không dùng lời). Đọc từng nốt, hết câu thì nghe lại cả câu và hiện tên bài.

- Qua câu khi đúng từ 80%. Dưới mức đó thì dừng sau câu ấy.
- Nốt lặp lại ngay sau chính nó không tính điểm. Thời gian của nốt đầu tiên không tính vào tốc độ.
- Cấp đề xuất là cấp ngay sau cấp cao nhất đạt cả 80% lẫn 2 giây mỗi nốt (cao nhất là 4).

## Chữ trên màn hình (song ngữ VI/EN)

Mọi chữ hiển thị nằm trong bảng `STR` ở đầu phần script của `index.html`. Khi thêm màn hình mới, đừng viết chữ thẳng vào code:

- Thêm khóa vào `STR.vi` (và `STR.en` nếu đã có bản dịch; thiếu thì app tự dùng tiếng Việt).
- Trong JS dùng `tr('khoa',{n:3})`; chỗ trống viết `{n}`. Khóa có đuôi `_h` được phép chứa HTML.
- Chữ tĩnh trong HTML: thêm `data-i18n="khoa"` (hoặc `data-i18n-aria` cho aria-label).
- Số thập phân dùng `dec()`, ngày giờ dùng `dt()`.

## Mời thêm ra màn hình chính

Thẻ hiện ở ba lúc: màn kết quả khi đã từng tập vào một ngày trước đó (nêu nốt chậm nhất hôm nay nếu có nốt chậm rõ, không thì dùng câu chung), màn chính ngay sau khi bấm lên cấp, và màn tài khoản ngay sau khi đăng nhập. Điều kiện chung: đang mở trong trình duyệt, trên điện thoại, đã trả lời từ 20 câu (màn kết quả tính trong phiên vừa rồi), và chưa bị tắt. "Để sau" thì nghỉ 3 phiên, cả ba lúc cộng lại hiện tối đa 3 lần (thẻ lên cấp hiện ngay sau thẻ kết quả của cùng phiên không tính thêm); "Đã hiểu" hoặc đã cài thì thôi hẳn. Trạng thái nằm ở `docnot.inst` (riêng từng máy). Link `/?install=1` mở thẳng hướng dẫn, dùng khi chuyển từ trình duyệt trong Threads sang Safari.

## Nhắc tập mỗi ngày (web push)

Mở cho mọi người từ 1/1/2027. Thẻ hỏi và bảng Nhắc tập đều nói rõ app lưu gì; đổi dữ liệu lưu thì sửa cả `rem.keep` và `rem.keepB`.

- **App** (`docnot.rem`, riêng từng máy): thẻ hỏi ở màn kết quả sau phiên từ 20 câu, nghỉ 3 phiên sau "Để sau", hiện tối đa 3 lần, không bao giờ cạnh thẻ mời thêm ra màn hình chính. iPhone chỉ nhận được khi mở app từ màn hình chính.
- **Gửi**: `supabase/remind.sql` (bảng, luật chọn máy đến giờ, lịch mỗi phút) và `supabase/functions/remind` (Edge Function, tắt Verify JWT). Hôm nào tập rồi thì không gửi, mỗi ngày tối đa một lần, ngày thứ 7 không tập gửi câu tạm nghỉ rồi thôi cho tới khi tập lại.
- Lưu trên máy chủ: địa chỉ nhận thông báo, giờ nhắc, múi giờ, ngôn ngữ, ngày tập gần nhất, chuỗi ngày, nốt chậm nhất của phiên gần nhất. Không gắn với tài khoản. Tắt nhắc là xóa dòng đó; mất mạng lúc tắt thì app xóa lại ở lần mở sau.
- Function tự tạo cặp khóa ký thông báo ở lần gọi đầu và giữ trong bảng `push_conf`. Đừng xóa bảng này: mất khóa thì mọi máy phải bật nhắc lại.
- Event: `reminder_card_shown`, `reminder_card_later`, `reminder_permission`, `reminder_on`, `reminder_off`, `reminder_time`, `reminder_open`, `reminder_error`.

## Số liệu sử dụng (PostHog)

App gửi vài event ẩn danh lên PostHog (máy chủ US, đã bật bỏ IP) để biết người dùng mở app, bắt đầu và luyện xong phiên ra sao. Mọi thứ nằm ở khối `// ---- analytics` gần cuối `index.html`.

- Gửi bằng `track('ten_event',{...})`. Event vào hàng đợi `docnot.evq` trong localStorage (tối đa 500), gửi lô 50 cái khi online, khi mở app và khi app chuyển xuống nền. Mỗi event có `uuid` nên gửi lại không bị đếm đôi.
- Mã người dùng là `docnot.aid`, ngẫu nhiên, không gắn với email hay tài khoản. Không gửi email, id tài khoản hay nội dung trả lời.
- `PH_KEY` là project token công khai (chỉ ghi được). Để rỗng thì app chỉ xếp hàng, không gửi gì.
- Event hiện có: `app_open`, `screen_view`, `progress_tab`, `session_start`, `session_end`, `session_abandon` (rời app giữa phiên; nếu quay lại làm tiếp vẫn có `session_end`), `level_up`, `setting_change`, `signin_start` / `signin_success` / `signin_fail` / `sign_out`, `backup_export`, `backup_import`, `data_copy`, `data_wipe`, `stats_on`, `share_click` (nút chia sẻ ở màn chính; `how` = native / copy / cancel; link chia sẻ là `/?utm_source=share`), `app_error` (tối đa 5 lần mỗi lần mở, email bị che).
- Nguồn truy cập: `app_open` lúc mở trang có `utm_source` / `utm_medium` / `utm_campaign` (lấy từ link, ví dụ `https://clefinitely.com/?utm_source=zalo`) và `$referring_domain` (chỉ tên miền trang dẫn tới, hoặc `$direct`). Nguồn của lần đầu tiên lưu ở `docnot.src1` và gửi kèm `app_open` và `session_start` dưới tên `first_source` / `first_medium` / `first_campaign`. Sau khi đọc, tham số `utm_*` được xoá khỏi thanh địa chỉ để không bị lưu vào bookmark hay app ngoài màn hình chính.
- Bài kiểm tra đầu vào (`session_end` có `is_baseline` = true và `phrases`) có thêm `phrases` (số câu đã đọc hết) và `phrases_passed`. `phrase_end` gửi sau mỗi câu: `phrase` (1 đến 4), `n_right`, `n_notes`, `passed`.
  - `phrase_next` khi bấm "Câu tiếp theo" hoặc "Xem kết quả": `phrase`, `to` (next / results), `wait_s` (số giây ở màn tên bài), `replays` (số lần bấm nghe lại).
  - Bỏ giữa chừng: `session_end` có `stopped_early` (bấm X) và `session_abandon` (rời app) có thêm `phrase`, `note` (nốt sắp đọc, null khi ở màn tên bài), `on` (notes / title). Riêng bài này `session_abandon` gửi ở mọi lần rời app, đánh số `leave_n`; điểm bỏ là lần cuối của phiên không có `session_end`. Khi đếm số phiên bị bỏ thì chỉ lấy `leave_n` = 1.
- Màn đầu tiên của người mới: `home_leave` gửi một lần khi họ rời trang chủ mà chưa trả lời (`home_s` = số giây đã ở, `scrolled`, `keys_visible` = hàng phím có nằm trọn trong màn hình lúc đó không, `vh` = chiều cao màn hình, `in_app` = tên app nếu đang mở trong trình duyệt của app đó, null nếu là trình duyệt thật). Nếu họ trả lời thì các số này (trừ `in_app`) đi kèm `session_start`. `app_open` lúc mở trang cũng có `in_app` và `vh`, nhờ đó nhận ra người mở link trong Threads rồi mở lại bằng trình duyệt.
- Mời thêm ra màn hình chính: `install_card_shown`, `install_card_click`, `install_card_later` (ba event này có `moment` = res / up / acc), `install_guide_open` (`variant` = in_app / s27 / s26 / s18 / sOther / android), `install_open_browser`, `install_guide_done`, `install_signin_click`, `install_prompt`, `app_installed`. Mở từ màn hình chính là `app_open` có `standalone = true`.
- Nút tắt ở màn Tài khoản và sao lưu, lưu ở `docnot.statsOff` (riêng từng máy). Tắt là xoá hàng đợi và ngừng gửi.

## Giữ Supabase không bị tạm dừng

`.github/workflows/supabase-keep-alive.yml` gọi nhẹ vào database 3 lần mỗi ngày, vì gói miễn phí tạm dừng dự án có quá ít truy vấn trong 7 ngày. Lệnh chỉ dùng khóa publishable và không đọc được dữ liệu nào. GitHub tự tắt lịch chạy nếu repo không có hoạt động trong 60 ngày; bật lại ở tab Actions.
