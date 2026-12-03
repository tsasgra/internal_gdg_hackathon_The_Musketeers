# FinGuard — Design System (Dark mode, v2)

## Product context
FinGuard is a personal income/expense tracker for Vietnamese students and young workers (UI language: Vietnamese, currency VND written like `1.250.000 đ`). Phase 1 has NO AI features: users log income (khoản thu) and expenses (khoản chi), see balances per account (Tiền mặt / Ngân hàng / Ví điện tử), monthly totals, a 30-day cash-flow chart, spending by category, and a ledger. Later phases add receipt-photo recognition, so the "add transaction" action must feel central.

Key pages:
- Tổng quan (Dashboard) — total balance + per-account balances, this month Đã thu / Đã chi / Còn lại with month switcher and "spent X% of income" meter, 30-day chart (toggle Số dư / Chi mỗi ngày), Chi vào đâu (spend by category bars), Giao dịch gần đây.
- Ghi thu chi (Record) — expense/income toggle, very large amount input, quick amounts, category tiles, account choice, date, note, save; "Đã ghi hôm nay" list.
- Sổ giao dịch (Ledger) — month nav, Tất cả/Thu/Chi filter, category select, search, summary strip, list grouped by day, edit/delete, export CSV.
- Đăng nhập / Tạo tài khoản + demo account button.

JTBD: "Log a spend in under 5 seconds" and "Know at a glance how much I have left this month".

## Visual direction
Modern dark fintech. Calm, deep blue-graphite surfaces (not pure black), crisp light type, numbers as the hero. Color is semantic, not decorative: mint = money in, coral = money out, periwinkle = interactive/brand. Friendly and modern for young users, but trustworthy — no neon glow, no rainbow gradients, no glassmorphism blur soup.

## Color tokens
| Token | Hex | Use |
|---|---|---|
| bg | #0E1220 | page background |
| surface | #161B2C | cards / panels |
| surface-2 | #1D2338 | raised controls, inputs, hover, segmented track |
| line | #272E47 | 1px borders, dividers, chart gridlines |
| text | #EEF1F8 | primary text, big numbers |
| text-muted | #8F98B3 | labels, secondary text |
| text-faint | #5F6884 | axis labels, timestamps |
| brand | #8B93FF | primary buttons, active nav, focus ring, links (periwinkle) |
| brand-soft | rgba(139,147,255,0.14) | active nav background, selected chip |
| income | #4FD1A1 | income amounts, income bars/dots (mint) |
| income-soft | rgba(79,209,161,0.12) | income tint backgrounds |
| expense | #FF7A6B | expense amounts, expense bars, negative balance (coral) |
| expense-soft | rgba(255,122,107,0.12) | expense tint backgrounds |
| warn | #F5C451 | spending meter > 80% |

Category accent colors (icon tile = color at 15% alpha bg + full color icon): Ăn uống #F5A452, Di chuyển #5AB0FF, Mua sắm #E57FD3, Hóa đơn #F5C451, Nhà ở #A08BFF, Giải trí #4FD1C5, Sức khỏe #FF7A8A, Học tập #9BD45A, Khác #8F98B3. Income: Lương #4FD1A1, Thưởng #F5C451, Việc làm thêm #4FD1C5, Được cho/tặng #E57FD3, Lãi tiết kiệm #5AB0FF.

Only one gradient is allowed: the hero balance card may use a subtle linear gradient from #20264A to #161B2C (top-left to bottom-right). No other gradients.

## Typography
- Family: **Be Vietnam Pro** (Google Fonts) only — designed for Vietnamese diacritics. Weights 400/500/600/700. Use `font-feature-settings: "tnum"` for all money.
- Scale: hero balance 44–52px/700/-0.03em; H1 28px/700/-0.02em; card title 16px/600; big stat 24px/700; body 15px/1.5; small 13px; micro 12px (axis, timestamps).
- Sentence case everywhere. No ALL-CAPS labels, no letter-spaced eyebrows.

## Shape, spacing, depth
- Radius: cards 20px, controls/inputs 12px, chips/pills 999px, icon tiles 12px.
- Spacing base 4px; card padding 20–24px; grid gap 16–20px.
- Depth by surface tone + 1px `line` border; no heavy drop shadows. Popovers/toasts may use `0 12px 32px rgba(0,0,0,.45)`.

## Components
- Sidebar (desktop ≥1024px): 240px, background bg (same as page) separated by 1px line; brand mark (shield icon in periwinkle rounded square) + "FinGuard"; nav items with outline icons — Tổng quan, Ghi thu chi, Sổ giao dịch; active = brand-soft bg + brand text; user block at bottom (avatar initials, name, email, logout icon).
- Mobile (<760px): bottom tab bar on surface with 3 items, the center item is a large periwinkle circular "+" button.
- Primary button: brand bg, #0E1220 text, 600 weight, 44px height. Secondary: surface-2 bg, text color, 1px line border. Danger: expense color text on expense-soft.
- Segmented control: surface-2 track, selected pill = surface with 1px line border and text color.
- Transaction row: 40px category icon tile, category name (600) + note (muted), right side signed amount (+ mint / − text color) and account or date in faint.
- Amounts: income shown with "+" in mint, expense with "−" in default text (coral only for negative totals/warnings) to avoid a wall of red.
- Charts: hand-drawn SVG; balance as smooth periwinkle line with soft area fill (brand at 20%→0%), daily expense as coral rounded bars; gridlines in line color; dark tooltip on surface-2.
- Icons: 1.8px stroke outline icons (Lucide style).

## Motion
Minimal: 150ms color/background transitions on hover; one count-up on the hero balance at page load; respect prefers-reduced-motion.

## Constraints
- Use ONLY the fonts, colors, spacing, and component styles defined here. Do not introduce other fonts, colors, gradients, glows or glass effects.
- All UI copy in Vietnamese, VND formatting with dots as thousand separators and " đ" suffix.
- No AI features, no debt/BNPL, no goals — Phase 1 is plain income/expense only.
