# BÁO CÁO TỔNG HỢP LỖI NGHIỆP VỤ ĐÃ KHẮC PHỤC — HỆ THỐNG HRM (CÔNG TY TNHH LLA)

## Tổng quan

- **Tổng số lỗi đã phát hiện & khắc phục:** **82 lỗi** (**12 Nghiêm trọng** • **38 Cao** • **32 Trung bình**).
- **Cách trình bày:** Toàn bộ lỗi được diễn giải theo góc nhìn người dùng và quy trình nghiệp vụ thực tế (vào đâu, bấm gì thì lỗi, trước khi sửa bị gì và sau khi sửa hoạt động ra sao).

### Thống kê theo phân hệ

| STT | Phân hệ nghiệp vụ | Nghiêm trọng | Cao | Trung bình | Tổng |
|---:|---|---:|---:|---:|---:|
| 1 | Đăng nhập, Bảo mật & Tiện ích nhập liệu chung | 1 | 2 | 1 | **4** |
| 2 | Cổng Nhân viên (ESS) | 0 | 6 | 5 | **11** |
| 3 | Cổng Ứng viên & Liên kết phản hồi qua Email | 0 | 4 | 2 | **6** |
| 4 | Tuyển dụng nội bộ (Yêu cầu, Ứng viên, Phỏng vấn, Offer) | 2 | 4 | 4 | **10** |
| 5 | Hội nhập nhân sự mới (Pre-Onboarding & Onboarding) | 1 | 2 | 1 | **4** |
| 6 | Quản lý Nhân sự cốt lõi (Hồ sơ, Hợp đồng, Quyết định, Thôi việc, Tổ chức) | 3 | 10 | 7 | **20** |
| 7 | Chấm công, Nghỉ phép, Tăng ca (OT), Ca làm việc & Ngày lễ | 1 | 3 | 6 | **10** |
| 8 | Tính lương & Đánh giá hiệu suất (KPI) | 3 | 3 | 2 | **8** |
| 9 | Quản lý Tài sản & Thiết bị | 1 | 3 | 1 | **5** |
| 10 | Trang tổng quan, Báo cáo & Cấu hình hệ thống | 0 | 1 | 3 | **4** |
| | **TỔNG CỘNG** | **12** | **38** | **32** | **82** |

---

## 1. Đăng nhập, Bảo mật & Tiện ích nhập liệu chung (4 lỗi)

### 1.1. `[Nghiêm trọng]` Đổi mật khẩu xong bị văng khỏi hệ thống
- **Thao tác gây lỗi:** Nhân viên đăng nhập Cổng Nhân viên → vào *Hồ sơ cá nhân* → mục *Tài khoản & Bảo mật* → đổi mật khẩu thành công → bấm chuyển trang khác hoặc tải lại trang.
- **Trước khi sửa:** Hệ thống báo đổi mật khẩu thành công nhưng ngay thao tác kế tiếp lại tự động đăng xuất, bắt người dùng đăng nhập lại từ đầu.
- **Sau khi sửa:** Đổi mật khẩu xong, phiên làm việc được giữ nguyên và nhân viên tiếp tục thao tác bình thường không bị văng ra ngoài.

### 1.2. `[Cao]` Ô nhập ngày cho phép gõ ngày không tồn tại và bị kẹt khi xóa
- **Thao tác gây lỗi:** Gõ ngày không có thật trên lịch như `31/02/2026`, `31/04/2026` vào các ô ngày tháng; hoặc nhập ngày vượt quá giới hạn cho phép rồi bấm ra ngoài; hoặc bấm phím xóa lùi khi con trỏ đứng ngay sau dấu `/`.
- **Trước khi sửa:** Hệ thống vẫn nhận `31/02` rồi tự nhảy thành ngày của tháng 3 khi lưu; nhập ngày vượt giới hạn nhưng ô vẫn hiển thị ngày sai; bấm xóa lùi gặp dấu `/` bị kẹt không xóa tiếp được.
- **Sau khi sửa:** Hệ thống chặn ngay ngày không tồn tại trên lịch, tự đưa ô hiển thị về đúng giá trị hợp lệ khi vượt giới hạn và xóa lùi mượt mà qua dấu `/`.

### 1.3. `[Cao]` Cửa sổ nhập dữ liệu từ Excel giữ lại file cũ và báo thành công dù không nhập được dòng nào
- **Thao tác gây lỗi:** Chọn file Excel để nhập liệu → bấm Xác nhận (hoặc đóng cửa sổ rồi mở lại); hoặc nhập một file mà toàn bộ các dòng đều bị lỗi; hoặc nhập danh sách thiết bị ở Kho tài sản.
- **Trước khi sửa:** Mở lại cửa sổ vẫn thấy file cũ còn sẵn (dễ bấm nhập trùng thêm lần nữa); dù nhập thành công 0 dòng vẫn hiện thông báo xanh *"Thành công"* và tự đóng; ở Kho tài sản hiện sai tổng số dòng đã đọc.
- **Sau khi sửa:** Tự làm trắng file cũ mỗi khi đóng hoặc nhập xong; nếu không có dòng nào thành công thì báo lỗi màu đỏ và giữ nguyên màn hình để người dùng xem lý do từng dòng; hiển thị đúng tổng số dòng ở mọi phân hệ.

### 1.4. `[Trung bình]` Ô tìm kiếm chọn nhân viên bỏ qua điều kiện bắt buộc nhập
- **Thao tác gây lỗi:** Để trống ô chọn nhân viên ở những biểu mẫu bắt buộc phải chọn nhân sự rồi bấm Lưu.
- **Trước khi sửa:** Biểu mẫu không nhắc nhở ngay trên màn hình mà vẫn cho bấm gửi đi rồi mới báo lỗi.
- **Sau khi sửa:** Hệ thống nhắc bắt buộc chọn nhân viên ngay tại ô nhập trước khi gửi đi.

---

## 2. Cổng Nhân viên (ESS) (11 lỗi)

### 2.1. `[Cao]` Trang chủ Nhân viên luôn báo 0 giờ tăng ca (OT)
- **Thao tác gây lỗi:** Nhân viên đã có đơn tăng ca được duyệt trong tháng hoặc trong năm → mở *Trang chủ Cổng Nhân viên*.
- **Trước khi sửa:** Ô theo dõi giờ tăng ca luôn hiển thị `0 giờ / 40 giờ` (tháng) và `0 / 200 giờ` (năm), khiến nhân viên tưởng đơn tăng ca của mình chưa được tính.
- **Sau khi sửa:** Hiển thị đúng tổng số giờ tăng ca đã được duyệt trong tháng và lũy kế trong năm so với hạn mức luật định.

### 2.2. `[Cao]` Nhân viên mới chỉ sửa số điện thoại lại tự sinh yêu cầu đổi địa chỉ và hủy đơn chờ duyệt
- **Thao tác gây lỗi:** Nhân viên mới tuyển vào công ty mở *Hồ sơ cá nhân* → chỉ cập nhật số điện thoại liên hệ rồi bấm Lưu.
- **Trước khi sửa:** Do địa chỉ thường trú ban đầu chưa được chuyển đầy đủ từ hồ sơ ứng viên sang hồ sơ nhân viên, việc bấm Lưu số điện thoại vô tình tạo thêm một yêu cầu thay đổi địa chỉ ảo gửi lên HR và tự hủy đơn xin sửa hồ sơ đang chờ HR duyệt trước đó.
- **Sau khi sửa:** Địa chỉ thường trú được đồng bộ ngay từ lúc nhận việc; khi nhân viên sửa thông tin nào, hệ thống chỉ gửi đúng mục đó nên sửa số điện thoại không còn gây phát sinh hay hủy nhầm đơn chờ duyệt.

### 2.3. `[Cao]` Thông báo đỏ "Yêu cầu sửa hồ sơ bị từ chối" dính mãi không tắt
- **Thao tác gây lỗi:** Nhân viên từng bị HR từ chối một lần sửa hồ sơ trước đây → sau đó gửi lại yêu cầu mới và đã được HR duyệt → mở lại *Hồ sơ cá nhân*.
- **Trước khi sửa:** Bảng thông báo đỏ báo bị từ chối vẫn hiện vĩnh viễn trên đầu trang dù yêu cầu gần nhất đã được duyệt xong.
- **Sau khi sửa:** Hệ thống chỉ xét yêu cầu mới nhất; nếu yêu cầu mới nhất đã được duyệt thì thông báo từ chối cũ tự biến mất.

### 2.4. `[Cao]` Trang Chấm công của nhân viên hiển thị mức phạt đi muộn và giờ công sai với quy định mới
- **Thao tác gây lỗi:** Quản trị viên thay đổi mức phạt đi muộn hoặc số giờ tối thiểu để tính 1 ngày / nửa ngày công trong *Tham số hệ thống* → nhân viên mở trang *Chấm công* xem lại quy chế.
- **Trước khi sửa:** Trang của nhân viên không nhận được cấu hình mới nên vẫn hiển thị con số cũ mặc định.
- **Sau khi sửa:** Trang Chấm công của nhân viên cập nhật đồng bộ theo đúng quy định mới nhất công ty đang áp dụng.

### 2.5. `[Cao]` Nhân viên không xem hoặc hủy được đơn tăng ca đã đăng ký cho tháng sau
- **Thao tác gây lỗi:** Cuối tháng hiện tại (VD cuối tháng 12), nhân viên đăng ký trước đơn tăng ca cho đầu tháng sau (tháng 1) → muốn chuyển sang tháng sau để xem lại hoặc hủy đơn; ngược lại ở trang Chấm công khi đổi sang năm sau lại bấm mũi tên đi tiếp tới các năm tương lai được.
- **Trước khi sửa:** Bộ chọn tháng khóa cứng không cho chuyển sang tháng sau nên nhân viên không thấy đơn tăng ca mình vừa tạo; còn ở trang Chấm công lại bị hở bước chọn năm nên vẫn xem lọt sang năm tương lai.
- **Sau khi sửa:** Trang Tăng ca cho phép chuyển sang tháng tương lai để nhân viên theo dõi/hủy đơn đã đặt trước; các màn hình lịch sử chấm công vẫn khóa chặt cả tháng và năm tương lai.

### 2.6. `[Cao]` Ẩn ô Người bàn giao khi quy định yêu cầu bàn giao mọi đơn nghỉ & tính dư phép tồn đã hết hạn
- **Thao tác gây lỗi:** (1) Công ty đặt quy định bắt buộc có người nhận bàn giao cho mọi đơn nghỉ phép (ngưỡng = 0 ngày) → nhân viên tạo đơn nghỉ 1 ngày. (2) Nhân viên còn phép tồn năm trước (hết hạn sau `31/03`) nhưng chọn ngày xin nghỉ vào tháng 4.
- **Trước khi sửa:** (1) Ô *Người nhận bàn giao* bị hiểu nhầm là chỉ bắt buộc khi nghỉ trên 2 ngày nên không nhắc nhập, lúc gửi mới bị từ chối. (2) Số phép còn lại xem trước vẫn cộng cả phép tồn đã hết hạn, làm nhân viên tưởng còn đủ phép nhưng nộp đơn lại báo thiếu.
- **Sau khi sửa:** (1) Bắt buộc nhập *Người nhận bàn giao* đúng theo ngưỡng công ty cài đặt (kể cả ngưỡng = 0). (2) Số phép xem trước tự loại bỏ phép tồn đã quá hạn nếu ngày xin nghỉ rơi sau hạn sử dụng phép tồn.

### 2.7. `[Trung bình]` Thẻ phép năm trên Trang chủ Nhân viên cộng nhầm phép tồn hết hạn & ghi cứng mốc 3 lần đi muộn
- **Thao tác gây lỗi:** Sau ngày `31/03`, nhân viên còn phép tồn năm cũ chưa nghỉ mở Trang chủ; hoặc công ty thay đổi số lần được miễn phạt đi muộn mỗi tháng khác 3 lần.
- **Trước khi sửa:** Số phép năm hiển thị trên Trang chủ vẫn cộng cả ngày phép tồn đã hết hạn; số lần đi muộn luôn ghi cố định *"trên 3 lần"*.
- **Sau khi sửa:** Số phép năm hiển thị đúng số phép thực sự còn hiệu lực và số lần đi muộn miễn phạt lấy đúng theo quy định mới nhất của công ty.

