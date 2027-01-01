# Tài khoản và phân quyền (AUTH-01 đến AUTH-03, ADM-01)

Đăng nhập trả về token JWT. Vai trò đọc lại từ database ở mỗi yêu cầu, nên tài khoản bị xoá hoặc hạ quyền mất hiệu lực ngay.

| Vai trò trong đề bài | Vai trò trong hệ thống |
|---|---|
| Quản trị | `ADMIN` |
| Nhân viên | `STAFF`; `MANAGER` là chủ bãi, quản lý nhân viên của bãi mình |
| Khách | `DRIVER` (có tài khoản); xem chỗ trống thì không cần đăng nhập |

## API sai vai trò bị từ chối

Chưa đăng nhập nhận **401**, sai vai trò nhận **403**.

| API | ADMIN | MANAGER | STAFF | DRIVER |
|---|---|---|---|---|
| Xem bãi, camera, trạng thái, lịch sử, cảnh báo, xe; ghi xe vào | được | được | được | 403 |
| Quản lý tài khoản, doanh thu, báo cáo | được | được | 403 | 403 |
| Sửa bãi, thêm và xoá camera | được | được | 403 | 403 |
| Tạo và xoá bãi, duyệt bãi chia sẻ | được | 403 | 403 | 403 |
| Bãi yêu thích | 403 | 403 | 403 | được |

Chủ bãi và nhân viên còn bị giới hạn trong bãi được giao ([AccessTest](../backend/src/test/java/com/parkvision/AccessTest.java)).

Mã: [SecurityConfig](../backend/src/main/java/com/parkvision/auth/SecurityConfig.java), [LotAccess](../backend/src/main/java/com/parkvision/auth/LotAccess.java).

## Chạy kiểm thử

[RoleMatrixTest](../backend/src/test/java/com/parkvision/RoleMatrixTest.java) gọi 18 API bằng cả bốn vai trò và khi chưa đăng nhập.

```
docker compose up -d db
cd backend
./mvnw test -Dtest=RoleMatrixTest
```

Kết quả: 18/18 đạt; toàn bộ test backend 91/91.
