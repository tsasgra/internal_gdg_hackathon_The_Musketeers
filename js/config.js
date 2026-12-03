// Cấu hình chung cho frontend FinGuard.
// USE_MOCK = true: toàn bộ dữ liệu (tài khoản, giao dịch) lưu trong localStorage của trình duyệt.
// USE_MOCK = false: gọi Backend thật qua API_BASE_URL (xem js/api.js và js/store.js).
window.FG = window.FG || {};
FG.config = {
  API_BASE_URL: 'http://localhost:3000/api',
  USE_MOCK: true,
};
