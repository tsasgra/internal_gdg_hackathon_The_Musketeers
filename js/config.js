// Cấu hình chung cho frontend FinGuard.
// - Mở qua server giả lập (node mock-server/server.mjs, rồi vào http://localhost:3000): mọi dữ liệu đi qua API HTTP
//   ở http://localhost:3000/api, đúng hợp đồng API ghi ở đầu js/store.js.
// - Mở file trực tiếp, GitHub Pages hay Vercel (không có server): USE_MOCK = true, dữ liệu giả lập ngay trong
//   localStorage của trình duyệt.
// - Khi có Backend thật: trỏ API_BASE_URL tới Backend đó và đặt USE_MOCK = false.
window.FG = window.FG || {};
(function () {
  const viaMockServer = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '3000';
  FG.config = {
    API_BASE_URL: viaMockServer ? location.origin + '/api' : 'http://localhost:3000/api',
    USE_MOCK: !viaMockServer,
  };
})();
