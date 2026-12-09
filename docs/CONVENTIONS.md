# Quy ước phát triển (CONVENTIONS.md)

## 1. Python (`backend/`, `engine/`, `scripts/`)
- **Type hints**: Bắt buộc khai báo type hints cho hàm, tham số và giá trị trả về.
- **Lint & Format**: Dùng `ruff check` và `ruff format` trước khi hoàn thành task.
- **Testing**: Dùng `pytest`. Mọi tính năng mới hoặc bugfix đều phải có unit/integration test tương ứng.
- **Bảo mật**: Không hardcode API key, mật khẩu, đường dẫn nhạy cảm; đọc cấu hình từ `.env`.

## 2. TypeScript / Next.js (`frontend/`)
- **Strict Mode**: Bật `"strict": true` trong `tsconfig.json`.
- **Cấm `any`**: Không dùng kiểu `any` (dùng `unknown` hoặc định nghĩa type/interface rõ ràng trong `src/types/`).
- **Lint & Format**: Tuân thủ cấu hình `eslint` và `prettier` của dự án.
- **Tách lớp**:
  - `src/lib/api/`: Mọi lời gọi HTTP tới backend.
  - `src/hooks/`: Custom React hooks quản lý state ván đấu.
  - `src/components/board/`: Bàn cờ 2D/3D.
  - `src/components/ui/`: Thành phần giao diện (nút điều khiển, hiển thị trạng thái, chọn engine).

## 3. Git & Quy trình làm việc
- **Commit message** theo chuẩn Conventional Commits:
  - `feat: ...` (tính năng mới)
  - `fix: ...` (sửa lỗi)
  - `docs: ...` (cập nhật tài liệu)
  - `test: ...` (bổ sung/sửa test)
  - `chore: ...` (cấu hình, dọn dẹp)
- **Quy trình từng task**:
  1. Đọc `AGENTS.md` và `docs/ROADMAP.md`, chọn đúng **một** task đầu tiên chưa tick `[ ]`.
  2. Trình bày kế hoạch ngắn gọn (file sẽ tạo/sửa, tiêu chí hoàn thành) và chờ duyệt trước khi viết code.
  3. Chạy test + lint sau khi xong, tick `[x]` vào `docs/ROADMAP.md`, cập nhật `docs/DECISIONS.md` (nếu có quyết định mới), và đề xuất commit message.

## 4. Test cho engine
- Test `get_move` luôn trả nước hợp lệ trên nhiều thế cờ, kể cả thế chỉ còn 1 nước và thế sắp chiếu hết.
- Sửa lỗi thì thêm test tái hiện lỗi trước.

## 5. Engine ML và đo Elo
- Cố định random seed khi train, lưu cấu hình train cạnh model.
- Đo Elo: đổi màu luân phiên, tối thiểu 100 ván mỗi cặp, ghi phiên bản Stockfish.
- Không commit model đã train và file PGN lớn (đã cấu hình trong `.gitignore`).