### 2.8. `[Trung bình]` Trang KPI của nhân viên hiện mã khó hiểu, trộn điểm kỳ cũ và hiển thị vượt 100 điểm
- **Thao tác gây lỗi:** Nhân viên có dữ liệu KPI qua nhiều quý → chọn xem *"Tất cả chu kỳ"* và mở phần Tự đánh giá (hoặc có mục tiêu vượt chỉ tiêu trên 100%).
- **Trước khi sửa:** Tiêu đề kỳ đánh giá in ra chuỗi mã hệ thống dài khó đọc; điểm gợi ý tự đánh giá cộng trộn cả điểm của quý cũ đã chốt vào quý hiện tại và hiển thị vượt quá 100 điểm.
- **Sau khi sửa:** Hiển thị đúng tên kỳ đánh giá thân thiện (VD: *Quý 1/2027*); điểm gợi ý chỉ tính riêng cho các mục tiêu của kỳ đang mở và giữ trần tối đa 100 điểm.

### 2.9. `[Trung bình]` Ngày nghỉ vắng mặt & ca hôm nay đang làm bị báo nhầm là "Quên Check-out"
- **Thao tác gây lỗi:** Nhân viên xem bảng công cá nhân có ngày nghỉ không phép; hoặc mở xem trong giờ làm việc hôm nay (đã chấm công vào buổi sáng nhưng chưa đến giờ tan ca).
- **Trước khi sửa:** Ngày vắng mặt lại bị ghi *"Quên Check-out"* kèm chữ *"Đạt chuẩn"*; ca làm việc đang diễn ra hôm nay bị tô đỏ báo *"Quên Check-out"*.
- **Sau khi sửa:** Ngày vắng mặt hiển thị rõ là vắng mặt (không ghi quên check-out hay đạt chuẩn); ca hôm nay chưa hết giờ hiển thị trạng thái *"Đang trong ca..."*.

### 2.10. `[Trung bình]` Đổi loại đơn giải trình công bị dính thông tin đơn cũ, trống thời lượng & thiếu nút In
- **Thao tác gây lỗi:** Mở xem một đơn giải trình đã được duyệt → chuyển sang tab khác để tạo đơn mới; hoặc xem lại đơn xin đi muộn cũ; hoặc tìm nút *"In biên bản A4"* theo dòng hướng dẫn trên màn hình.
- **Trước khi sửa:** Đơn mới bị dính trạng thái *"Đã duyệt"* và thông tin của đơn cũ; xem lại đơn đi muộn cũ thấy ô *Thời lượng* bị trống; màn hình nhắc bấm *"In biên bản A4"* nhưng không hề có nút in.
- **Sau khi sửa:** Đổi tab tự động làm sạch thông tin đơn cũ; mở xem đơn cũ hiển thị lại đầy đủ thời lượng đi muộn/về sớm; bổ sung sẵn nút **"In biên bản A4"** ngay đầu trang.

### 2.11. `[Trung bình]` Không xem được tệp đính kèm trên Hồ sơ cá nhân & ngày cấp chứng chỉ bị lùi 1 ngày vào sáng sớm
- **Thao tác gây lỗi:** Nhân viên bấm xem tệp đính kèm (đặc biệt là file PDF) trong *Hồ sơ cá nhân*; hoặc bấm thêm chứng chỉ mới vào khung giờ từ `00:00` đến `06:59` sáng.
- **Trước khi sửa:** Bấm xem tệp bị từ chối quyền truy cập và file PDF bị vỡ hình; ngày cấp mặc định của chứng chỉ bị lùi lại thành ngày hôm qua nếu thao tác trước 7 giờ sáng.
- **Sau khi sửa:** Tệp ảnh và file PDF đều mở xem được đầy đủ, rõ nét; ngày mặc định luôn khớp chính xác ngày hiện tại theo giờ Việt Nam.

---

## 3. Cổng Ứng viên & Liên kết phản hồi qua Email (6 lỗi)

### 3.1. `[Cao]` Hạn phản hồi thư mời nhận việc (Offer) ghi cứng 24h & gắn nhầm "Quá hạn" khi lý do từ chối có số 24
- **Thao tác gây lỗi:** Ứng viên từ chối thư mời nhận việc với lý do chứa số `24` (VD: *"Mức lương 24 triệu chưa phù hợp"*) hoặc hồ sơ bị HR loại → ứng viên vào mục *"Hồ sơ của tôi"* kiểm tra lại.
- **Trước khi sửa:** Màn hình luôn ghi hạn trả lời thư mời là 24 giờ thay vì số ngày công ty quy định (VD 3 ngày); đồng thời cứ thấy số `24` trong lý do là tự gắn nhầm nhãn *"Quá hạn (24h)"*.
- **Sau khi sửa:** Hiển thị đúng hạn trả lời theo thời hạn thực tế của thư mời; chỉ gắn nhãn *"Quá hạn"* khi thư mời thực sự đã hết hạn mà ứng viên chưa phản hồi.

### 3.2. `[Cao]` Buổi phỏng vấn đã hoàn thành bị mất nhãn trạng thái và tô đỏ ghi chú của ứng viên
- **Thao tác gây lỗi:** Sau khi HR chấm điểm hoàn tất buổi phỏng vấn → ứng viên mở lại mục *"Hồ sơ của tôi"* hoặc bấm lại vào liên kết mời phỏng vấn trong email.
- **Trước khi sửa:** Mất nhãn trạng thái buổi phỏng vấn, lời xác nhận tham gia của ứng viên bị tô màu đỏ giống như bị từ chối, và thanh đếm ngược thời hạn xác nhận vẫn hiện.
- **Sau khi sửa:** Hiển thị rõ nhãn màu xanh *"Đã hoàn thành phỏng vấn"*, giữ màu xanh cho lời xác nhận của ứng viên và hiển thị thẻ hoàn tất trên trang liên kết email.

### 3.3. `[Cao]` Liên kết email thư mời nhận việc hiện sai thời hạn & báo nhầm "Hết hạn" khi ứng viên đã từ chối sớm
- **Thao tác gây lỗi:** Ứng viên mở liên kết thư mời nhận việc từ email và bấm *Từ chối* trước thời hạn → sau đó bấm mở lại liên kết đó.
- **Trước khi sửa:** Màn hình luôn ghi cứng thời hạn *"3 Ngày"* bất kể cấu hình thực tế; sau khi ứng viên tự từ chối sớm lại báo nhầm là *"Thư mời đã hết hạn"* và vẫn hiện thanh đếm ngược thời gian.
- **Sau khi sửa:** Tính và hiển thị đúng số ngày hiệu lực thực tế của thư mời; phân biệt rạch ròi giữa *"Ứng viên đã từ chối"* với *"Quá hạn không phản hồi"*, đồng thời ẩn thanh đếm ngược sau khi đã phản hồi.

### 3.4. `[Cao]` Ứng viên khai báo hồ sơ nhận việc bỏ qua bước kiểm tra CCCD & thiếu báo bắt buộc quan hệ người thân
- **Thao tác gây lỗi:** Ứng viên ở Bước 1 nhập số CCCD thiếu chữ số → bấm thẳng lên tiêu đề *Bước 2* (không bấm nút *Tiếp theo*) → bỏ trống ô *Mối quan hệ người liên hệ khẩn cấp* rồi bấm *Nộp hồ sơ*.
- **Trước khi sửa:** Nhảy tắt sang Bước 2 bỏ qua kiểm tra số CCCD (9 hoặc 12 số); ô *Mối quan hệ* không có dấu bắt buộc và không kiểm tra trước nên bấm nộp mới bị báo lỗi.
- **Sau khi sửa:** Dù bấm nút *Tiếp theo*, bấm tiêu đề Bước 2 hay bấm *Nộp hồ sơ* đều kiểm tra chặt thông tin Bước 1 và số CCCD; đánh dấu sao đỏ và kiểm tra bắt buộc đầy đủ ô *Mối quan hệ người liên hệ khẩn cấp*.

### 3.5. `[Trung bình]` Bộ lọc cấp bậc "Mid-level" ngoài trang tuyển dụng không tìm ra tin tuyển dụng cấp trung
- **Thao tác gây lỗi:** Ứng viên truy cập trang tuyển dụng công khai → chọn lọc cấp bậc **"Mid-level"**.
- **Trước khi sửa:** Kết quả trả về trống rỗng dù đang có nhiều vị trí cấp trung đang tuyển.
- **Sau khi sửa:** Bộ lọc nhận diện đồng bộ mọi cách đặt tên cấp trung (*Mid / Mid-level / Middle*) và hiển thị đầy đủ danh sách vị trí phù hợp.

### 3.6. `[Trung bình]` Kẹt màn hình tải khi hết phiên, mất thông báo lỗi khi từ chối Offer & lệch ngày đổi lịch PV sáng sớm
- **Thao tác gây lỗi:** Mở cửa sổ hồ sơ khi vừa hết phiên đăng nhập; hoặc từ chối thư mời nhận việc khi hệ thống báo lỗi; hoặc đề xuất ngày đổi lịch phỏng vấn vào khung giờ `00:00–06:59` sáng.
- **Trước khi sửa:** Màn hình xoay vòng tải dữ liệu mãi không dừng; khi từ chối Offer gặp lỗi chỉ hiện câu báo chung chung không rõ nguyên nhân; lịch chọn ngày đổi phỏng vấn bị lệch 1 ngày trước 7 giờ sáng.
- **Sau khi sửa:** Dừng tải ngay khi hết phiên; hiển thị đúng lý do lỗi chi tiết cho ứng viên; lịch chọn ngày luôn khớp ngày hiện tại theo giờ Việt Nam.


---

## 4. Tuyển dụng nội bộ (Yêu cầu, Ứng viên, Phỏng vấn, Offer) (10 lỗi)

### 4.1. `[Nghiêm trọng]` Không gửi được thư mời nhận việc (Offer) với các mức lương tròn triệu/trăm nghìn
- **Thao tác gây lỗi:** Vào mục *Thư mời nhận việc (Offer)* → tạo thư mời mới → nhập mức lương thỏa thuận tròn triệu hoặc tròn trăm nghìn (kể cả mức gợi ý mặc định `15.000.000 đ`) rồi bấm Gửi.
- **Trước khi sửa:** Hệ thống chặn ngay tại ô nhập lương và báo giá trị không hợp lệ, khiến HR không thể gửi thư mời nhận việc với các mức lương phổ biến.
- **Sau khi sửa:** Cho phép nhập và gửi thư mời nhận việc trơn tru với mọi mức lương hợp lệ từ `1 đ` trở lên.

### 4.2. `[Nghiêm trọng]` Không gửi lại được thư mời nhận việc cho ứng viên từng từ chối hoặc để quá hạn
- **Thao tác gây lỗi:** Ứng viên đã từ chối thư mời trước đó hoặc để quá hạn phản hồi → sau khi thương lượng lại, HR bấm nút *"Gửi lại Thư mời nhận việc"*.
- **Trước khi sửa:** Hệ thống luôn từ chối vì hồ sơ ứng viên đang ở trạng thái *"Đã từ chối"*, khiến tính năng gửi lại thư mời hoàn toàn không hoạt động được.
- **Sau khi sửa:** Cho phép gửi lại thư mời nhận việc mới cho ứng viên đã từng nhận Offer trước đó (chỉ chặn khi tin tuyển dụng của vị trí này đã đóng).

### 4.3. `[Cao]` Tỷ lệ lương thử việc và thời hạn phản hồi trên thư mời không theo cấu hình công ty
- **Thao tác gây lỗi:** Quản trị viên thay đổi tỷ lệ lương thử việc hoặc số ngày hiệu lực thư mời trong *Tham số hệ thống* → HR mở tạo thư mời nhận việc mới.
- **Trước khi sửa:** Biểu mẫu luôn cố định mức lương thử việc mặc định `85%`, ngưỡng tối thiểu `50%` và thời hạn phản hồi `3 ngày`, không cập nhật theo quy định mới của công ty.
- **Sau khi sửa:** Tự động áp dụng đúng tỷ lệ lương thử việc và số ngày hiệu lực thư mời theo cấu hình hiện hành của công ty; ngày bắt đầu nhận việc khớp đúng lịch Việt Nam.

