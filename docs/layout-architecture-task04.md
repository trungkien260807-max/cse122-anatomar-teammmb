# Phân tích Kiến trúc Layout Shell 3 Lớp — AnatomAR (TASK-04)

> Tài liệu áp dụng nguyên tắc phân tích **3 lớp song song** (`Layout Box → CSS Layout Technique → Content + Semantic HTML & a11y`) làm chuẩn chung cho cả nhóm khi code 16 màn hình nền tảng và 9 màn hình dùng chung.

---

## 1. Cấu trúc tổng thể toàn trang (Layout Map)
```text
page (body — Flexbox dọc min-height: 100vh để đẩy footer xuống đáy)
├── skip-link              [Position: absolute → hiện khi focus bằng Tab]
├── site-header            [Position: sticky; top: 0]
│   └── header-inner       [Container căn giữa 1240px · Flexbox ngang]
│       ├── brand          [Flexbox inline: icon + tên]
│       ├── nav-toggle     [Button hiện ở Mobile <= 640px]
│       └── nav-container  [Điều hướng 4 vai trò]
├── app-shell              [Container căn giữa · CSS Grid 2 cột: 260px + 1fr]
│   ├── role-sidebar       [Menu chức năng theo vai trò hiện tại + Dùng chung]
│   └── main-content       [Normal Flow: page-header → các section/card-grid]
└── site-footer            [Normal Flow / Flexbox wrap]
    └── footer-columns     [Container căn giữa]
```

---

## 2. Phân tích từng Component theo 3 lớp song song

### Component 1: Thanh đầu trang & Điều hướng 4 vai trò (`site-header`)
- **A. Layout Box:**
  ```text
  site-header
  └── header-inner
      ├── brand
      ├── nav-toggle (chỉ hiện <= 640px)
      └── nav-container
          └── nav-links
              └── li > button / a
  ```
- **B. CSS Layout:**
  - `site-header`: `position: sticky; top: 0; z-index: var(--z-header);` (luôn bám mép trên khi cuộn).
  - `header-inner` là **Flex Container** (`display: flex; align-items: center; justify-content: space-between; gap: 1rem;`) với **Flex Items** là `brand`, `nav-toggle`, `nav-container`.
  - `nav-links` là **Nested Flex Container** (`display: flex; flex-wrap: wrap; gap: 0.5rem;`).
- **C. Content + HTML Semantic & a11y:**
  - Logo/tên trang → `<a class="brand" href="...">` (chuyển về trang chủ).
  - Nút đóng/mở menu mobile → `<button type="button" class="nav-toggle" aria-expanded="false" aria-controls="primary-nav">` *(phân biệt rõ `button` cho hành động, `a` cho điều hướng)*.
  - Danh sách vai trò → `<nav aria-label="..."><ul><li>...</li></ul></nav>`.

### Component 2: Khung thân trang 2 cột (`app-shell`)
- **A. Layout Box:**
  ```text
  app-shell
  ├── role-sidebar (menu vai trò + dùng chung)
  └── main-content
      ├── page-header
      └── section / card-grid
  ```
- **B. CSS Layout:**
  - Dùng **CSS Grid** thay vì Flexbox vì đây là bố cục 2 chiều rõ rệt theo tỷ lệ cột cố định + co giãn:
    ```css
    .app-shell {
      display: grid;
      grid-template-columns: 260px minmax(0, 1fr);
      gap: 1.5rem;
      align-items: start;
    }
    ```
  - Dùng `minmax(0, 1fr)` để nội dung bảng/SVG bên phải không bao giờ làm vỡ tràn ngang.
  - Bên trong `main-content`: **Không cần Flexbox/Grid** vì các `section` vốn xếp dọc theo **Normal Flow**.
- **C. Content + HTML Semantic & a11y:**
  - Menu phụ theo vai trò → `<aside class="role-sidebar"><nav aria-label="..."><ul class="sidebar-menu">...</ul></nav></aside>`.
  - Nội dung chính → `<main id="main-content" tabindex="-1">` (đích đến của `skip-link`).

### Component 3: Lưới thẻ nội dung (`grid-2` / `grid-3` / `grid-4`)
- **A. Layout Box:** `section.card > div.grid.grid-3 > article.card`
- **B. CSS Layout:** Dùng **CSS Grid** (`grid-template-columns: repeat(3, minmax(0, 1fr))`) phù hợp hơn Flexbox cho lưới thẻ đều hàng × cột.
- **C. Content + HTML Semantic:** Nhóm vùng → `<section aria-labelledby="...">`, mỗi thẻ độc lập → `<article class="card">`, tiêu đề → `<h2>`/`<h3>`.

