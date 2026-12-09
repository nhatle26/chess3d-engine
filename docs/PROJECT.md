# Tổng quan dự án (PROJECT.md)

## Mục tiêu
Dự án hướng tới mục tiêu kép:
1. **Sản phẩm web hoàn chỉnh**: Ứng dụng web chơi cờ vua mượt mà, hỗ trợ chơi 2 người trên cùng máy (giai đoạn đầu) và đấu với các AI engine (Stockfish, Minimax tự viết, Neural Network tự train), nâng cấp giao diện từ 2D lên 3D.
2. **Học và chứng minh năng lực AI**: Tự thiết kế hàm đánh giá, thuật toán tìm kiếm (Minimax + Alpha-Beta + Move Ordering), tự xây dựng pipeline dữ liệu từ PGN Lichess, train mạng neural bằng PyTorch và đo Elo thực nghiệm.

## Phạm vi (Scope)
- Chơi 2 người trên cùng một máy (pass-and-play) để kiểm tra luật cờ chuẩn xác qua backend.
- Đấu với máy qua các engine dùng chung một interface (`StockfishEngine`, `MinimaxEngine`, `NeuralEngine`).
- Chọn engine và mức độ khó (vd: `UCI_Elo` cho Stockfish).
- Lưu và xem lại lịch sử ván đấu dạng PGN với PostgreSQL (Giai đoạn 3).
- Giao diện bàn cờ 2D (`react-chessboard`) và nâng cấp sang 3D (`react-three-fiber` + `drei`) giữ nguyên backend API (Giai đoạn 4).
- Pipeline ML & đánh giá Elo giữa các engine (Giai đoạn 5).
- (Tùy chọn) Huấn luyện viên AI ở Giai đoạn 6: Stockfish phân tích nước đi, LLM chỉ giải thích bằng lời.

## KHÔNG làm (Out of Scope)
- **KHÔNG** làm chế độ 2 người chơi online qua mạng (multiplayer realtime).
- **KHÔNG** dùng WebSocket. Mọi giao tiếp dùng REST API (HTTP JSON).
- **KHÔNG** dùng LLM để chọn nước đi cờ vua.
- **KHÔNG** dùng Java / Spring Boot.
- **KHÔNG** dùng Stockfish làm "engine của dự án" thay cho phần tự viết (Stockfish chỉ làm đối thủ tham chiếu, thước đo Elo, và nguồn gắn nhãn dữ liệu).