### 4.4. `[Cao]` Gia hạn hoặc đổi số lượng tuyển trên tin đang đăng bị báo lỗi; tin cũ thiếu chức danh bị kẹt không lưu được
- **Thao tác gây lỗi:** Mở chỉnh sửa một tin tuyển dụng đang ở trạng thái *"Đang đăng tuyển"* → chỉ thay đổi hạn nộp hồ sơ, số lượng cần tuyển hoặc đóng tin → bấm Lưu.
- **Trước khi sửa:** Hệ thống báo lỗi từ chối vì hiểu nhầm HR đang sửa các thông tin bị khóa (do tự điền giá trị mặc định vào ô trống hoặc lệch ngày); với tin cũ chưa chọn chức danh thì bị kẹt hoàn toàn không thể lưu hay đóng tin.
- **Sau khi sửa:** Khi sửa tin đang đăng tuyển, hệ thống chỉ gửi đúng 3 thông tin vận hành được phép (*Trạng thái, Số lượng tuyển, Hạn nộp hồ sơ*) và không bắt buộc chọn lại chức danh đã bị khóa, giúp gia hạn hoặc đóng tin suôn sẻ.

### 4.5. `[Cao]` Sửa lịch phỏng vấn làm vỡ tên người phỏng vấn có chức danh chứa ký tự đặc biệt
- **Thao tác gây lỗi:** Lập lịch phỏng vấn có thành viên hội đồng mang chức danh chứa dấu `&`, `,` hoặc `;` (VD: *"Nguyễn Văn A (Chuyên viên C&B)"*) → lưu lại rồi mở *Chỉnh sửa lịch phỏng vấn*.
- **Trước khi sửa:** Hệ thống tách nhầm theo dấu `&` bên trong chức danh, làm tên một người phỏng vấn bị cắt vỡ thành nhiều thẻ rời rạc sai lệch.
- **Sau khi sửa:** Giữ nguyên vẹn toàn bộ họ tên và chức danh nằm trong dấu ngoặc đơn của từng thành viên hội đồng phỏng vấn khi mở chỉnh sửa.

### 4.6. `[Cao]` Sửa thông tin phụ trên lịch phỏng vấn đã xác nhận có nguy cơ tự hủy lịch và loại ứng viên; báo vắng mặt không hủy lịch khác
- **Thao tác gây lỗi:** (1) Mở sửa lịch phỏng vấn mà ứng viên đã xác nhận tham gia, chỉ đổi người phỏng vấn hoặc tên vòng (không đổi ngày giờ hay địa điểm). (2) Báo ứng viên vắng mặt không lý do (No-show) khi ứng viên còn lịch phỏng vấn hoặc thư mời khác đang mở. (3) Kiểm tra các nút thao tác trên lịch đã hoàn tất/đã hủy hoặc ứng viên đã nhận việc/bị loại.
- **Trước khi sửa:** (1) Lịch bị đưa ngược về trạng thái *"Chờ xác nhận"* kèm hạn 24 giờ — nếu ứng viên không xác nhận lại, hệ thống tự hủy lịch và tự loại hồ sơ. (2) Báo vắng mặt không hủy các lịch hẹn hoặc thư mời còn mở khác của ứng viên đó. (3) Vẫn cho bấm Sửa, Xóa, Báo vắng mặt hoặc Đặt lại lịch trên các lịch đã hoàn thành hoặc hồ sơ đã chốt kết quả.
- **Sau khi sửa:** (1) Sửa thông tin phụ không đổi giờ hay địa điểm vẫn giữ nguyên trạng thái *"Đã xác nhận"* của ứng viên. (2) Khi báo vắng mặt và loại hồ sơ, hệ thống tự động hủy toàn bộ lịch phỏng vấn và thư mời còn mở khác. (3) Chỉ bật các nút thao tác khi lịch hẹn và hồ sơ ứng viên thực sự còn đang mở.

### 4.7. `[Trung bình]` Cấp bậc trên Yêu cầu tuyển dụng lệch danh mục chức danh, tự hiện nhầm "Intern" và đứng màn hình khi có ký tự đặc biệt
- **Thao tác gây lỗi:** Tạo hoặc sửa Yêu cầu tuyển dụng có vị trí để trống cấp bậc, hoặc chọn cấp bậc có ký tự đặc biệt như dấu `+` hay dấu ngoặc đơn.
- **Trước khi sửa:** Danh sách cấp bậc bị lệch tên so với danh mục *Chức vụ*, ô để trống tự hiển thị nhầm thành *"Intern"*, và việc chọn cấp bậc có dấu `+` hoặc ngoặc đơn gây đứng màn hình.
- **Sau khi sửa:** Đồng bộ thống nhất danh mục cấp bậc với trang *Chức vụ*, giữ trống đúng thực tế nếu chưa khai báo và xử lý an toàn mọi ký tự đặc biệt.

### 4.8. `[Trung bình]` Tin tuyển dụng phát hành hôm nay bị ẩn ngoài trang tuyển dụng vào sáng sớm
- **Thao tác gây lỗi:** Lập tin tuyển dụng có ngày phát hành là ngày hôm nay → kiểm tra vào khung giờ từ `00:00` đến `06:59` sáng.
- **Trước khi sửa:** Trong trang quản trị nội bộ tin đã hiện *"Đang phát hành"*, nhưng ngoài trang tuyển dụng công khai ứng viên lại không thấy tin cho đến 7 giờ sáng.
- **Sau khi sửa:** Đồng bộ ngày phát hành và hạn nộp hồ sơ theo đúng ngày giờ Việt Nam, tin có ngày phát hành hôm nay hiển thị ngay từ `00:00` sáng trên cả hai phía.

### 4.9. `[Trung bình]` Cửa sổ chấm điểm phỏng vấn giữ lại điểm ứng viên cũ, dễ bấm đúp và không cập nhật bảng khi đổi trạng thái lỗi
- **Thao tác gây lỗi:** Mở chấm điểm ứng viên A → gõ điểm và nhận xét rồi bấm Hủy → mở chấm điểm ứng viên B; hoặc bấm nhanh 2 lần nút Lưu; hoặc chuyển trạng thái ứng viên gặp lỗi.
- **Trước khi sửa:** Điểm và nhận xét gõ dở của ứng viên A hiện sang cửa sổ của ứng viên B; bấm nhanh 2 lần gửi trùng yêu cầu; khi chuyển trạng thái gặp lỗi bảng không tự tải lại nên hiển thị lệch với dữ liệu thật.
- **Sau khi sửa:** Làm sạch hoàn toàn biểu mẫu chấm điểm mỗi khi mở hoặc đóng; khóa nút Lưu trong lúc đang xử lý tránh bấm đúp; luôn làm mới lại danh sách khi thao tác gặp lỗi.

### 4.10. `[Trung bình]` HR nhập hồ sơ nội bộ bị giới hạn như người ngoài, chọn nhầm tin đã đóng và không tự cập nhật chỉ tiêu tuyển
- **Thao tác gây lỗi:** HR vào mục *Hồ sơ ứng viên (ATS)* → bấm tự thêm hồ sơ mới; hoặc chốt ứng viên *"Đã nhận việc"*; hoặc xuất danh sách ứng viên vào sáng sớm.
- **Trước khi sửa:** HR tự nhập hồ sơ bị dính giới hạn số lần nộp liên tiếp như người ngoài và nhật ký ghi nhầm là ứng viên tự nộp từ trang công khai; danh sách chọn vị trí hiện cả tin hết hạn, chưa đến ngày đăng hoặc đã tuyển đủ người; chốt nhận việc xong không tự cập nhật lại số lượng đã tuyển; tên file xuất bị lùi 1 ngày vào sáng sớm.
- **Sau khi sửa:** HR nhập hồ sơ đi theo luồng nội bộ riêng (không bị giới hạn nộp và ghi đúng tài khoản HR thao tác vào nhật ký); chỉ hiển thị các tin tuyển dụng thực sự đang mở; tự cập nhật lại số lượng đã tuyển khi chốt nhận việc/loại hồ sơ; tên file xuất khớp ngày Việt Nam.

---

## 5. Hội nhập nhân sự mới (Pre-Onboarding & Onboarding) (4 lỗi)

### 5.1. `[Nghiêm trọng]` Yêu cầu ứng viên sửa hồ sơ nhận việc làm hỏng liên kết cũ nhưng không gửi liên kết mới
- **Thao tác gây lỗi:** Ứng viên đã nộp hồ sơ trước khi nhận việc → HR kiểm tra thấy thiếu/sai thông tin → bấm *"Yêu cầu sửa hồ sơ"*.
- **Trước khi sửa:** Hệ thống đổi hạn hiệu lực khiến liên kết cũ trong email của ứng viên bị hỏng không vào được nữa, ghi đè mất ghi chú thư mời ban đầu, nhưng lại không gửi email kèm liên kết mới → ứng viên không còn đường vào để sửa hồ sơ.
- **Sau khi sửa:** Giữ nguyên ghi chú thư mời gốc (chỉ nối thêm nội dung yêu cầu chỉnh sửa), tạo liên kết mới còn hiệu lực và tự động gửi email kèm liên kết mới tới ứng viên.

### 5.2. `[Cao]` Hoàn tất hội nhập làm mất luôn mật khẩu tạm của tài khoản nhân viên mới tạo
- **Thao tác gây lỗi:** Nhân sự mới chưa có tài khoản đăng nhập Cổng Nhân viên → HR bấm *"Hoàn tất hội nhập"* để hệ thống tự khởi tạo tài khoản.
- **Trước khi sửa:** Hệ thống tạo xong tài khoản và mật khẩu tạm ở phía sau nhưng không hiển thị lên màn hình cho HR, khiến HR không biết mật khẩu để bàn giao cho nhân viên.
- **Sau khi sửa:** Hiển thị ngay hộp thoại chứa Tên đăng nhập và Mật khẩu tạm sau khi hoàn tất hội nhập (đồng thời gửi email chào mừng nếu nhân viên có email) để HR bàn giao kịp thời.

### 5.3. `[Cao]` Cho chốt hoàn tất hội nhập khi chưa làm đầu việc nào (0/12 mục) & cho đánh dấu hội nhập lên người đã nghỉ
- **Thao tác gây lỗi:** (1) Nhân sự mới chưa được đánh dấu hoàn thành bất kỳ đầu việc hội nhập nào (0/12 mục) → HR bấm *"Hoàn tất hội nhập"* mà không bật tùy chọn cho phép chốt thiếu việc. (2) Thực hiện đánh dấu danh sách hội nhập cho nhân sự không còn ở giai đoạn hội nhập (VD đã chính thức hoặc đã nghỉ việc).
- **Trước khi sửa:** (1) Hệ thống thấy danh sách trống nên hiểu nhầm là đã làm xong hết và cho chốt hoàn tất ở mức 0/12 mục. (2) Vẫn cho phép cập nhật đầu việc hội nhập cho nhân sự không còn đang hội nhập hoặc thuộc nhóm phụ trách sai quy chuẩn.
- **Sau khi sửa:** (1) Đối chiếu đủ toàn bộ 12 đầu việc hội nhập tiêu chuẩn của công ty, chặn không cho chốt nếu còn thiếu việc (trừ khi HR chủ động xác nhận chốt thiếu việc). (2) Chỉ cho phép tích đánh dấu đầu việc cho nhân sự đang trong giai đoạn hội nhập và thuộc đúng 4 nhóm phụ trách chuẩn (*IT, Hành chính, Nhân sự, Quản lý*).

