# Triển khai

## Chạy trên máy này
Cần Docker Desktop và tệp `.env` (mẫu: `.env.example`).

    docker compose up -d --build

Mở http://localhost:8088 (quản trị) hoặc http://localhost:8088/khach (khách). Database, backend và web chạy trong container;
AI chạy ngoài Docker để dùng GPU, gửi vào `http://127.0.0.1:8080`. Không cổng nào mở ra mạng.

Khi sửa mã (không dùng container cho backend): `docker compose up -d db`, rồi chạy backend và web như ở README.

## Trước khi đưa lên Internet
- Đổi mật khẩu admin thành mật khẩu mạnh (Cài đặt, mục "Tài khoản & phân quyền"). `ADMIN_PASSWORD` trong `.env`
  chỉ dùng lúc tạo admin lần đầu.
- `JWT_SECRET` và `INGEST_KEY` phải là chuỗi ngẫu nhiên dài.
- Ảnh các bãi mẫu cắt từ video WebcamRomania: kiểm tra quyền dùng hoặc thay ảnh tự chụp.

Cổng ra Internet không có `/ai` (dịch vụ AI không có đăng nhập), giới hạn số lần đăng nhập, và chỉ đi qua HTTPS.

## Cách A: máy nhà, địa chỉ tạm (miễn phí, không cần tài khoản)

    docker compose --profile tunnel up -d
    docker compose logs tunnel

Tìm dòng có địa chỉ `https://....trycloudflare.com`. Địa chỉ đổi mỗi lần khởi động lại; máy phải bật.
Tắt: `docker compose --profile tunnel stop tunnel`.

## Cách B: máy chủ thuê có tên miền
1. Thuê máy chủ Linux, cài Docker, mở cổng 80 và 443, trỏ tên miền về IP máy chủ.
2. Chép mã nguồn, tạo `.env` với mật khẩu mới và thêm dòng `DOMAIN=ten-mien-cua-ban`.
3. `docker compose --profile domain up -d --build` (Caddy tự xin chứng chỉ HTTPS).
4. Dữ liệu (bãi, ô đỗ, tài khoản): máy chủ mới là database trống. Chép từ máy nhà trước khi chạy bước 3:

        # máy nhà
        docker compose exec db pg_dump -U parkvision -f /tmp/pv.sql parkvision
        docker compose cp db:/tmp/pv.sql pv.sql
        # máy chủ
        docker compose up -d db
        docker compose cp pv.sql db:/tmp/pv.sql
        docker compose exec db psql -U parkvision -d parkvision -f /tmp/pv.sql

5. Trên laptop có GPU, cho AI gửi lên máy chủ, với `INGEST_KEY` giống máy chủ:

        python service.py --server https://ten-mien-cua-ban --push suceava=1
        python live_lots.py --server https://ten-mien-cua-ban

Cách B chưa được chạy thử (cần máy chủ và tên miền).
