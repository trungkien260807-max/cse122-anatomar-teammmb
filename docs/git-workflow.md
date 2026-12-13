# Hướng dẫn làm việc nhóm 3 người với Git & GitHub — AnatomAR

## 1. Danh sách 3 nhánh làm việc đã tạo sẵn từ `dev`
Mỗi thành viên chỉ việc chuyển đúng sang nhánh của mình để code (đã có sẵn `db.json`, Bootstrap 5, Design Tokens và Layout Shell 4 vai trò):

| Thành viên | Vai trò | Nhánh làm việc riêng đã tạo sẵn |
|---|---|---|
| **Phạm Bùi Gia Huy (SV1)** | Khách + Sinh viên (`dashboard`, `system-view`, `flashcards`) + Auth | `feature/giahuy-sv1` |
| **Vũ Trung Kiên (SV2)** | Quản trị viên + Sinh viên (`organ-model`, `memory-quiz`) + Mock API | `feature/kien-sv2` |
| **Nguyễn Hoàng Huy (SV3)** | Giảng viên + Trang dùng chung + Tích hợp | `feature/hoanghuy-sv3` |

*(Khi làm từng task riêng lẻ sau này, có thể tách thêm nhánh `feature/task-XX-...` từ `dev`.)*

---

## 2. Thiết lập lần đầu (chạy 1 lần duy nhất)
```bash
git clone https://github.com/trungkien260807-max/cse122-anatomar-teammmb.git
cd cse122-anatomar-teammmb

git config user.name "Ten Cua Ban"
git config user.email "email-github-cua-ban@gmail.com"
```

## 3. Lệnh bắt đầu làm việc của từng thành viên
- **Gia Huy (SV1):**
  ```bash
  git fetch origin
  git checkout feature/giahuy-sv1
  git pull origin feature/giahuy-sv1
  ```
- **Vũ Trung Kiên (SV2):**
  ```bash
  git fetch origin
  git checkout feature/kien-sv2
  git pull origin feature/kien-sv2
  ```
- **Hoàng Huy (SV3):**
  ```bash
  git fetch origin
  git checkout feature/hoanghuy-sv3
  git pull origin feature/hoanghuy-sv3
  ```

## 4. Quy trình lưu & đẩy code hằng ngày
```bash
git status
git add .
git commit -m "feat(ten-man-hinh): mo ta ngan gon viec vua lam"
git push -u origin ten-nhanh-cua-ban
```
Sau đó mở Pull Request vào **`dev`** trên GitHub (mẫu PR sẽ tự điền sẵn) và nhờ 1 bạn khác review + merge.

## 5. Cập nhật code mới nhất từ `dev` về nhánh của mình
```bash
git checkout dev
git pull origin dev
git checkout ten-nhanh-cua-ban
git merge dev
```