### 5.4. `[Trung bình]` Nút hoàn tất hội nhập luôn ghi "Bắt đầu Thử việc" kể cả với nhân viên Chính thức hoặc Thực tập
- **Thao tác gây lỗi:** Mở màn hình *Quản lý Hội nhập* cho một nhân sự ký thẳng hợp đồng *Chính thức* hoặc *Thực tập sinh*.
- **Trước khi sửa:** Nút bấm, chân bảng và hộp thoại xác nhận đều luôn ghi cố định *"Bắt đầu Thử việc"*, gây hiểu nhầm khi HR thao tác.
- **Sau khi sửa:** Tự động nhận diện loại hợp đồng hiệu lực của nhân sự để hiển thị chính xác trạng thái đích tương ứng (*Thực tập*, *Thử việc* hoặc *Chính thức*).

---

## 6. Quản lý Nhân sự cốt lõi (Hồ sơ, Hợp đồng, Quyết định, Thôi việc, Tổ chức) (20 lỗi)

### 6.1. `[Nghiêm trọng]` Đánh giá "Không đạt" thử việc ghi nhầm ngày nghỉ việc cách 1 năm sau & tự bật lại cửa sổ ký hợp đồng cho người đã nghỉ
- **Thao tác gây lỗi:** Mở chi tiết hợp đồng Thử việc hoặc Thực tập (từ đường dẫn ký nhanh) → chọn kết quả đánh giá *"Không đạt"* → bấm xác nhận.
- **Trước khi sửa:** Hệ thống gửi nhầm ngày kết thúc dự kiến cách tận 1 năm sau làm ngày nghỉ việc; truyền thiếu loại hợp đồng khi đánh giá Thực tập sinh; hoàn tất xong không làm sạch đường dẫn khiến cửa sổ ký hợp đồng tự bật lại cho người đã nghỉ việc; các quyết định nhân sự tương lai cũng không được tự hủy.
- **Sau khi sửa:** Tự đưa ngày kết thúc về ngày hiện tại theo giờ Việt Nam khi chọn *"Không đạt"*, không cho ngày kết thúc sớm hơn ngày bắt đầu hợp đồng, truyền đúng loại hợp đồng cho cả Thực tập và Thử việc, đóng sạch cửa sổ (không tự bật lại cho người đã nghỉ) và tự động hủy các quyết định tương lai chưa áp dụng.

### 6.2. `[Nghiêm trọng]` Thu hồi hoặc từ chối Quyết định Thôi việc làm tiến độ bàn giao nhảy lên 100% dù chưa bàn giao đủ
- **Thao tác gây lỗi:** Nhân sự đang làm thủ tục bàn giao nghỉ việc (VD mới làm xong 3/13 đầu việc) → HR thu hồi hoặc từ chối Quyết định Thôi việc để lập lại → sau đó vào xem danh sách bàn giao và bấm chốt nghỉ việc.
- **Trước khi sửa:** Việc thu hồi/từ chối quyết định vô tình xóa sạch toàn bộ 10 đầu việc chưa làm và xóa ngày dự kiến nghỉ, khiến hệ thống thấy chỉ còn 3/3 việc đã làm = `100%` và cho bấm chốt nghỉ việc luôn dù chưa bàn giao đủ tài sản hay công việc.
- **Sau khi sửa:** Giữ nguyên danh sách bàn giao và ngày nghỉ dự kiến nếu nhân sự đã bắt đầu hoàn thành đầu việc; khi bấm chốt nghỉ việc, hệ thống bắt buộc đối chiếu đủ toàn bộ 13 đầu việc bàn giao tiêu chuẩn của công ty.

### 6.3. `[Nghiêm trọng]` Mọi Quyết định nhân sự khác đều bị lưu nhầm án kỷ luật "Khiển trách — 03 tháng"
- **Thao tác gây lỗi:** Tạo mới hoặc chỉnh sửa bất kỳ Quyết định nào không phải Kỷ luật (VD: *Khen thưởng*, *Điều chỉnh lương*, *Bổ nhiệm*, *Điều chuyển*).
- **Trước khi sửa:** Biểu mẫu luôn âm thầm lưu kèm hình thức *"Khiển trách"* và thời hạn *"03 tháng"* vào hồ sơ quyết định, làm sai lệch dữ liệu pháp lý của nhân viên.
- **Sau khi sửa:** Chỉ lưu hình thức và thời hạn kỷ luật đối với Quyết định *Kỷ luật*, và chỉ lưu tiền thưởng đối với Quyết định *Khen thưởng*; các loại quyết định khác để trống hoàn toàn các mục không liên quan.

### 6.4. `[Cao]` Bấm "Hủy" khi sửa hồ sơ nhân viên không hoàn tác lại thông tin cũ & tải tệp vô tình lưu luôn dữ liệu đã hủy
- **Thao tác gây lỗi:** Mở *Chi tiết Hồ sơ nhân viên* → bấm *Chỉnh sửa* → gõ thay đổi thông tin rồi đổi ý bấm *Hủy* → sau đó tải lên hoặc xóa một tệp đính kèm.
- **Trước khi sửa:** Bấm *Hủy* chỉ đóng chế độ nhập nhưng dữ liệu sửa dở vẫn còn nguyên trên màn hình; ngay khi tải lên hoặc xóa tệp đính kèm, hệ thống gửi cả phần sửa dở đi lưu đè (và dễ gặp lỗi quá dung lượng khi hồ sơ có nhiều tệp).
- **Sau khi sửa:** Bấm *Hủy* hoàn tác nguyên trạng toàn bộ thông tin về đúng dữ liệu ban đầu; thao tác tải lên hoặc xóa tệp chỉ lưu đúng danh sách tệp đính kèm, không đụng tới thông tin hồ sơ.

### 6.5. `[Cao]` Chọn hàng loạt nhân viên ở phòng ban này rồi chuyển bộ lọc sang phòng khác dễ xóa hoặc xuất nhầm người
- **Thao tác gây lỗi:** Tại *Danh sách nhân viên*, lọc phòng ban A → tích chọn nhiều nhân viên → đổi bộ lọc sang phòng ban B → bấm Xuất danh sách hoặc thao tác hàng loạt.
- **Trước khi sửa:** Các nhân viên đã tích chọn ở phòng ban A dù đang bị ẩn đi vẫn còn nằm trong danh sách chọn, dẫn đến xuất file hoặc thao tác nhầm sang nhân sự phòng khác.
- **Sau khi sửa:** Thao tác chọn hàng loạt chỉ áp dụng trên đúng danh sách nhân viên đang hiển thị theo bộ lọc hiện tại.

### 6.6. `[Cao]` Cho lập hợp đồng xác định thời hạn không có ngày kết thúc hoặc vượt quá 36 tháng; thêm hợp đồng từ hồ sơ tự gán lương đóng BHXH cho Thử việc/Thực tập
- **Thao tác gây lỗi:** (1) Lập Hợp đồng xác định thời hạn nhưng để trống ngày kết thúc hoặc nhập thời hạn dài hơn 36 tháng. (2) Vào *Hồ sơ nhân viên* → bấm thêm Hợp đồng Thử việc hoặc Thực tập mới.
- **Trước khi sửa:** (1) Hệ thống vẫn cho lưu hợp đồng xác định thời hạn không có ngày kết thúc hoặc vượt quá giới hạn tối đa 36 tháng theo Bộ luật Lao động 2019. (2) Cửa sổ thêm hợp đồng tại trang hồ sơ thiếu ô *Lương đóng BHXH* và *Phụ cấp*, đồng thời tự gán lương đóng BHXH bằng lương cơ bản cho cả Thử việc và Thực tập.
- **Sau khi sửa:** (1) Bắt buộc nhập ngày kết thúc và giới hạn tối đa 36 tháng cho hợp đồng xác định thời hạn. (2) Bổ sung đầy đủ ô *Lương đóng BHXH* và *Phụ cấp* ngay trong cửa sổ thêm hợp đồng tại hồ sơ nhân viên, mặc định mức đóng BHXH bằng `0 đ` cho Thử việc và Thực tập.

### 6.7. `[Cao]` Hợp đồng có lương đóng BHXH bằng 0 bị tự đổi thành bằng lương cơ bản khi xem lại hoặc sửa lương
- **Thao tác gây lỗi:** Mở xem chi tiết một hợp đồng có mức lương đóng BHXH bằng `0 đ` (VD: Thử việc, Thực tập hoặc miễn đóng BHXH), hoặc chỉnh sửa mức lương cơ bản trên hợp đồng đó.
- **Trước khi sửa:** Hệ thống hiểu nhầm giá trị `0 đ` là "chưa nhập" nên tự động thay thế mức đóng BHXH thành bằng đúng lương cơ bản khi hiển thị và khi sửa lương, làm sai phần ước tính tiền bảo hiểm.
- **Sau khi sửa:** Giữ nguyên chính xác mức lương đóng BHXH bằng `0 đ` ở cả lúc xem chi tiết, chỉnh sửa lương cơ bản và phần ước tính tiền bảo hiểm.

### 6.8. `[Cao]` Khi nhân viên có sẵn hợp đồng gia hạn cho tháng sau, bộ lọc và bảng Hợp đồng hiển thị lệch hai hợp đồng khác nhau
- **Thao tác gây lỗi:** Nhân viên đang có hợp đồng hiện hành và HR đã lập sẵn hợp đồng gia hạn có hiệu lực vào tháng sau → mở trang *Quản lý Hợp đồng*, dùng bộ lọc, sắp xếp hoặc xuất danh sách.
- **Trước khi sửa:** Bộ lọc xét theo hợp đồng đang thực sự có hiệu lực hôm nay, nhưng bảng hiển thị, thứ tự ưu tiên và file xuất lại lấy nhầm hợp đồng tương lai (hoặc ngược lại), làm số liệu giữa bộ lọc và bảng mâu thuẫn nhau.
- **Sau khi sửa:** Thống nhất lấy đúng hợp đồng đang có hiệu lực thực tế hiện tại cho toàn bộ bộ lọc, bảng hiển thị, sắp xếp và file xuất.

### 6.9. `[Cao]` Vẫn duyệt được Quyết định đổi lương hoặc Sa thải rơi vào kỳ lương đã khóa sổ
- **Thao tác gây lỗi:** Kỳ lương tháng đã được khóa sổ → HR bấm duyệt Quyết định *Bổ nhiệm / Miễn nhiệm / Điều chuyển / Tiếp nhận* có kèm mức lương mới, hoặc Quyết định *Kỷ luật Sa thải* có ngày hiệu lực nằm trong tháng đã khóa sổ đó.
- **Trước khi sửa:** Hệ thống chỉ kiểm tra khóa kỳ lương cho Quyết định *Điều chỉnh lương* và *Thôi việc*, bỏ sót các loại quyết định còn lại làm lệch dữ liệu giữa hồ sơ nhân sự và bảng lương đã chốt.
- **Sau khi sửa:** Chặn phê duyệt tất cả các loại quyết định có thay đổi mức lương hoặc quyết định *Sa thải* nếu ngày hiệu lực rơi vào kỳ lương đã khóa sổ.

### 6.10. `[Cao]` Bổ nhiệm/Miễn nhiệm sang chức danh thuộc phòng ban khác không đổi phòng ban, lách định biên và không cập nhật vai trò quản lý
- **Thao tác gây lỗi:** Lập Quyết định *Bổ nhiệm*, *Miễn nhiệm* hoặc *Cách chức* chuyển nhân viên sang một chức danh thuộc phòng ban khác (VD từ Nhân viên phòng A lên Trưởng phòng B).
- **Trước khi sửa:** Hệ thống chỉ đổi chức danh nhưng giữ nguyên phòng ban cũ (tạo ra cặp Phòng ban – Chức danh không hợp lý), bỏ qua bước kiểm tra định biên phòng ban đích và không tự cập nhật vai trò quản lý tương ứng.
- **Sau khi sửa:** Khi chọn chức danh mới, hệ thống tự động đồng bộ phòng ban tương ứng, kiểm tra chặt định biên phòng ban đích trước khi duyệt và tự cập nhật vai trò quản lý mới cho nhân viên.


