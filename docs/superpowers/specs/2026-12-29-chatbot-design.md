# Trợ lý tìm bãi trên trang khách

**Mục đích:** khách tìm được bãi phù hợp nhanh hơn, bằng số liệu thật của các bãi công khai.

**Đã chọn:** trả lời theo luật, chạy trong trình duyệt. Không cần API key, không tốn phí, không bịa số.
Đã cân nhắc: Claude API (hiểu câu tự nhiên, tốn phí, cần key) và mô hình chạy trên máy (nặng, tiếng Việt kém hơn).

**Làm:** nút robot góc dưới phải; lời chào; ba nút gợi ý; ô gõ câu hỏi. Trả lời: bãi gần tôi (xin vị trí),
bãi gần điểm đến (tên khu trong danh sách bãi), bãi rẻ, còn chỗ, giá, giờ mở cửa, đăng ký chủ bãi.
Mỗi bãi có đường dẫn xem chi tiết và chỉ đường.

**Không làm:** tìm địa chỉ bất kỳ, bãi trên OSM, lưu lịch sử chat, gửi câu hỏi ra dịch vụ ngoài.