### Component 4: Chân trang (`site-footer`)
- **A. Layout Box:** `site-footer > container.footer-columns`
- **B. CSS Layout:** `footer-columns` là **Flex Container** (`display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.75rem;`).
- **C. Content + HTML Semantic:** `<footer class="site-footer">` đặt cuối `<body>` với `margin-top: auto`.

---

## 3. Bản đồ Flexbox, Grid & Responsive (tới 360px)

| Breakpoint | `header-inner` | `app-shell` | `grid-3` / `grid-4` | Vùng chạm a11y |
|---|---|---|---|---|
| **Desktop (`>= 993px`)** | 1 hàng ngang (Flex) | 2 cột: `260px \| 1fr` (Grid) | 3 hoặc 4 cột đều | `>= 38px` |
| **Tablet (`641px–992px`)** | 1 hàng ngang wrap | 1 cột (Sidebar lên trên) | 2 cột | `>= 40px` |
| **Mobile (`360px–640px`)** | Hiện nút `nav-toggle`, menu xếp dọc | 1 cột gọn, không tràn ngang | 1 cột | `>= 44px × 44px` |

---

## 4. So sánh Cây DOM (Chỉ dùng `div` vs HTML Semantic)

### Phiên bản chỉ dùng `div` (học hộp bố cục)
```text
div.page
├── div.site-header > div.header-inner > (div.brand + div.nav-container)
├── div.app-shell > (div.role-sidebar + div.main-content)
└── div.site-footer > div.footer-columns
```

### Phiên bản HTML Semantic chuẩn (đang áp dụng trong AnatomAR)
```text
body
├── a.skip-link
├── header.site-header > div.header-inner > (a.brand + button.nav-toggle + div.nav-container > nav > ul.nav-links)
├── div.app-shell > (aside.role-sidebar > nav > ul.sidebar-menu) + (main#main-content > section > article.card)
└── footer.site-footer > div.footer-columns
```

---

## 5. Bảng tổng hợp Component × Layout × CSS × HTML
| Component | Layout Box | Kỹ thuật CSS | Flex Container? | Flex Items | Nội dung | HTML Semantic |
|---|---|---|---|---|---|---|
| Skip link | `skip-link` | Position absolute | Không | — | Nhảy tới nội dung chính | `a[href="#main-content"]` |
| Header | `header-inner` | Sticky + Flexbox | Có | `brand`, `nav-toggle`, `nav-container` | Logo & điều hướng | `header`, `a`, `button`, `nav` |
| Menu vai trò | `nav-links` | Flexbox wrap | Có | `li` | 4 vai trò hệ thống | `ul`, `li`, `button` / `a` |
| Khung ứng dụng | `app-shell` | CSS Grid | Không | — | Sidebar + nội dung | `aside`, `main` |
| Menu sidebar | `sidebar-menu` | Flexbox column | Có | `li` | Liên kết chức năng vai trò | `nav`, `ul`, `li`, `a[aria-current]` |
| Lưới thẻ | `grid-3` | CSS Grid | Không | — | Hệ cơ quan / cơ quan | `section`, `article`, `h2`, `h3`, `p` |
| Trạng thái UI | `state-box` | Normal Flow | Không | — | Tải / Rỗng / Lỗi | `div[role="status" / "alert"]` |
| Chân trang | `footer-columns` | Flexbox wrap | Có | các cột thông tin | Bản quyền & ghi chú | `footer`, `span` |

---

## 6. Checklist tư duy & Các lỗi cần tránh cho nhóm
- **Quy trình:** `Nhìn giao diện → Khoanh hộp → Đặt tên theo vai trò → Xác định cha/con → Chọn Flex (1 chiều) / Grid (2 chiều) / Normal Flow (xếp dọc) → Chọn HTML Semantic + a11y`.
- **Tránh:** Đặt tên class theo màu/vị trí (`box1`, `blue-box`, `left-area`), lạm dụng `div` cho nút/link, bỏ quên `aria-current="page"` / `focus-visible` / `minmax(0, 1fr)` gây tràn ngang ở `360px`.