### 6.11. `[Cao]` Phụ lục tăng lương có thể gắn nhầm sang hợp đồng cũ và tạo trùng số phụ lục giữa các nhân viên
- **Thao tác gây lỗi:** Duyệt Quyết định điều chỉnh lương cho nhân viên đang có nhiều hợp đồng hiệu lực/gia hạn, hoặc duyệt liên tiếp quyết định tăng lương cho nhiều nhân viên khác nhau.
- **Trước khi sửa:** Phụ lục tăng lương không đảm bảo gắn đúng vào hợp đồng hiệu lực mới nhất (lệch với hợp đồng được cập nhật lương), đồng thời cách đặt số phụ lục dễ bị trùng nhau giữa các nhân viên.
- **Sau khi sửa:** Phụ lục luôn gắn chính xác vào hợp đồng hiệu lực mới nhất và số phụ lục được gắn kèm mã nhân viên, bảo đảm duy nhất không trùng lặp.

### 6.12. `[Cao]` In biên bản thu hồi tài sản nghỉ việc (BM-02) vẫn ghi thiết bị vừa thu hồi là "Chưa thu hồi"; đổi nhân viên hiện nhầm dữ liệu người trước
- **Thao tác gây lỗi:** Mở bảng bàn giao nghỉ việc của nhân viên → bấm thu hồi nhanh tài sản ngay trên màn hình → bấm *In biên bản BM-02*; hoặc đóng bảng nhân viên A rồi mở sang nhân viên B khi gặp lỗi tải dữ liệu.
- **Trước khi sửa:** Biên bản BM-02 vẫn đọc danh sách thiết bị cũ trước lúc thu hồi nên in ra là *"Chưa thu hồi"*; đóng/mở sang nhân viên khác không xóa dữ liệu cũ nên nếu tải lỗi sẽ hiện nhầm danh sách bàn giao của nhân viên A.
- **Sau khi sửa:** Làm sạch dữ liệu cũ mỗi khi đóng hoặc mở bảng nhân viên mới; biên bản BM-02 luôn cập nhật tức thì đúng trạng thái thiết bị vừa thu hồi.

### 6.13. `[Cao]` Số ngày báo trước nghỉ việc tự giảm đi 1 ngày sau mỗi ngày trôi qua, báo sai thành "Báo gấp"
- **Thao tác gây lỗi:** HR khởi tạo quy trình nghỉ việc cho nhân viên (chưa lập Quyết định Thôi việc ngay) → vài ngày sau quay lại màn hình *Theo dõi bàn giao thôi việc*.
- **Trước khi sửa:** Hệ thống lấy ngày hiện tại để tính số ngày báo trước nên cứ mỗi ngày trôi qua số ngày báo trước lại bị tụt đi 1 ngày và tự nhảy cảnh báo sai thành *"Báo gấp"*.
- **Sau khi sửa:** Cố định mốc ngày khởi tạo yêu cầu nghỉ việc ban đầu để số ngày báo trước luôn phản ánh đúng thời điểm nhân viên báo nghỉ.

### 6.14. `[Trung bình]` Hạn thử việc 60 ngày gây lỗi cho trình độ Trung cấp/Sơ cấp, phụ lục tương lai hiện sớm "Hiện hành" & tải nhiều tệp nặng bị lỗi
- **Thao tác gây lỗi:** (1) Mở ký hợp đồng Thử việc cho nhân sự trình độ Trung cấp/Sơ cấp (hoặc bấm Hủy khi mở từ đường dẫn ký nhanh). (2) Lập phụ lục tăng lương có ngày hiệu lực vào tháng sau. (3) Chuyển Thực tập sinh sang Thử việc. (4) Tải cùng lúc nhiều tệp đính kèm dung lượng lớn trên hợp đồng.
- **Trước khi sửa:** (1) Biểu mẫu điền sẵn 60 ngày thử việc vượt trần 30 ngày theo luật cho trình độ Trung cấp/Sơ cấp nên bấm lưu bị từ chối; bấm Hủy vẫn giữ đường dẫn ký nhanh. (2) Phụ lục chưa đến ngày hiệu lực đã gắn nhãn *"Hiện hành"*. (3) Thông báo sau khi chuyển Thực tập → Thử việc ghi sai nội dung. (4) Tải nhiều tệp cộng dồn quá lớn bị báo lỗi đột ngột.
- **Sau khi sửa:** (1) Tự động tính hạn thử việc đúng 30 ngày với trình độ Trung cấp/Sơ cấp theo cấu hình luật và làm sạch đường dẫn khi bấm Hủy. (2) Chỉ gắn nhãn *"Hiện hành"* khi phụ lục đã đến ngày hiệu lực. (3) Hiển thị đúng thông báo khi chuyển Thực tập → Thử việc. (4) Cảnh báo và giới hạn tổng dung lượng tệp đính kèm tối đa `15 MB` trước khi tải lên.

### 6.15. `[Trung bình]` Bấm sắp xếp cột "Trạng thái" trên bảng Hợp đồng lại sắp theo trạng thái Nhân viên
- **Thao tác gây lỗi:** Tại màn hình *Quản lý Hợp đồng*, bấm vào tiêu đề cột *"Trạng thái"* để sắp xếp danh sách.
- **Trước khi sửa:** Hệ thống sắp xếp theo trạng thái làm việc của nhân viên thay vì trạng thái của hợp đồng (đang hiệu lực, sắp hết hạn, đã hết hạn...).
- **Sau khi sửa:** Sắp xếp chính xác theo đúng trạng thái hợp đồng đang hiển thị trên cột.

### 6.16. `[Trung bình]` Khởi tạo thôi việc đọc nhầm hợp đồng cũ, ngày nghỉ mặc định lệch sáng sớm, phép 0 ngày tự nhảy 12 & BM-02 gộp thiết bị hỏng/mất vào "Chưa thu hồi"
- **Thao tác gây lỗi:** Bấm *Khởi tạo thôi việc* cho nhân sự có nhiều hợp đồng lịch sử hoặc có số ngày phép năm bằng `0` (hoặc thao tác lúc `00:00–06:59` sáng); hoặc in biên bản BM-02 cho nhân viên có thiết bị đã ghi nhận hỏng/mất.
- **Trước khi sửa:** Biểu mẫu đọc nhầm hợp đồng cũ thay vì hợp đồng đang hiệu lực; ngày nghỉ mặc định bị lùi 1 ngày vào sáng sớm; số ngày phép bằng `0` tự nhảy thành `12 ngày`; biên bản BM-02 gộp cả thiết bị đã báo *Hỏng / Mất* thành *"Chưa thu hồi"*.
- **Sau khi sửa:** Chọn đúng hợp đồng đang hiệu lực, ngày nghỉ mặc định chuẩn lịch Việt Nam, giữ nguyên số `0` ngày phép và phân biệt rạch ròi từng trạng thái tài sản (*Đã thu hồi, Hư hỏng, Thất lạc, Chưa thu hồi*) trên biên bản BM-02.

### 6.17. `[Trung bình]` Không xóa trắng được 5 thông tin hồ sơ nhân viên, thiếu ô nhập Bằng cấp/Chứng chỉ & hiện thâm niên số âm
- **Thao tác gây lỗi:** (1) Sửa *Hồ sơ nhân viên* rồi xóa trắng một số trường thông tin phụ. (2) Bấm thêm Bằng cấp hoặc Chứng chỉ mới. (3) Xem hồ sơ nhân viên có ngày nhận việc dự kiến ở tương lai.
- **Trước khi sửa:** (1) Có 5 trường thông tin không xóa trắng được vì tự khôi phục về giá trị cũ. (2) Cửa sổ thêm Bằng cấp/Chứng chỉ thiếu ô nhập *Năm tốt nghiệp*, *Xếp loại* và *Ngày cấp/Hết hạn* nhưng lại tự lưu cứng giá trị mặc định (VD *"Giỏi"*, ngày bị lệch vào sáng sớm). (3) Mục thâm niên hiển thị số âm cho nhân sự chưa đến ngày nhận việc.
- **Sau khi sửa:** (1) Cho phép xóa trắng bình thường toàn bộ các trường thông tin phụ khi chỉnh sửa. (2) Bổ sung đầy đủ các ô nhập *Năm tốt nghiệp*, *Xếp loại*, *Ngày cấp* và *Ngày hết hạn* (chuẩn lịch Việt Nam). (3) Hiển thị rõ *"Chưa gia nhập"* thay vì số âm cho nhân sự có ngày vào làm ở tương lai.

### 6.18. `[Trung bình]` Cho tạo nhân viên mới thẳng ở trạng thái "Đã nghỉ việc", chọn nhầm phòng đóng/quản lý nghỉ & sai sót khi nhập/xuất Excel nhân viên
- **Thao tác gây lỗi:** Tạo mới nhân viên; hoặc nhập hàng loạt nhân viên từ file Excel; hoặc xuất danh sách nhân viên có giới tính *"Khác"* ra file Excel.
- **Trước khi sửa:** Cho phép tạo nhân viên mới ngay ở trạng thái *"Đã nghỉ việc"*; danh sách chọn vẫn hiện phòng ban đã đóng, chức danh ngưng dùng và quản lý đã nghỉ việc; nhập Excel bỏ sót kiểm tra trùng SĐT/Mã số thuế, gõ sai tên phòng ban vẫn cho lưu thành trống, và lỗi nhận diện chữ hoa/thường ở Giới tính/Trạng thái; xuất Excel tự đổi giới tính *"Khác"* hoặc để trống thành *"Nam"*.
- **Sau khi sửa:** Chặn tạo mới nhân viên ở trạng thái *"Đã nghỉ việc"*; chỉ hiển thị phòng ban/chức danh đang hoạt động và quản lý đang làm việc; nhập Excel kiểm tra chặt trùng SĐT/Mã số thuế, báo lỗi rõ nếu sai tên phòng ban/chức danh và tự chuẩn hóa chữ hoa/thường; xuất Excel giữ nguyên chính xác giới tính *"Khác"* hoặc để trống.

### 6.19. `[Trung bình]` Tải bản scan Quyết định nháp chạy nhầm luồng sửa toàn bộ; đổi quyết định sửa giữ dữ liệu cũ; thôi việc sót Quyết định "Sa thải"
- **Thao tác gây lỗi:** (1) Mở chi tiết một Quyết định ở trạng thái *Bản nháp* → tải bản scan đính kèm. (2) Chuyển trực tiếp từ sửa Quyết định A sang sửa Quyết định B. (3) Lập Quyết định chọn chức danh đã ngưng hoạt động, hoặc duyệt Quyết định Tiếp nhận. (4) Xem màn hình *Quản lý Thôi việc* khi có nhân sự bị *Kỷ luật Sa thải*.
- **Trước khi sửa:** (1) Tải bản scan trên quyết định nháp lại kích hoạt toàn bộ luồng chỉnh sửa quyết định, gây lỗi vượt định biên hoặc ghi đè dữ liệu gốc. (2) Chuyển sang sửa Quyết định B vẫn giữ lại dữ liệu của Quyết định A. (3) Không kiểm tra chức danh mới còn hoạt động hay không; duyệt Quyết định Tiếp nhận không ghi nhận ngày vào chính thức. (4) Danh sách bàn giao thôi việc bỏ sót các nhân sự có Quyết định kỷ luật hình thức *"Sa thải"*.
- **Sau khi sửa:** (1) Tải bản scan chỉ cập nhật riêng tệp đính kèm, không động tới nội dung hay định biên của quyết định nháp. (2) Tự động nạp lại đúng dữ liệu khi chuyển sang sửa quyết định khác. (3) Chặn chọn chức danh đã ngưng hoạt động và tự cập nhật ngày vào chính thức khi duyệt Quyết định Tiếp nhận. (4) Đồng bộ đầy đủ Quyết định kỷ luật *"Sa thải"* vào danh sách theo dõi thôi việc.

