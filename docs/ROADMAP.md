# Roadmap
Quy tắc: chỉ làm task đầu tiên chưa tick. Xong thì tick [x].
Task đánh dấu (NGƯỜI DÙNG TỰ VIẾT): agent chỉ tạo skeleton + test + review.

## Giai đoạn 1 – Chơi 2 người cùng máy (kiểm tra luật)
- [x] 1.1 Backend: endpoint tạo ván, gửi nước đi, trả FEN + trạng thái (python-chess) + test
- [x] 1.2 Frontend: bàn cờ 2D, đi quân, gọi API
- [x] 1.3 Hiển thị chiếu / chiếu hết / hòa, xử lý nước đi bất hợp lệ

## Giai đoạn 2 – Đấu với máy
- [x] 2.1 Interface Engine + StockfishEngine + chọn độ khó (UCI_Elo)
- [ ] 2.2 (NGƯỜI DÙNG TỰ VIẾT) MinimaxEngine: evaluate, minimax, alpha-beta, move ordering
- [x] 2.3 Backend/Frontend cho chọn engine và độ khó

## Giai đoạn 3 – Lưu ván (đăng nhập là tùy chọn, hỏi người dùng trước)
- [x] 3.1 PostgreSQL + lưu/xem lại ván (PGN)

## Giai đoạn 4 – Giao diện 3D
- [x] 4.1 Bàn cờ 3D bằng react-three-fiber (giữ nguyên API)

## Giai đoạn 5 – Machine Learning
- [ ] 5.1 (NGƯỜI DÙNG TỰ VIẾT) Dataset: PGN Lichess -> tensor + nhãn (Stockfish chấm)
- [ ] 5.2 (NGƯỜI DÙNG TỰ VIẾT) Model PyTorch + vòng train + biểu đồ loss
- [ ] 5.3 (NGƯỜI DÙNG TỰ VIẾT) NeuralEngine cùng interface get_move
- [ ] 5.4 (NGƯỜI DÙNG TỰ VIẾT) Đấu Stockfish giới hạn Elo / minimax / neural, tính Elo, xuất bảng vào README

## Giai đoạn 6 (tùy chọn) – Huấn luyện viên AI
- [ ] 6.1 Stockfish phân tích nước đi, LLM giải thích bằng lời (LLM không chọn nước đi)