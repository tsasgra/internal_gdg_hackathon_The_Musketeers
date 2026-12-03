# Extractable components
## Sidebar
- Source: `js/common.js` (FG.mountShell) + css/style.css .sidebar
- Category: layout
- Description: Dark olive sidebar with FinGuard brand, nav (Tổng quan, Ghi thu chi, Sổ giao dịch), user footer + logout
- Extractable props: activeItem (string, default: dashboard)
- Hardcoded: shield logo icon, labels, icons

## MobileTabBar
- Source: `js/common.js` (FG.mountShell) + css/responsive.css .tabbar
- Category: layout
- Description: floating bottom tab bar with center add button
- Extractable props: activeItem (string, default: dashboard)

## TransactionRow
- Source: `js/common.js` FG.txRow
- Category: basic
- Description: icon tile, category + note, signed amount + account/date
