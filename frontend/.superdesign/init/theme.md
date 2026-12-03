# Theme
## Token summary
- Font: 'Be Vietnam Pro' 400/500/600/700, tabular numbers. Body 15px/1.5. H1 30px/700/-0.02em. Panel title 17px/600.
- Colors: ink #1c2217, ink-2 #273020, ink-3 #3a4532, on-ink #e9eee0, on-ink-muted #a3ad97, paper(bg) #eceee5, surface #fff, surface-2 #f5f6f0, line #dde1d4, line-strong #c8cdbd, text #1c2217, muted #61695a, faint #8b9282, lime #c4e36a, lime-soft #eef5d4, lime-text #4b660a, rose #c23f57, rose-soft #f8e4e7
- Radius: lg 22px (panels), 14px, 10-12px (controls), 99px pills
- Shadows: almost none; borders 1px line
- Breakpoints: 1180, 1024 (icon sidebar), 760 (mobile tabbar)

### `css/style.css`
```css
/* FinGuard — sổ thu chi
   Bảng màu: mực ô liu (khung), giấy xám lục (nền), chanh (tiền vào), đỏ mận (tiền ra). */
:root {
  --ink: #1c2217;
  --ink-2: #273020;
  --ink-3: #3a4532;
  --on-ink: #e9eee0;
  --on-ink-muted: #a3ad97;

  --paper: #eceee5;
  --surface: #ffffff;
  --surface-2: #f5f6f0;
  --line: #dde1d4;
  --line-strong: #c8cdbd;

  --text: #1c2217;
  --muted: #61695a;
  --faint: #8b9282;

  --lime: #c4e36a;
  --lime-soft: #eef5d4;
  --lime-text: #4b660a;
  --rose: #c23f57;
  --rose-soft: #f8e4e7;

  --r-lg: 22px;
  --r: 14px;
  --r-sm: 10px;
  --focus: 0 0 0 3px #a7cf3a;

  --font: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}
html {
  -webkit-text-size-adjust: 100%;
```