### 6.20. `[Trung bình]` Xóa phòng ban không phân biệt người đang làm với người đã nghỉ; sửa tên tự đè mã phòng; xóa trắng định biên lưu thành 1; chức vụ dễ lưu trùng
- **Thao tác gây lỗi:** (1) Xóa một phòng ban không còn ai làm việc nhưng còn lưu hồ sơ người đã nghỉ. (2) Tự đặt mã phòng ban rồi quay lại sửa tên phòng ban, hoặc xóa trắng ô Định biên rồi bấm Lưu. (3) Bấm đúp nhanh nút Lưu khi tạo Chức vụ, hoặc nhập Excel chức vụ có cấp bậc viết sai chuẩn.
- **Trước khi sửa:** (1) Hệ thống báo chung chung *"Phòng ban còn nhân viên"* dù trên bảng hiển thị `0` người đang làm việc. (2) Sửa tên phòng ban tự ghi đè mất mã phòng ban đã tự nhập; xóa trắng định biên bị âm thầm lưu thành `1`. (3) Bấm đúp nút Lưu ở Chức vụ tạo trùng bản ghi; nhập Excel nhận cả tên cấp bậc ngoài danh mục chuẩn.
- **Sau khi sửa:** (1) Phân biệt rõ thông báo giữa phòng ban còn nhân sự đang làm việc với phòng ban còn lưu trữ hồ sơ lịch sử người đã nghỉ. (2) Giữ nguyên mã phòng ban nếu người dùng đã tự sửa; bắt buộc nhập định biên hợp lệ (từ `1` đến `1.000`). (3) Khóa nút Lưu chống bấm đúp ở trang Chức vụ và chỉ chấp nhận các cấp bậc thuộc danh mục chuẩn khi nhập Excel.

---

## 7. Chấm công, Nghỉ phép, Tăng ca (OT), Ca làm việc & Ngày lễ (10 lỗi)

### 7.1. `[Nghiêm trọng]` Nộp đơn nghỉ phép cho đầu năm sau vào cuối năm nay khiến hệ thống cấp ứng trước 12 ngày phép và chốt sớm 5 ngày phép tồn ảo
- **Thao tác gây lỗi:** Cuối năm hiện tại (VD tháng 12/2026), nhân viên nộp đơn xin nghỉ phép cho đầu năm sau (VD ngày `02/01/2027`) hoặc sau đó hủy đơn.
- **Trước khi sửa:** Hệ thống lập tức cấp ứng trước trọn gói 12 ngày phép cho cả năm sau (vượt quy định tích lũy từng tháng) và chốt sớm luôn 5 ngày phép tồn chuyển sang năm sau — ngay cả khi cuối tháng 12 nhân viên nghỉ hết sạch phép năm cũ, sinh ra phép tồn ảo.
- **Sau khi sửa:** Khi nộp đơn cho năm sau, hệ thống chỉ ghi nhận giữ chỗ số ngày đã đăng ký và kiểm tra hạn mức tạm tính; sang đúng đầu năm mới mới tự động cộng phép tích lũy thực tế và kết chuyển đúng số phép tồn còn dư thật sự của năm cũ.

### 7.2. `[Cao]` Công xem trước trên màn hình Chấm công lệch quy định thực tế; sửa ngày phép nửa buổi làm mất giờ chấm công & lệch múi giờ
- **Thao tác gây lỗi:** HR mở sửa chấm công thủ công cho nhân viên đi muộn quá mốc cắt công sáng, hoặc ngày Thứ 7 làm việc nhân đôi công (×2) có nghỉ phép/nghỉ lễ, hoặc chỉnh sửa ngày nhân viên nghỉ phép nửa buổi có đi làm nửa buổi còn lại; hoặc thao tác trên máy tính khác múi giờ Việt Nam.
- **Trước khi sửa:** Số công xem trước bỏ qua chính sách ca làm việc hiện hành, tính lệch khi đi muộn qua mốc buổi sáng (`0.50` công thay vì `0.44` công) và quên nhân đôi công Thứ 7 cho ngày nghỉ phép/lễ; khi lưu chỉnh sửa ngày nghỉ phép nửa buổi lại xóa trắng giờ vào/giờ ra đã chấm công; giờ chấm công bị lệch nếu máy tính đặt múi giờ ngoài Việt Nam.
- **Sau khi sửa:** Công xem trước đồng bộ 100% với công thức tính công thực tế của công ty (cả chế độ tính theo tỷ lệ giờ, chế độ theo bậc, mốc cắt công sáng và hệ số ×2 Thứ 7); giữ nguyên giờ vào/giờ ra khi nhân viên nghỉ nửa buổi có đi làm; giờ chấm công hiển thị và lưu chuẩn theo giờ Việt Nam.

### 7.3. `[Cao]` Đang xem bảng công tháng cũ mà bấm sang tab "Nhật ký theo ngày" bị hiện bảng trống rỗng
- **Thao tác gây lỗi:** HR đang xem *Ma trận công* hoặc *Tổng hợp công* của một tháng cũ (VD tháng 10) → bấm chuyển sang tab *"Nhật ký theo ngày"*.
- **Trước khi sửa:** Bảng bị lệch tháng nên hiện trống rỗng như chưa có dữ liệu chấm công, rất dễ khiến HR hiểu nhầm rồi bấm lại *"Quét chốt công"* gây ghi đè ngoài ý muốn.
- **Sau khi sửa:** Khi chuyển sang tab *"Nhật ký theo ngày"*, hệ thống tự đồng bộ đúng tháng/năm của ngày đang chọn và hiển thị đầy đủ dữ liệu chấm công.

### 7.4. `[Cao]` Duyệt đơn xin đi muộn/về sớm trên ngày nhân viên đã nghỉ phép nửa buổi gây cộng đúp công
- **Thao tác gây lỗi:** Trong cùng một ngày, nhân viên vừa có đơn nghỉ phép nửa buổi đã duyệt, vừa đi làm nửa buổi còn lại và nộp thêm đơn giải trình đi muộn/về sớm → HR bấm duyệt đơn giải trình đó.
- **Trước khi sửa:** Hệ thống cộng dồn lại toàn bộ số công ghi nhận trước đó (gồm cả công đi làm lẫn công phép) với công làm việc mới tính lại, làm tổng công ngày đó bị cộng đúp vượt thực tế.
- **Sau khi sửa:** Tách bạch chính xác phần công nghỉ phép hưởng lương thực tế từ đơn nghỉ phép đã duyệt rồi mới cộng với phần công làm việc được điều chỉnh, không còn cộng đúp công.

### 7.5. `[Trung bình]` Bấm xem ảnh hoặc tệp minh chứng trên đơn xin nghỉ phép bị chặn không mở được
- **Thao tác gây lỗi:** Nhân viên nộp đơn nghỉ phép (VD nghỉ ốm, nghỉ hiếu hỉ) có đính kèm giấy tờ minh chứng → HR mở danh sách đơn và bấm vào đường dẫn xem tệp đính kèm.
- **Trước khi sửa:** Trình duyệt báo lỗi không có quyền truy cập hoặc không tìm thấy tệp, HR không xem được chứng từ để duyệt đơn.
- **Sau khi sửa:** Tệp đính kèm mở xem qua đường dẫn xác thực an toàn, hiển thị đầy đủ hình ảnh và tài liệu ngay khi bấm vào.

### 7.6. `[Trung bình]` Lọc đơn nghỉ phép lệch tháng ngày mùng 1, nhãn loại phép không giữ đúng chế độ lúc nộp & ghi cứng "Cả ngày (1.0 công)"
- **Thao tác gây lỗi:** (1) Lọc đơn nghỉ phép theo tháng với đơn bắt đầu ngày mùng 1 (khi lệch múi giờ). (2) Công ty thay đổi chính sách trừ phép/hưởng lương sau khi nhân viên đã nộp đơn. (3) Xem đơn nghỉ nhiều ngày liên tiếp hoặc rơi vào Thứ 7 ×2. (4) Công ty thay đổi ngưỡng số ngày bắt buộc có người bàn giao khác `2 ngày`.
- **Trước khi sửa:** (1) Đơn ngày mùng 1 bị rơi sang tháng trước khi lọc. (2) Nhãn loại phép thay đổi theo chính sách mới thay vì giữ đúng chế độ đã chốt lúc nộp đơn. (3) Ghi cố định *"Cả ngày (1.0 công)"* hoặc *"Nửa ngày (0.5 công)"* sai lệch với đơn nhiều ngày hoặc Thứ 7 ×2. (4) Luôn hiện cố định ngưỡng bàn giao *"trên 2 ngày"*.
- **Sau khi sửa:** (1) Lọc tháng/năm theo đúng ngày lịch Việt Nam không lệch ngày mùng 1. (2) Nhãn hiển thị bám sát đúng chế độ hưởng lương/trừ phép đã chốt tại thời điểm nộp đơn. (3) Bỏ ghi chú số công cứng gây hiểu nhầm trên đơn nhiều ngày/Thứ 7. (4) Áp dụng ngưỡng bàn giao động theo cấu hình công ty.

### 7.7. `[Trung bình]` Bảng Tổng hợp công tháng đếm thiếu lượt về sớm & đếm nhầm nghỉ không lương/nửa buổi thành 1 ngày phép
- **Thao tác gây lỗi:** Mở mục *Tổng hợp tháng* trong trang *Quản lý Chấm công* để đối chiếu trước khi tính lương.
- **Trước khi sửa:** Cột *"Đi muộn / Thiếu giờ"* bỏ sót hoàn toàn các lượt về sớm (và tính nhầm ngày nghỉ/vắng mặt vào thiếu giờ); cột *"Nghỉ phép (P)"* đếm cả ngày nghỉ không lương và ngày nghỉ nửa buổi có đi làm thành `1 ngày phép`.
- **Sau khi sửa:** Cột *"Đi muộn / Thiếu giờ"* thống kê đầy đủ cả đi muộn, về sớm và quên chấm công ra của các ngày đi làm; cột *"Nghỉ phép (P)"* chỉ cộng đúng số ngày nghỉ phép hưởng lương thực tế (nghỉ nửa buổi tính `0.5` ngày, không cộng nghỉ không lương).

### 7.8. `[Trung bình]` HR lập đơn giải trình chấm công hộ nhân viên bị tự điền giờ quẹt thẻ giả
- **Thao tác gây lỗi:** HR vào mục *Giải trình chấm công* → bấm tạo đơn giải trình hộ nhân viên → chọn loại đơn mà không nhập giờ cũ rồi bấm Lưu.
- **Trước khi sửa:** Hệ thống tự động điền sẵn giờ chấm công giả mặc định (`07:54` hoặc `17:35`) lưu thẳng vào hồ sơ giải trình, làm sai lệch dữ liệu đối soát chấm công.
- **Sau khi sửa:** Xóa bỏ hoàn toàn các mốc giờ giả lập; nếu không có giờ chấm công cũ thì để trống đúng thực tế kèm mô tả trung thực.

### 7.9. `[Trung bình]` Duyệt tăng ca gợi ý đặc cách cho trường hợp bị chặn cứng, cho nhập vượt giờ xin & ẩn cảnh báo 80% trần tăng ca
- **Thao tác gây lỗi:** HR mở duyệt đơn tăng ca mà nhân viên chưa chấm công ra, không ở lại làm thêm sau giờ tan ca hoặc chưa đến thời điểm làm; hoặc nhập số giờ nghiệm thu lớn hơn số giờ nhân viên đăng ký; hoặc duyệt cho nhân viên sắp chạm trần tăng ca tháng/năm.
- **Trước khi sửa:** Màn hình vẫn bật nút duyệt kèm gợi ý ghi *"Lý do đặc cách"* nhưng bấm duyệt luôn bị hệ thống chặn cứng; ô nhập giờ nghiệm thu cho nhập vượt quá số giờ đăng ký; thông báo cảnh báo chạm 80% trần tăng ca bị ẩn không hiện lên; ngày trong cửa sổ duyệt có thể bị lệch múi giờ.
- **Sau khi sửa:** Khóa nút phê duyệt và hiện cảnh báo đỏ rõ ràng ngay từ đầu với các trường hợp không đạt đối soát chấm công; giới hạn giờ nghiệm thu không vượt quá số giờ đăng ký và trần ngày; hiển thị đầy đủ cảnh báo khi chạm 80% trần tăng ca; ngày hiển thị chuẩn theo lịch Việt Nam.

### 7.10. `[Trung bình]` Trang Ca làm việc hiển thị sai quy tắc tính công, gắn "Ca mặc định" lên ca đã tắt & thêm/xóa ca không đồng bộ giờ chuẩn
- **Thao tác gây lỗi:** (1) Công ty áp dụng chế độ tính công theo tỷ lệ giờ thực tế, hoặc tắt ca mặc định hiện tại → mở xem trang *Ca làm việc*. (2) Thêm ca mặc định mới hoặc xóa ca làm việc. (3) Mở trang *Lịch ngày lễ* trên máy tính khác múi giờ.
- **Trước khi sửa:** (1) Thẻ quy tắc trên trang *Ca làm việc* luôn in nhầm thành quy tắc tính theo bậc (đủ ngưỡng giờ mới làm tròn công) và vẫn gắn nhãn *"Ca mặc định"* lên ca đã ngưng áp dụng. (2) Thêm hoặc xóa ca không tự cập nhật giờ tan ca và số giờ chuẩn sang hệ thống tính công/tăng ca. (3) Thứ trong tuần của ngày lễ hiển thị lệch 1 ngày khi máy tính ở múi giờ âm.
- **Sau khi sửa:** (1) Thẻ quy tắc hiển thị đúng theo chế độ tính công công ty đang áp dụng và không gắn nhãn *"Ca mặc định"* lên ca đã tắt. (2) Mọi thao tác thêm, sửa hoặc xóa ca đều tự đồng bộ ngay giờ chuẩn sang toàn bộ hệ thống chấm công. (3) Thứ trong tuần của ngày lễ luôn khớp chính xác lịch Việt Nam.


---

## 8. Tính lương & Đánh giá hiệu suất (KPI) (8 lỗi)

### 8.1. `[Nghiêm trọng]` Không lưu được phiếu lương khi nhân viên có số ngày công lẻ 2 chữ số thập phân
- **Thao tác gây lỗi:** Mở chỉnh sửa phiếu lương (tại trang *Bảng lương* hoặc *Chi tiết phiếu lương*) của nhân viên có ngày công thực tế lẻ (VD `24.88` công) → bấm Lưu.
- **Trước khi sửa:** Ô *Ngày công thực tế* chỉ chấp nhận bội số của `0.5` (`24.0`, `24.5`, `25.0`), nên chặn không cho lưu bất kỳ phiếu lương nào có số ngày công lẻ theo tỷ lệ giờ thực tế.
- **Sau khi sửa:** Cho phép nhập và lưu trơn tru ngày công thực tế lẻ đến 2 chữ số thập phân (VD `24.88` công).

### 8.2. `[Nghiêm trọng]` Sửa cột phụ trên phiếu lương làm mất luôn mức trừ bảo hiểm đã chỉnh tay trước đó
- **Thao tác gây lỗi:** HR đã điều chỉnh tay khoản *Trừ bảo hiểm* trên phiếu lương → sau đó mở lại phiếu lương đó chỉ để chỉnh một cột khác (VD *Tạm ứng* hoặc *Phụ cấp*) rồi bấm Lưu (hoặc chạy tính lại bảng lương).
- **Trước khi sửa:** Hệ thống tự động tính đè lại tiền bảo hiểm theo công thức mặc định, làm mất mức bảo hiểm đã chỉnh tay và gây sai lệch khi chạy tính lại bảng lương.
- **Sau khi sửa:** Giữ nguyên vẹn mức trừ bảo hiểm đã chỉnh tay khi HR chỉnh sửa các cột khác; chỉ tự tính lại bảo hiểm khi HR thực sự thay đổi mức lương đóng bảo hiểm.

### 8.3. `[Nghiêm trọng]` Sang quý mới toàn bộ chức năng Giao mục tiêu, Tự đánh giá và Chấm điểm KPI bị khóa cứng
- **Thao tác gây lỗi:** Bước sang quý mới (VD Quý 1/2027) → HR vào giao KPI, nhân viên vào tự đánh giá hoặc quản lý vào chấm điểm KPI.
- **Trước khi sửa:** Chu kỳ đánh giá của quý cũ không tự động đóng khi hết hạn, làm hệ thống vẫn nhận nhầm quý cũ là kỳ đang mở rồi lại chặn thao tác vì kỳ đó đã quá hạn — khiến toàn bộ phân hệ KPI bị khóa cứng.
- **Sau khi sửa:** Tự động đóng các chu kỳ cũ đã quá hạn và mở đúng chu kỳ của quý hiện tại để toàn bộ luồng giao, tự đánh giá và chấm điểm vận hành liên tục; đồng thời chặn giao nhầm KPI vào chu kỳ đã đóng.

### 8.4. `[Cao]` Khai báo số ngày công chuẩn riêng cho Kỳ lương mới nhưng lúc chạy tính lương lại bị đổi về 26 ngày mặc định
- **Thao tác gây lỗi:** Tạo một *Kỳ lương* mới với số ngày công chuẩn riêng (VD tháng Tết chọn `24` công chuẩn) → bấm *Tính lương tự động* hoặc mở xem thông tin kỳ lương.
- **Trước khi sửa:** Số ngày công chuẩn tùy chỉnh của kỳ lương bị bỏ qua và tự ghi đè về `26` ngày mặc định của hệ thống, làm sai đơn giá ngày công của toàn công ty trong tháng đó.
- **Sau khi sửa:** Tôn trọng tuyệt đối số ngày công chuẩn riêng đã thiết lập cho từng kỳ lương cả lúc hiển thị thông tin lẫn lúc chạy tính lương tự động (chỉ dùng `26` ngày làm gợi ý ban đầu khi tạo kỳ mới).

### 8.5. `[Cao]` Giao KPI hiện cứng ngày của Quý 4/2026, lưu thiếu đường dẫn minh chứng & không nhập được chỉ tiêu/trọng số thập phân
- **Thao tác gây lỗi:** Mở tạo giao KPI mới; hoặc nhập đường dẫn minh chứng khi giao KPI lẻ; hoặc nhập chỉ tiêu, kết quả đạt, trọng số dạng số lẻ thập phân (VD `99.5%`, `12.5%`) ở trang *Giao KPI* và *Mẫu KPI*.
- **Trước khi sửa:** Ngày bắt đầu/kết thúc luôn hiện sẵn cố định của Quý 4/2026 (`01/10/2026 – 31/12/2026`); đường dẫn minh chứng khi giao KPI lẻ bị mất sau khi lưu; các ô nhập số chỉ nhận số nguyên nên chặn lưu mọi chỉ tiêu hoặc trọng số lẻ.
- **Sau khi sửa:** Tự động điền đúng ngày đầu quý và cuối quý hiện tại; lưu đầy đủ đường dẫn minh chứng khi giao KPI lẻ; cho phép nhập và lưu mọi chỉ tiêu, kết quả đạt và trọng số dạng số thập phân trên cả *Giao KPI* và *Mẫu KPI*.

### 8.6. `[Cao]` Điểm trung bình toàn công ty tính cả phiếu chưa chấm là 0 điểm & xóa trắng ô điểm bị chốt thành 0 điểm (Hạng D)
- **Thao tác gây lỗi:** Mở trang *Đánh giá hiệu suất* khi còn nhiều phiếu ở trạng thái *"Chờ chấm điểm"*; hoặc mở chấm điểm một nhân viên, xóa trắng ô nhập điểm rồi bấm Lưu.
- **Trước khi sửa:** Các phiếu chưa chấm bị hiển thị `0 / 100` và tính luôn bằng `0` điểm vào điểm trung bình toàn công ty khiến chỉ số tụt mạnh; xóa trắng ô điểm vẫn cho lưu thành `0 điểm (Hạng D)`.
- **Sau khi sửa:** Điểm trung bình chỉ tính trên các phiếu đã hoàn tất chấm điểm; phiếu chưa chấm hiển thị ký hiệu `--` thay vì `0`; hệ thống chặn không cho lưu nếu ô điểm đang để trống.

### 8.7. `[Trung bình]` Bảng lương mở cứng tháng 09/2026, kẹt nút Quay lại, làm tròn công, sai diễn giải bảo hiểm/thưởng, bỏ qua đối soát khóa sổ & lệch tổng lương tách chặng
- **Thao tác gây lỗi:** (1) Mở trang *Bảng lương* mặc định hoặc bấm nút Quay lại của trình duyệt. (2) Xem cột ngày công thực tế hoặc xem trước tiền bảo hiểm sau khi công ty đổi tỷ lệ đóng BH. (3) Xem giải thích chi tiết phiếu lương khi nhân sự chính thức miễn đóng BH hoặc khi HR sửa thưởng KPI về `0 đ`. (4) Khóa sổ trực tiếp từ màn hình *Kỳ lương*. (5) Xem phiếu lương tách 2 chặng (nhân viên đổi lương/hợp đồng giữa tháng) có chặng cuối bị âm.
- **Trước khi sửa:** (1) Luôn mở cứng tháng `09/2026` và bấm Quay lại bị kẹt. (2) Ngày công chỉ hiển thị 1 chữ số thập phân; phần xem trước dùng tỷ lệ bảo hiểm cũ. (3) Diễn giải phiếu lương báo nhầm là *"Thử việc/Thực tập"* cho nhân viên chính thức miễn BH và vẫn hiện ghi chú thưởng KPI dù đã chỉnh về `0 đ`. (4) Khóa sổ từ trang *Kỳ lương* bỏ qua bước rà soát đối chiếu cảnh báo trước khi chốt. (5) Tổng thực nhận các chặng cộng lại lớn hơn thực nhận cả tháng khi chặng cuối âm.
- **Sau khi sửa:** (1) Tự mở đúng tháng/năm hiện tại và nút Quay lại hoạt động mượt mà. (2) Hiển thị đầy đủ tối đa 2 chữ số thập phân cho ngày công và áp dụng tỷ lệ bảo hiểm động theo cấu hình mới nhất. (3) Diễn giải phiếu lương phản ánh chính xác từng trường hợp thực tế. (4) Bắt buộc chạy bước rà soát đối chiếu cảnh báo trước khi khóa sổ ngay trên trang *Kỳ lương*. (5) Cân đối lại các chặng để tổng thực nhận các chặng luôn khớp tuyệt đối với lương thực nhận cả tháng.

### 8.8. `[Trung bình]` Điểm KPI xem trước vượt 100, ngưỡng xếp loại cứng 90/75/60, hỏng đường dẫn tệp minh chứng & không quản lý được Mẫu KPI ngưng áp dụng
- **Thao tác gây lỗi:** (1) Xem trước điểm và xếp loại trên trang *Đánh giá hiệu suất*, hoặc cần lọc theo từng chu kỳ đánh giá. (2) Bấm mở tệp minh chứng tải lên hệ thống ở trang *Giao KPI*, hoặc xem thông báo sau khi giao mẫu KPI hàng loạt. (3) Cần lọc hoặc chuyển trạng thái *"Ngưng áp dụng"* cho một *Mẫu KPI*.
- **Trước khi sửa:** (1) Điểm xem trước hiển thị vượt quá `100`, ngưỡng xếp loại A/B/C cứng `90/75/60` (không theo cấu hình công ty) và thiếu lọc/hiển thị tên chu kỳ đánh giá. (2) Đường dẫn tệp minh chứng bị ghép hỏng không mở được; thông báo giao mẫu hàng loạt báo sai số người thực nhận; vẫn hiển thị cả mẫu đã ngưng áp dụng khi giao KPI. (3) Trang *Mẫu KPI* không có bộ lọc và không chỉnh được trạng thái áp dụng.
- **Sau khi sửa:** (1) Kẹp trần hiển thị tối đa `100` điểm, nạp động ngưỡng xếp loại A/B/C theo *Tham số hệ thống*, bổ sung bộ lọc và cột tên chu kỳ trên bảng lẫn file xuất. (2) Tệp minh chứng mở xem an toàn, thông báo đúng số nhân sự thực nhận và chỉ hiển thị mẫu đang áp dụng khi giao KPI. (3) Bổ sung bộ lọc, nhãn phân biệt và tùy chọn chuyển trạng thái *Đang áp dụng / Ngưng áp dụng* ngay trên trang *Mẫu KPI*.

---

## 9. Quản lý Tài sản & Thiết bị (5 lỗi)

### 9.1. `[Nghiêm trọng]` Cửa sổ Thu hồi tài sản nhân đôi số lượng toàn bộ thiết bị nhân viên đang giữ
- **Thao tác gây lỗi:** Vào mục *Cấp phát & Thu hồi tài sản* → bấm *Thu hồi tài sản* → chọn một nhân viên đang nắm giữ thiết bị.
- **Trước khi sửa:** Toàn bộ thiết bị nhân viên đang giữ bị hiển thị lặp lại thành 2 dòng giống hệt nhau (gấp đôi số lượng thực tế), gây nhầm lẫn nghiêm trọng khi đối chiếu thu hồi.
- **Sau khi sửa:** Khử trùng lặp chính xác theo mã thiết bị và số sê-ri, mỗi thiết bị nhân viên đang cầm chỉ hiển thị đúng 1 dòng duy nhất.

### 9.2. `[Cao]` Bàn giao thiết bị sau khi đổi gói mẫu hoặc chọn "2 Màn hình" bị bỏ sót máy dù màn hình vẫn hiện tên máy
- **Thao tác gây lỗi:** Mở cửa sổ *Bàn giao thiết bị* → chọn một gói cấu hình mẫu (VD gói chỉ cấp Laptop) → sau đó tích bật thêm món khác (PC, Màn hình, Tay đỡ, Phím chuột) hoặc chuyển sang chế độ *"2 Màn hình"* → bấm *Xác nhận bàn giao*.
- **Trước khi sửa:** Ô chọn trên màn hình vẫn hiển thị tên thiết bị nên HR tưởng đã chọn sẵn, nhưng khi lưu lại bỏ sót hoàn toàn thiết bị vừa bật thêm (không ghi nhận bàn giao).
- **Sau khi sửa:** Ngay khi tích bật lại món thiết bị hoặc chuyển sang *"2 Màn hình"*, hệ thống tự động chọn sẵn thiết bị khả dụng đầu tiên trong kho để bấm Lưu là bàn giao đủ toàn bộ.

### 9.3. `[Cao]` Bấm "Nhập thêm" rồi Hủy làm khóa ô sửa thiết bị; nhập hàng làm cửa sổ Ma trận nhảy nhầm sang máy khác; gợi ý trùng mã máy đã thanh lý
- **Thao tác gây lỗi:** (1) Bấm *"Nhập thêm vào dòng này"* rồi bấm Hủy → chuyển sang danh sách chi tiết bấm *Sửa* một thiết bị. (2) Đang mở cửa sổ *Ma trận thiết bị* của dòng máy A thì nhập thêm máy mới. (3) Thêm thiết bị mới để lấy mã gợi ý tự động khi kho từng có mã thiết bị đã xóa/thanh lý.
- **Trước khi sửa:** (1) Ô *Tên* và *Chủng loại* bị khóa cứng không cho sửa do còn vương trạng thái từ thao tác trước. (2) Cửa sổ Ma trận đang mở tự nhảy sang hiển thị dòng sản phẩm khác sau khi nhập thêm. (3) Mã thiết bị gợi ý bị trùng với mã thiết bị đã thanh lý trước đó khiến bấm Lưu báo lỗi trùng mã.
- **Sau khi sửa:** (1) Làm sạch trạng thái ngay khi bấm Hủy hoặc mở sửa chi tiết để các ô nhập mở bình thường. (2) Giữ cố định đúng dòng sản phẩm đang mở trên cửa sổ Ma trận sau khi nhập thêm hàng. (3) Mã gợi ý tự động kiểm tra toàn bộ lịch sử kho (bao gồm cả thiết bị đã thanh lý) nên không bao giờ gợi ý trùng mã.

### 9.4. `[Cao]` Không thu hồi được các thiết bị được bàn giao theo bộ (combo) cũ
- **Thao tác gây lỗi:** Mở cửa sổ *Thu hồi tài sản* đối với nhân viên được cấp phát thiết bị theo biên bản bộ (combo) cũ → tích chọn thiết bị → bấm *Xác nhận thu hồi*.
- **Trước khi sửa:** Thiết bị hiển thị đầy đủ trên danh sách nhưng mỗi khi bấm xác nhận thu hồi hệ thống đều từ chối, không thể thu hồi thiết bị về kho.
- **Sau khi sửa:** Hỗ trợ thu hồi trơn tru mọi thiết bị thuộc biên bản bộ (combo) cũ và tự động đóng biên bản bộ khi toàn bộ thiết bị đi kèm đã thu hồi đủ.

### 9.5. `[Trung bình]` File Excel mẫu nhập kho tài sản thiếu cột Chủng loại và Vị trí kho khiến thiết bị bị xếp nhầm loại
- **Thao tác gây lỗi:** Tải file Excel mẫu nhập kho tại trang *Kho tài sản* → điền danh sách thiết bị (đặc biệt là tên thiết bị không chứa từ khóa tiếng Việt quen thuộc) → nhập lên hệ thống.
- **Trước khi sửa:** File mẫu thiếu 2 cột *Chủng loại* và *Vị trí kho*, khiến mọi thiết bị không khớp từ khóa cố định đều bị xếp nhầm vào nhóm *"Thiết bị văn phòng"*.
- **Sau khi sửa:** Bổ sung đầy đủ cột *Chủng loại* và *Vị trí kho* kèm dữ liệu minh họa ngay trong file Excel mẫu để phân loại chính xác ngay khi nhập kho.

---

## 10. Trang tổng quan, Báo cáo & Cấu hình hệ thống (4 lỗi)

### 10.1. `[Cao]` Nút "Khôi phục mặc định pháp luật" bị chặn nhầm nếu người dùng mới gõ thử vào ô nhập mà chưa bấm Lưu
- **Thao tác gây lỗi:** Một tham số đang lưu trong hệ thống khác với mặc định pháp luật → Quản trị viên vào *Tham số hệ thống*, gõ thử giá trị mặc định vào ô nhập (chưa bấm Lưu) rồi bấm nút *"Khôi phục mặc định pháp luật"*.
- **Trước khi sửa:** Nút khôi phục so sánh với chữ đang gõ tạm trên màn hình thay vì giá trị đang thực sự lưu trong hệ thống, nên báo nhầm là *"Tất cả đã ở mức mặc định"* và không khôi phục.
- **Sau khi sửa:** So sánh trực tiếp với giá trị thực tế đang lưu trong hệ thống, đảm bảo nút *"Khôi phục mặc định pháp luật"* luôn hoạt động chính xác.

### 10.2. `[Trung bình]` Trang tổng quan bỏ sót hợp đồng hiệu lực hôm nay khỏi Quỹ lương, đếm đúp hợp đồng hết hạn cũ, sai đơn nghỉ nửa ngày & lệch ngày sáng sớm
- **Thao tác gây lỗi:** Mở *Trang tổng quan quản trị* khi có hợp đồng mới bắt đầu có hiệu lực trong ngày hôm nay, hoặc có nhân sự từng có nhiều hợp đồng cũ đã hết hạn, hoặc có nhân viên nghỉ phép nửa ngày hôm nay, hoặc xem vào khung giờ `00:00–06:59` sáng.
- **Trước khi sửa:** Hợp đồng bắt đầu ngay hôm nay bị loại khỏi tổng *Quỹ lương hợp đồng*; một nhân sự có nhiều hợp đồng cũ đã hết hạn bị đếm lặp nhiều lần vào số hợp đồng quá hạn; đơn nghỉ phép nửa ngày vẫn tính là `1 ngày`; ngày hiển thị bị lùi 1 ngày vào sáng sớm.
- **Sau khi sửa:** Tính đủ hợp đồng bắt đầu hiệu lực ngay trong ngày vào Quỹ lương; mỗi nhân sự chỉ tính đúng 1 lần trong cảnh báo quá hạn; hiển thị chính xác `0.5 ngày` cho đơn nghỉ nửa ngày; mọi ngày tháng khớp chuẩn giờ Việt Nam.

### 10.3. `[Trung bình]` Báo cáo chỉ hiện tối đa 10 hợp đồng sắp hết hạn (cứng 30 ngày), mâu thuẫn tỷ lệ đúng giờ, thiếu "Nghỉ lễ" & biểu đồ tài sản sót bộ thiết bị cũ
- **Thao tác gây lỗi:** Mở trang *Báo cáo tổng hợp* (mục *Nhân sự & Hợp đồng*, *Chuyên cần* và *Tài sản*) và bấm xuất file Excel.
- **Trước khi sửa:** Danh sách hợp đồng sắp hết hạn bị cắt cứng chỉ hiện `10` người và cố định ngưỡng `30 ngày` (không theo cấu hình cảnh báo công ty, làm thiếu dữ liệu khi xuất Excel); mục *Chuyên cần* có 2 tỷ lệ đúng giờ dễ gây hiểu nhầm và thiếu hẳn dòng *Nghỉ lễ*; biểu đồ phân bổ tài sản theo phòng ban bỏ sót các thiết bị cấp theo bộ (combo) cũ.
- **Sau khi sửa:** Hiển thị và xuất Excel đầy đủ toàn bộ hợp đồng sắp hết hạn theo đúng số ngày cảnh báo cấu hình trong *Tham số hệ thống*; bổ sung dòng *Nghỉ lễ* vào bảng chuyên cần và file Excel đồng thời chú thích rõ từng tỷ lệ đúng giờ; biểu đồ phân bổ tài sản thống kê đầy đủ cả thiết bị cấp theo bộ cũ.

### 10.4. `[Trung bình]` Ghi nhật ký kiểm toán thủ công dễ bị bấm đúp tạo 2 bản ghi trùng, cho lưu đối tượng trống & thiếu nút lọc "Bảo mật & Đăng nhập"
- **Thao tác gây lỗi:** Vào trang *Nhật ký hệ thống* → bấm tạo nhật ký thủ công rồi bấm đúp nút Lưu, hoặc chỉ gõ khoảng trắng vào ô *Đối tượng*; hoặc cần lọc nhanh các sự kiện đăng nhập/đổi mật khẩu.
- **Trước khi sửa:** Bấm đúp tạo ra 2 bản ghi nhật ký trùng nhau không thể xóa; nhập toàn khoảng trắng vẫn lưu thành trống; thiếu thẻ lọc nhanh nhóm *"Bảo mật & Đăng nhập"*.
- **Sau khi sửa:** Khóa nút Lưu trong lúc xử lý chống bấm đúp; tự loại bỏ khoảng trắng thừa và chặn lưu đối tượng trống; bổ sung thẻ lọc nhanh **"Bảo mật & Đăng nhập"** ngay trên thanh lọc.

---

## Phụ lục: Các quy tắc nghiệp vụ chủ đích của Công ty TNHH LLA được giữ nguyên

Trong quá trình rà soát và khắc phục lỗi, 5 quy tắc nghiệp vụ đặc thù sau đây được xác nhận là **thiết kế chủ đích** của Công ty TNHH LLA và được giữ nguyên tuyệt đối:

1. **Lịch làm việc Thứ 7 cách tuần nhân đôi công (×2):** Làm việc vào ngày Thứ 7 cách tuần được tính bằng `2` ngày công, giữ mẫu số công chuẩn mặc định của tháng là `26` công.
2. **Thuế Thu nhập cá nhân trên kỳ lương tháng:** Đặt cố định bằng `0 đ` theo cấu trúc bảng lương nội bộ của Công ty TNHH LLA.
3. **Cột phạt đi muộn (50.000 đ/lần):** Chỉ ghi nhận để theo dõi kỷ luật và đánh giá hiệu suất, **không khấu trừ vào lương Thực nhận** theo đúng Điều 127 Bộ luật Lao động 2019.
4. **Mô hình phân quyền rút gọn 3 vai trò:** Quản trị viên/Nhân sự, Nhân viên và Ứng viên.
5. **Thời gian chờ đóng BHXH sau khi ký hợp đồng chính thức (mặc định 3 tháng):** Là chính sách nội bộ có thể điều chỉnh linh hoạt trong mục *Tham số hệ thống*.
