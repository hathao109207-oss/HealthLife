# 🌿 HealthLife — Hệ Thống Quản Lý Sức Khỏe & Lối Sống Toàn Diện

**HealthLife** là ứng dụng di động đa nền tảng hỗ trợ người dùng theo dõi chỉ số thể chất, quản lý dinh dưỡng, ghi nhận chỉ số y tế sinh tồn, lập kế hoạch tập luyện và xây dựng thói quen sống lành mạnh hằng ngày.

---

## 🚀 1. Công nghệ sử dụng (Tech Stack)



* **Email:** `admin@healthlife.vn`

  * **Mật khẩu:** `admin123`
  * **Quyền:** `admin` *(khi đăng nhập sẽ tự động vào trang  **Admin Portal** )*

### Frontend (Mobile App)

* **Framework:** React Native (`0.88.2`) + Expo SDK (`~58.1.3`, Expo Router)
* **Ngôn ngữ:** TypeScript / JavaScript (ES6+)
* **Styling:** NativeWind v4 (`nativewind@^4.2.7`, `tailwindcss@^3.4.17`)
* **Icons:** `@expo/vector-icons` (`Ionicons`, `MaterialCommunityIcons`)
* **Giao tiếp API:** Axios / Fetch API *(kế hoạch tích hợp khi kết nối Backend)*

### Backend (RESTful API — Đang hoạch định)

* **Runtime & Framework:** Node.js + Express.js
* **Cơ sở dữ liệu:** SQLite / PostgreSQL / MongoDB *(khuyến nghị SQLite + Prisma cho MVP hoặc PostgreSQL cho production)*
* **Middleware & Bảo mật:** `cors`, `dotenv`, `express.json()`, JWT Authentication, `zod`/`joi` validation

---

## ✨ 2. Các chức năng chính (10 Tính năng cốt lõi)

### Phân hệ 1: Hồ sơ Thể chất & Y tế Sinh tồn

1. **Hồ sơ thể chất & Đánh giá tự động:** Nhập chiều cao, cân nặng, tuổi, giới tính $\rightarrow$ Tự động tính toán chỉ số **BMI, BMR, TDEE**; gắn nhãn màu trực quan (**Xanh**: Bình thường, **Vàng**: Thiếu cân, **Đỏ**: Thừa cân) và tự động thiết lập hạn mức Calo/Nước khuyến nghị.
2. **Sổ theo dõi chỉ số sinh tồn:** Lưu trữ định kỳ huyết áp, nhịp tim, đường huyết và tự động cảnh báo màu đỏ khi chỉ số vượt ngưỡng an toàn y khoa.

### Phân hệ 2: Dinh dưỡng & Nhật ký Sinh hoạt

3. **Nhật ký sinh hoạt theo ngày:** Ghi nhận lượng nước uống (`ml`), Calo nạp vào (`kcal`) và thời gian ngủ (`giờ`) thông qua các nút cộng nhanh (`+250ml`, `+1 bữa ăn`).
4. **Thanh tiến trình mục tiêu:** Hiển thị trực quan phần trăm hoàn thành mục tiêu Calo và Nước uống trong ngày.
5. **Lịch sử & Xu hướng:** Xem lại nhật ký các ngày trước dưới dạng danh sách thẻ (*Card List*) tích hợp bộ lọc theo trạng thái (*Đạt mục tiêu / Chưa đạt / Cảnh báo*).

### Phân hệ 3: Vận động & Tập luyện

6. **Lập kế hoạch tập luyện (Workout Planner):** Lên lịch tập theo từng thứ trong tuần từ thư viện bài tập phân chia theo nhóm cơ (*Ngực, Lưng, Chân, Cardio*).
7. **Bộ đếm phiên tập trực tiếp (Active Workout):** Tích hợp đồng hồ đếm ngược thời gian tập và thời gian nghỉ (*Rest Timer*) với các nút điều khiển *Bắt đầu / Tạm dừng / Hoàn thành*.
8. **Thống kê khối lượng tập:** Tổng hợp số buổi đã tập, tổng thời gian vận động và lượng Calo tiêu hao ước tính trong tuần.

### Phân hệ 4: Kỷ luật & Thói quen Lành mạnh

9. **Quản lý thói quen (Habit Tracker):** Theo dõi danh sách thói quen tốt (*Ngủ trước 23h, Đi bộ 30 phút, Đọc sách, Thiền...*) và tính tỷ lệ phần trăm hoàn thành trong ngày.
10. **Chuỗi ngày duy trì (Streak):** Thống kê và hiển thị chuỗi ngày duy trì tập luyện/thói quen liên tiếp bằng hệ thống biểu tượng trực quan.

---

## 📂 3. Cấu trúc thư mục

### Cấu trúc mục tiêu toàn hệ thống

```text
HealthLife/
├── assets/          # Tài nguyên hình ảnh, biểu tượng ứng dụng
├── server/          # Mã nguồn Backend (Node.js + Express API)
│   ├── config/      # Cấu hình kết nối cơ sở dữ liệu & biến môi trường
│   ├── controllers/ # Xử lý logic nghiệp vụ
│   ├── middlewares/ # Xác thực JWT, kiểm tra dữ liệu, xử lý lỗi tập trung
│   ├── models/      # Mô hình dữ liệu (Schema / Entity)
│   ├── routes/      # Định tuyến API RESTful
│   └── index.js     # Điểm khởi chạy server
├── src/             # Mã nguồn Frontend (React Native + Expo)
│   ├── app/         # File-based routing (Expo Router: tabs, stack, modals)
│   ├── components/  # Các component giao diện dùng chung
│   ├── constants/   # Hằng số theme và ngưỡng đánh giá y tế
│   ├── hooks/       # Custom hooks (theme, debounce, fetch, timer...)
│   ├── services/    # Kết nối gọi API từ Backend & lưu trữ cục bộ
│   └── utils/       # Hàm tính toán chỉ số sức khỏe (BMI, BMR, TDEE)
├── app.json         # Cấu hình Expo
├── package.json     # Danh sách thư viện Frontend
└── README.md        # Tài liệu hướng dẫn dự án
```

> **Lưu ý hiện trạng mã nguồn:** Repository hiện tại đã khởi tạo nền tảng Frontend với Expo Router (`src/app/`), TypeScript và NativeWind v4. Thư mục `server/` và các module nghiệp vụ (`services/`, `utils/`, màn hình chức năng) đang ở giai đoạn thiết kế để triển khai tiếp.

---

## 🔍 4. Phân tích hệ thống & Điểm cần lưu ý

### Điểm mạnh của thiết kế hiện tại

* **Phạm vi sản phẩm rõ ràng & khép kín:** 4 phân hệ (Thể chất/Y tế – Dinh dưỡng – Tập luyện – Thói quen) bổ trợ trực tiếp cho nhau thành một vòng lặp chăm sóc sức khỏe hằng ngày.
* **Tư duy UX tốt cho Mobile:** Có thao tác ghi nhận nhanh (`+250ml`, `+1 bữa ăn`), mã hóa màu cảnh báo trực quan (Xanh/Vàng/Đỏ), Rest Timer ngay trong lúc tập và cơ chế Streak tạo động lực duy trì.
* **Nền tảng công nghệ phù hợp:** Expo + NativeWind v4 giúp phát triển nhanh giao diện nhất quán trên cả Android, iOS và Web.

### Khoảng trống cần bổ sung khi triển khai thực tế

1. **Đồng bộ kiến trúc Frontend:** Dự án đang dùng **Expo Router** (`src/app/`) với TypeScript, nên giữ mô hình file-based routing thay vì trộn thêm `src/navigation/` thủ công để tránh trùng lặp cấu trúc.
2. **Xác thực & Bảo mật dữ liệu y tế:** Dữ liệu sinh tồn (huyết áp, đường huyết) là dữ liệu nhạy cảm. Cần bổ sung đăng nhập/đăng ký (JWT + lưu token an toàn bằng `expo-secure-store`) và phân quyền dữ liệu theo từng người dùng.
3. **Hoạt động ngoại tuyến (Offline-first):** Người dùng thường ghi nhận nước uống, bữa ăn hoặc bấm giờ tập ở nơi mạng yếu. Cần lưu tạm bằng `AsyncStorage` hoặc `expo-sqlite` và đồng bộ lên Backend khi có kết nối.
4. **Chuẩn hóa ngưỡng y khoa:** Cần tách rõ bảng ngưỡng theo độ tuổi/giới tính và chuẩn hóa đơn vị đo (`mmHg`, `bpm`, `mmol/L` hoặc `mg/dL`) trong `src/constants/` để tránh cảnh báo sai.
5. **Kiểm thử tự động:** Các hàm tính `BMI`, `BMR`, `TDEE`, ngưỡng cảnh báo sinh tồn và logic tính `Streak` (qua ngày mới, múi giờ) rất dễ sai biên — nên viết unit test (Jest) cho `src/utils/`.

---

## 🧭 5. Hướng phát triển mở rộng (Roadmap)

### Giai đoạn 1 — Hoàn thiện lõi MVP & Kết nối Backend

* **Xây dựng Backend (`server/`):** Chốt 1 hệ quản trị CSDL cụ thể (khuyên dùng **SQLite/PostgreSQL + Prisma** hoặc **MongoDB + Mongoose**), thiết kế API RESTful chuẩn cho 4 phân hệ và tài liệu hóa bằng Swagger/OpenAPI.
* **Tài khoản & Hồ sơ cá nhân:** Đăng ký, đăng nhập (JWT), cập nhật mục tiêu cá nhân (*Giảm cân / Giữ dáng / Tăng cơ*) để hệ thống tự điều chỉnh mức Calo mục tiêu từ TDEE.
* **Hoàn thiện 10 tính năng cốt lõi:** Kết nối dữ liệu thật giữa app và API, kèm trạng thái Loading / Empty / Error rõ ràng.

### Giai đoạn 2 — Trực quan hóa dữ liệu & Nhắc nhở thông minh

* **Biểu đồ xu hướng (Charts & Analytics):** Vẽ biểu đồ đường/cột theo tuần và tháng cho cân nặng, lượng nước, Calo nạp–tiêu hao, huyết áp và đường huyết.
* **Thông báo nhắc nhở (`expo-notifications`):** Nhắc uống nước định kỳ, nhắc giờ tập luyện trong tuần, nhắc đo chỉ số sinh tồn và nhắc đi ngủ trước 23h để bảo vệ chuỗi Streak.
* **Kho thực phẩm & Dinh dưỡng chi tiết:** Bổ sung danh sách món ăn phổ biến (đặc biệt món ăn Việt Nam) và theo dõi thêm 3 nhóm đa lượng (**Protein – Carbs – Fat**) bên cạnh tổng Calo.
* **Chế độ Offline & Đồng bộ nền:** Cho phép ghi log ngay cả khi mất mạng và tự động đồng bộ lại khi trực tuyến.

### Giai đoạn 3 — Cá nhân hóa thông minh & Hệ sinh thái mở rộng

* **Gợi ý cá nhân hóa (Smart Coaching):** Dựa trên TDEE, lịch sử tập luyện và chỉ số sinh tồn để gợi ý thực đơn và lịch tập phù hợp (rule-based hoặc tích hợp AI).
* **Đồng bộ thiết bị đeo & Nền tảng sức khỏe:** Kết nối **Apple Health** (iOS) và **Google Health Connect** (Android) để tự động lấy số bước chân, nhịp tim, giấc ngủ.
* **Xuất báo cáo sức khỏe (PDF/CSV):** Tổng hợp lịch sử huyết áp, đường huyết, nhịp tim theo tháng để người dùng dễ dàng chia sẻ cho bác sĩ hoặc người thân.
* **Gamification & Cộng đồng nhẹ:** Hệ thống huy hiệu (Badges) khi đạt mốc Streak 7/30/100 ngày, chia sẻ thành tích tập luyện hoặc thử thách thói quen cùng bạn bè/gia đình.

---

## 🛠️ 6. Hướng dẫn cài đặt & Chạy thử (Frontend hiện tại)

1. **Cài đặt thư viện:**

   ```bash
   npm install
   ```
2. **Khởi chạy ứng dụng Expo:**

   ```bash
   npx expo start
   ```
3. **Chạy trên từng nền tảng:**

   ```bash
   npm run android   # Máy ảo / thiết bị Android
   npm run ios       # iOS Simulator (macOS)
   npm run web       # Trình duyệt Web
   npm run lint      # Kiểm tra lint mã nguồn
   ```

---

## ⚠️ Lưu ý y khoa (Medical Disclaimer)

Các chỉ số tính toán (`BMI`, `BMR`, `TDEE`) và cảnh báo ngưỡng sinh tồn trong **HealthLife** chỉ mang tính chất tham khảo, hỗ trợ theo dõi lối sống hằng ngày, **không thay thế** cho chẩn đoán hoặc tư vấn chuyên môn từ bác sĩ và cơ sở y tế.

---

## ✅ 7. Tiến độ triển khai chi tiết (Implementation Log)

### Giai đoạn 1 — Hoàn thiện lõi MVP & Kết nối Backend

- [X] **Phần 1.1: Hằng số y tế & Logic tính toán sức khỏe**

  - Tạo [src/constants/health.ts](src/constants/health.ts): ngưỡng BMI, ngưỡng sinh tồn (huyết áp, nhịp tim, đường huyết), hệ số vận động, thư viện bài tập mẫu và danh sách thói quen mặc định.
  - Tạo [src/utils/healthCalculations.ts](src/utils/healthCalculations.ts): các hàm `calculateBMI`, `calculateBMR`, `calculateTDEE`, `calculateRecommendedTargets`, `evaluateVitals`, `calculateStreak`.
  - Tạo & chạy unit test tại [scripts/test-health.mjs](scripts/test-health.mjs): 4/4 test cases đạt, `tsc --noEmit` không lỗi.
- [X] **Phần 1.2: Backend RESTful API (`server/`) với Node.js + Express + SQLite**

  - Khởi tạo [server/package.json](server/package.json) (`express`, `cors`, `dotenv`) và cấu hình [server/.env.example](server/.env.example).
  - Tạo [server/config/db.js](server/config/db.js) sử dụng `node:sqlite` (SQLite tích hợp Node.js) với 7 bảng (`profiles`, `vitals`, `daily_logs`, `workout_plans`, `workout_sessions`, `habits`, `habit_logs`) cùng dữ liệu khởi tạo mặc định.
  - Tạo [server/controllers/healthController.js](server/controllers/healthController.js), [server/routes/healthRoutes.js](server/routes/healthRoutes.js) và [server/index.js](server/index.js) với đầy đủ endpoint cho 4 phân hệ.
  - Smoke test API (`/api/health`, `/api/profile`, `/api/vitals`, `/api/habits`) đạt kết quả 200/201.
- [X] **Phần 1.3: Giao diện Phân hệ 1 (Thể chất & Sinh tồn) & Phân hệ 2 (Dinh dưỡng & Nhật ký)**

  - Tạo [src/services/api.ts](src/services/api.ts): client kết nối RESTful API cho cả 4 phân hệ.
  - Tạo [src/components/ProgressBar.tsx](src/components/ProgressBar.tsx) và cập nhật điều hướng 4 tab tại [src/components/app-tabs.tsx](src/components/app-tabs.tsx).
  - Xây dựng [src/app/index.tsx](src/app/index.tsx): tiến độ Calo/Nước/Giấc ngủ, nút cộng nhanh (`+250ml`, `+500ml`, `+1 bữa ăn`, `+1 giờ ngủ`), lịch sử & bộ lọc trạng thái.
  - Xây dựng [src/app/vitals.tsx](src/app/vitals.tsx): tính tự động BMI/BMR/TDEE, gắn nhãn màu và sổ theo dõi chỉ số sinh tồn kèm cảnh báo vượt ngưỡng.
- [X] **Phần 1.4: Giao diện Phân hệ 3 (Tập luyện & Active Timer) & Phân hệ 4 (Thói quen & Streak)**

  - Xây dựng [src/app/workout.tsx](src/app/workout.tsx): lập lịch tập theo thứ (`T2`–`CN`) & nhóm cơ (*Ngực, Lưng, Chân, Cardio*), đồng hồ đếm ngược tập/nghỉ (*Active Workout & Rest Timer*), thống kê số buổi, thời gian và Calo tiêu hao.
  - Xây dựng [src/app/habits.tsx](src/app/habits.tsx): danh sách thói quen tốt, tính tỷ lệ hoàn thành ngày và hiển thị chuỗi duy trì (**Streak** hiện tại & kỷ lục).
- [X] **Phần 1.5: Kiểm thử tổng thể & Hoàn thiện kết nối Frontend–Backend**

  - Kiểm tra kiểu TypeScript toàn dự án (`npx tsc --noEmit`): 0 lỗi.
  - Chạy lại bộ unit test ([scripts/test-health.mjs](scripts/test-health.mjs)): 4/4 test cases đạt.
  - Chạy smoke test Backend RESTful API (`server/index.js`): các endpoint hoạt động ổn định.
  - Chạy ứng dụng đầy đủ (Backend + Frontend):
    ```bash
    # Terminal 1: Khởi chạy Backend API (cổng 4000)
    cd server && npm install && npm start

    # Terminal 2: Khởi chạy Frontend Expo
    npx expo start
    ```
- [X] **Phần 1.6: Đăng nhập / Đăng ký & Lưu tài khoản cục bộ (Local Auth)**

  - Cài đặt `@react-native-async-storage/async-storage`.
  - Tạo [src/services/authStorage.ts](src/services/authStorage.ts) & [src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx): lưu danh sách tài khoản đã đăng ký (`@healthlife/users`, mật khẩu băm `hashPassword`) và phiên đăng nhập hiện tại (`@healthlife/current_user`) trong `AsyncStorage`.
  - Tạo [src/screens/AuthScreen.tsx](src/screens/AuthScreen.tsx): giao diện dạng ô nhỏ gọn (`maxWidth: 340`) nằm chính giữa màn hình trên nền họa tiết logo & các icon sức khỏe (`heart`, `leaf`, `water`, `fitness`, `pulse`, `barbell`, `moon`, `nutrition`); tự động mở tab **Đăng nhập** (và điền sẵn email gần nhất) nếu thiết bị đã có tài khoản đăng ký, hoặc mở tab **Đăng ký** nếu chưa có tài khoản; hỗ trợ **Quên mật khẩu?** với nút **Xác nhận đổi mật khẩu** cập nhật trực tiếp vào `AsyncStorage`.
  - Tích hợp vào [src/app/_layout.tsx](src/app/_layout.tsx) và nút **Đăng xuất** trên [src/app/index.tsx](src/app/index.tsx).
- [X] **Phần 1.7: Reset trạng thái theo ngày khi đăng nhập lần đầu trong ngày**

  - Tạo [src/services/dailyReset.ts](src/services/dailyReset.ts): kiểm tra khóa `@healthlife/last_active_date_<userId>`; nếu là lần đầu người dùng đăng nhập/mở ứng dụng trong ngày mới, tự động reset nhật ký ngày (`water_ml: 0`, `calories_in: 0`, `sleep_hours: 0`) trên cả `AsyncStorage` và Backend API.
  - Tích hợp vào [src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx) trong các luồng `login`, `register` và khôi phục phiên.
  - Cập nhật [src/app/index.tsx](src/app/index.tsx) và [src/app/vitals.tsx](src/app/vitals.tsx): loại bỏ dữ liệu mẫu điền sẵn; các chỉ số ngày bắt đầu từ `0` và các ô nhập liệu thể chất/sinh tồn chỉ ghi nhận khi người dùng trực tiếp nhập.
- [X] **Phần 1.8: Mục tiêu & Nhật ký ghi chú tiến độ hằng ngày**

  - Tạo [src/services/dailyJournal.ts](src/services/dailyJournal.ts): lưu trữ mục tiêu cá nhân trong ngày (`goals`) và ghi chú tiến độ (`note`) theo từng tài khoản và từng ngày (`@healthlife/daily_journal_<userId>_<date>`).
  - Tích hợp vào [src/app/index.tsx](src/app/index.tsx): thêm/đánh dấu/xóa mục tiêu hằng ngày, ô nhập ghi chú tiến độ nhiều dòng và hiển thị tóm tắt mục tiêu + ghi chú trong từng thẻ **Lịch sử nhật ký**; sử dụng `useFocusEffect` để tự động làm mới khi quay lại tab.
  - Tự động ghi nhật ký theo mốc giờ (`appendJournalActivity`) khi có thay đổi chỉ số từ cả 4 phân hệ: uống nước / ăn uống / giấc ngủ ([index.tsx](src/app/index.tsx)), hồ sơ thể chất & chỉ số sinh tồn ([vitals.tsx](src/app/vitals.tsx)), hoàn thành bài tập ([workout.tsx](src/app/workout.tsx)) và tick thói quen ([habits.tsx](src/app/habits.tsx)).
- [X] **Phần 1.9: Chuẩn hóa giao diện sang NativeWind v4 / Tailwind CSS**

  - Cấu hình [tailwind.config.js](tailwind.config.js), [babel.config.js](babel.config.js), [metro.config.js](metro.config.js), [nativewind-env.d.ts](nativewind-env.d.ts) và nạp `@tailwind` trong [src/global.css](src/global.css) + [src/app/_layout.tsx](src/app/_layout.tsx).
  - Chuyển đổi toàn bộ giao diện ([AuthScreen.tsx](src/screens/AuthScreen.tsx), [ProgressBar.tsx](src/components/ProgressBar.tsx), [index.tsx](src/app/index.tsx), [vitals.tsx](src/app/vitals.tsx), [workout.tsx](src/app/workout.tsx), [habits.tsx](src/app/habits.tsx)) sang dùng `className` của Tailwind CSS, chỉ giữ `style` tối thiểu cho các giá trị động (như % thanh tiến trình, góc xoay icon).

### Giai đoạn 2 — Trực quan hóa dữ liệu & Nhắc nhở thông minh *(Hoàn thành)*

- [X] **Phần 2.1: Biểu đồ xu hướng sức khỏe (cân nặng, nước, Calo, huyết áp theo tuần/tháng)**
  - Tạo [src/components/TrendCharts.tsx](src/components/TrendCharts.tsx): biểu đồ cột xu hướng thuần NativeWind/Tailwind (tương thích Web, Android, iOS) cho nước uống, Calo nạp vào (tô đỏ khi vượt 115% hạn mức) và huyết áp tâm thu theo 7 ngày / 30 ngày.
  - Tích hợp vào tab mới **Phân tích** tại [src/app/insights.tsx](src/app/insights.tsx) và [src/components/app-tabs.tsx](src/components/app-tabs.tsx).
- [X] **Phần 2.2: Thông báo nhắc nhở thông minh (`expo-notifications`)**
  - Cài đặt `expo-notifications` và tạo [src/services/notifications.ts](src/services/notifications.ts): xin quyền thông báo, lưu cấu hình và lên lịch nhắc hằng ngày (uống nước, giờ tập luyện, đo sinh tồn, ngủ trước 23h) trên Mobile và Web.
- [X] **Phần 2.3: Kho thực phẩm Việt Nam & theo dõi Protein – Carbs – Fat**
  - Tạo [src/constants/foods.ts](src/constants/foods.ts) (danh sách món ăn Việt Nam phổ biến kèm Calo, Protein, Carbs, Fat và `calculateMacroTargets`) cùng [src/components/FoodPickerModal.tsx](src/components/FoodPickerModal.tsx).
  - Tích hợp vào [src/app/index.tsx](src/app/index.tsx): nút **🍲 Chọn món ăn VN**, 3 thanh tiến trình **Protein – Carbs – Fat** và tự động ghi nhật ký khi chọn món.
- [X] **Phần 2.4: Đồng bộ Offline-first (`AsyncStorage`)**
  - Tạo [src/services/offlineSync.ts](src/services/offlineSync.ts): hàng đợi ngoại tuyến (`enqueueOfflineAction`, `flushOfflineQueue`) cho nhật ký ngày, sinh tồn, phiên tập và thói quen; tích hợp vào cả 4 màn hình chính và hiển thị trạng thái/nút **Đồng bộ ngay** trên [src/app/insights.tsx](src/app/insights.tsx).

### Giai đoạn 3 — Cá nhân hóa thông minh & Hệ sinh thái mở rộng *(Hoàn thành)*

- [X] **Phần 3.1: Gợi ý cá nhân hóa (Smart Coaching)**
  - Tạo [src/utils/smartCoaching.ts](src/utils/smartCoaching.ts): hàm `generateSmartCoachingTips` phân tích TDEE, lượng nước, Calo còn lại/vượt mức, giấc ngủ, cảnh báo sinh tồn và tần suất tập luyện để đưa ra lời khuyên ưu tiên.
- [X] **Phần 3.2: Đồng bộ thiết bị đeo & Nền tảng sức khỏe**
  - Tạo [src/services/healthSync.ts](src/services/healthSync.ts): cầu nối đồng bộ **Apple Health** (iOS) / **Google Health Connect** (Android) / **Cảm biến thiết bị** (Web) lấy số bước chân, Calo vận động, nhịp tim trung bình và giấc ngủ.
- [X] **Phần 3.3: Xuất báo cáo sức khỏe (PDF / CSV)**
  - Tạo [src/services/reportExport.ts](src/services/reportExport.ts): xuất dữ liệu sinh hoạt, sinh tồn và tập luyện ra file CSV (`exportHealthReportCSV`) hoặc bản in/lưu PDF (`exportHealthReportPDF`) trên Web và Mobile Share Sheet.
- [X] **Phần 3.4: Gamification & Cộng đồng nhẹ**
  - Tạo [src/utils/gamification.ts](src/utils/gamification.ts): hệ thống huy hiệu (`evaluateBadges` cho mốc Streak 7/30/100 ngày, uống đủ nước, tập luyện, tầm soát sinh tồn) và bảng xếp hạng thử thách cùng gia đình/bạn bè (`getChallengeLeaderboard`).
- [X] **Phần 3.5: Kiểm thử tổng thể Giai đoạn 2 & 3**
  - `npx tsc --noEmit`: 0 lỗi TypeScript.
  - `node --test scripts/test-health.mjs`: 9/9 unit test cases đạt (BMI/BMR/TDEE, sinh tồn, Streak, Macros, Smart Coaching, Gamification, tốc độ chạy/đi bộ, hiệu suất giấc ngủ).
- [X] **Phần 3.6: Hoàn thiện đầy đủ các tính năng Web không cần thiết bị đo (Nhóm 1 & Nhóm 2)**
  - **Chọn khẩu phần món ăn (`0.5x / 1x / 1.5x / 2x`):** Cập nhật [src/components/FoodPickerModal.tsx](src/components/FoodPickerModal.tsx) và [src/app/index.tsx](src/app/index.tsx) tự động nhân Calo và Protein – Carbs – Fat theo khẩu phần.
  - **Theo dõi giấc ngủ & Hiệu suất giấc ngủ:** Bổ sung `calculateSleepMetrics` ([src/utils/healthCalculations.ts](src/utils/healthCalculations.ts)) và form nhập giờ đi ngủ / giờ thức dậy / thời gian thực ngủ trên [src/app/index.tsx](src/app/index.tsx).
  - **Mức độ vận động & Lịch sử cân nặng:** Bổ sung chọn mức độ vận động (`activityLevel`) để tính TDEE chính xác và lưu lịch sử cân nặng trên [src/app/vitals.tsx](src/app/vitals.tsx).
  - **Tính tốc độ chạy / đi bộ & Calo tiêu hao:** Bổ sung `calculateRunningWalkingMetrics` ([src/utils/healthCalculations.ts](src/utils/healthCalculations.ts)) và form tính tốc độ (`km/h`), pace (`phút/km`), Calo tiêu hao theo cân nặng trên [src/app/workout.tsx](src/app/workout.tsx).
  - **Quản lý thói quen đầy đủ (Tạo / Sửa / Xóa):** Cập nhật [src/app/habits.tsx](src/app/habits.tsx) cho phép tạo mới, sửa tên, xóa thói quen và lưu cục bộ theo tài khoản.
  - **Biểu đồ Giấc ngủ & Cân nặng:** Bổ sung biểu đồ xu hướng Giấc ngủ và Cân nặng vào [src/app/insights.tsx](src/app/insights.tsx).
- [X] **Phần 3.7: Thanh điều hướng Sidebar dọc / Topbar ngang & Phân tách trang Admin / User**
  - Thiết kế lại [src/components/app-tabs.tsx](src/components/app-tabs.tsx): hiển thị **Sidebar dọc bên trái** (`w-60`) trên màn hình Web/Tablet ($\ge 768\text{px}$) và **Thanh ngang bên trên** trên màn hình nhỏ, bỏ thanh taskbar bên dưới.
  - Phân tách vai trò `user` và `admin` trong [src/services/authStorage.ts](src/services/authStorage.ts), [src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx) và [src/screens/AuthScreen.tsx](src/screens/AuthScreen.tsx) (tài khoản Admin mặc định: `admin@healthlife.vn` / `admin123`, đồng thời cho phép chọn loại tài khoản khi đăng ký).
  - Xây dựng trang quản trị riêng tại [src/app/admin.tsx](src/app/admin.tsx): thống kê tổng quan hệ thống, quản lý tài khoản người dùng (tìm kiếm, đổi quyền `User ↔ Admin`, xóa tài khoản) và giám sát cảnh báo y tế.
  - Tự động điều hướng tách biệt: tài khoản `Admin` vào thẳng **Admin Portal** (`/admin`, `/insights`), tài khoản `User` vào **User Portal** (`/`, `/vitals`, `/workout`, `/habits`, `/insights`).
- [X] **Phần 3.8: Hoàn thiện 6 phân hệ Admin (1.1–1.6), Đổi mật khẩu & Nội dung động**
  - **1.1 & 1.3 Dashboard quản trị & Dữ liệu sức khỏe:** Hiển thị tổng người dùng, người dùng mới (7 ngày), đang hoạt động/bị khóa, tổng lượt đăng nhập, biểu đồ tăng trưởng người dùng và thống kê dữ liệu sức khỏe toàn hệ thống trên [src/app/admin.tsx](src/app/admin.tsx).
  - **1.2 Quản lý tài khoản người dùng:** Thêm mới, tìm kiếm theo tên/email/SĐT, xem chi tiết, chỉnh sửa thông tin, khóa/mở khóa (`toggleUserLockStatus`), phân quyền và xóa tài khoản trong [src/services/authStorage.ts](src/services/authStorage.ts).
  - **1.4 Quản lý nội dung hệ thống:** Tạo [src/services/contentStore.ts](src/services/contentStore.ts) cho phép Admin thêm/xóa Thực phẩm, Bài tập và Bài viết kiến thức sức khỏe; tự động đồng bộ sang [src/components/FoodPickerModal.tsx](src/components/FoodPickerModal.tsx), [src/app/workout.tsx](src/app/workout.tsx) và [src/app/index.tsx](src/app/index.tsx).
  - **1.5 Quản lý thông báo:** Tạo [src/services/adminSystem.ts](src/services/adminSystem.ts) hỗ trợ Admin gửi thông báo chung hoặc theo nhóm (`all`, `user`, `admin`) và hiển thị hộp thư thông báo trên trang chủ User ([src/app/index.tsx](src/app/index.tsx)).
  - **1.6 Hệ thống, Bảo mật & Đổi mật khẩu:** Lưu lịch sử hoạt động (**Audit Logs**), quản lý cấu hình hệ thống (cho phép đăng ký, chế độ bảo trì) và bổ sung **Đổi mật khẩu** (`changeLocalPassword`) trên [src/app/vitals.tsx](src/app/vitals.tsx); chỉ cho phép tự đăng ký với quyền `User` tại [src/screens/AuthScreen.tsx](src/screens/AuthScreen.tsx).
- [X] **Phần 3.9: Tự động thông báo nhắc nhở theo thời gian thực**
  - Nâng cấp [src/services/notifications.ts](src/services/notifications.ts): bổ sung `checkAndTriggerDueReminders`, `dispatchAutoNotification`, `getAutoNotificationHistory` và cấu hình `setNotificationHandler` để tự động gửi thông báo khi đến giờ nhắc (`HH:mm` thực tế) trên cả trình duyệt Web (`Notification` API) và thiết bị di động (`expo-notifications`).
  - Tạo [src/components/RealtimeReminderRunner.tsx](src/components/RealtimeReminderRunner.tsx) gắn tại [src/app/_layout.tsx](src/app/_layout.tsx): kiểm tra đồng hồ thời gian thực định kỳ mỗi 5 giây và hiển thị banner thông báo nổi ngay trong ứng dụng khi đến giờ nhắc nhở.
  - Cập nhật [src/app/insights.tsx](src/app/insights.tsx): hiển thị đồng hồ thời gian thực (`HH:mm:ss`), cho phép chỉnh giờ/phút trực tiếp cho từng nhắc nhở, nút **+1 phút (Test)**, nút **Gửi ngay** và danh sách **Thông báo tự động đã gửi**.
- [X] **Phần 3.10: Tối ưu P0/P1 theo Báo cáo Phân tích Kiến trúc (`Bao_cao_phan_tich_va_toi_uu_HealthLife.docx`)**
  - **Bảo mật & Phân quyền Backend (`server/`):** Bổ sung bảng `users` (băm mật khẩu `crypto.scryptSync` + salt ngẫu nhiên), JWT HS256 (`requireAuth`, `requireAdmin`, rate limiting) tại [server/middlewares/auth.js](server/middlewares/auth.js), chuẩn hóa API `/api/v1`, mã lỗi `{ error: { code, message, requestId } }` và gắn `user_id` + `FOREIGN KEY` + `INDEX` cho toàn bộ bảng trong [server/config/db.js](server/config/db.js) để chống IDOR/BOLA.
  - **Chống trùng lặp & Khả năng phục hồi mạng:** Hỗ trợ `Idempotency-Key` trên Backend (`idempotency_keys`) và Outbox queue ([src/services/offlineSync.ts](src/services/offlineSync.ts)), kèm `AbortController` timeout (`8000ms`) và `X-Request-Id` trong [src/services/api.ts](src/services/api.ts).
  - **Chuẩn hóa Múi giờ, Timer & Ngôn ngữ Y tế:** Tạo [src/utils/dateUtils.ts](src/utils/dateUtils.ts) dùng `getLocalISODate()` theo múi giờ người dùng (tránh lệch ngày UTC+7); nâng cấp Active Workout Timer trong [src/app/workout.tsx](src/app/workout.tsx) tính theo timestamp kết thúc (`phaseEndAtRef`); bổ sung khuyến cáo y khoa thận trọng ngay tại [src/app/vitals.tsx](src/app/vitals.tsx).
  - **Kiểm thử tích hợp Backend:** Tạo [scripts/test-backend.mjs](scripts/test-backend.mjs) kiểm tra Auth (`scrypt` + JWT), chặn truy cập trái phép (401/403), chống IDOR giữa User A/User B và replay `Idempotency-Key` (1/1 integration suite đạt).
- [X] **Phần 3.11: Menu sổ xuống (Accordion Dropdown) ngay trong Navbar toàn Web**
  - Nâng cấp [src/components/app-tabs.tsx](src/components/app-tabs.tsx): toàn bộ các mục con của cả **Admin Portal** (`1.1 & 1.3 Tổng quan`, `1.2 Người dùng`, `1.4 Nội dung`, `1.5 Thông báo`, `1.6 Bảo mật & Nhật ký`) và **User Portal** (*Tiến độ & Dinh dưỡng, Giấc ngủ, Mục tiêu & Nhật ký, Hồ sơ BMI/BMR/TDEE, Sinh tồn, Đổi mật khẩu, Đồng hồ & Chạy/Đi bộ, Lịch tập, Biểu đồ, Nhắc nhở, Coaching & Báo cáo*) đều sổ xuống trực tiếp bên trong thanh navbar dọc bên trái (và menu thả xuống trên màn hình nhỏ).
  - Loại bỏ thanh sub-tab nằm ngang trong [src/app/admin.tsx](src/app/admin.tsx), đồng bộ điều hướng qua route params (`?tab=...`, `?section=...`) và tách riêng từng màn hình con trên [index.tsx](src/app/index.tsx), [vitals.tsx](src/app/vitals.tsx), [workout.tsx](src/app/workout.tsx), [insights.tsx](src/app/insights.tsx) để bấm mục nào chỉ hiển thị đúng phần đó.
- [X] **Phần 3.12: Trang Hồ sơ Y tế Cá nhân chuẩn Sổ sức khỏe điện tử**
  - Tạo [src/services/medicalProfile.ts](src/services/medicalProfile.ts) & [src/app/profile.tsx](src/app/profile.tsx), tích hợp vào Navbar sổ xuống tại [src/components/app-tabs.tsx](src/components/app-tabs.tsx) với 3 phần riêng biệt:
    1. **Thông tin hành chính & Định danh:** Họ tên, ngày sinh, giới tính, số CCCD/CMND, số thẻ BHYT, SĐT, email, địa chỉ.
    2. **Tiền sử y tế & Nhóm máu:** Nhóm máu (`A+`–`O-`), tiền sử dị ứng, bệnh lý nền/mãn tính, thuốc đang dùng, thói quen hút thuốc/rượu bia.
    3. **Liên hệ khẩn cấp:** Họ tên, mối quan hệ và SĐT người thân khi cần hỗ trợ y tế.
- [X] **Phần 3.13: Sắp xếp lại điều hướng theo ưu tiên, Nâng cấp UI & Tối ưu hiệu năng**
  - **Sắp xếp Navbar theo tần suất sử dụng ([src/components/app-tabs.tsx](src/components/app-tabs.tsx)):** Phân 3 nhóm rõ ràng (**HẰNG NGÀY**: *Hôm nay → Thói quen → Tập luyện*; **SỨC KHỎE & PHÂN TÍCH**: *Sức khỏe & Sinh tồn → Phân tích & Tiện ích*; **TÀI KHOẢN**: *Hồ sơ cá nhân*).
  - **Đưa mục con về đúng vị trí:** Chuyển **Bảo mật & Đổi mật khẩu** từ [vitals.tsx](src/app/vitals.tsx) sang [profile.tsx](src/app/profile.tsx); ưu tiên **Sổ chỉ số sinh tồn** lên trước **BMI/BMR/TDEE** và **Mục tiêu & Nhật ký** lên trước **Giấc ngủ**.
  - **Chuẩn hóa UI mượt mà:** Tạo [src/components/PageContainer.tsx](src/components/PageContainer.tsx) (`max-w-4xl` căn giữa trên Web/Desktop, hiệu ứng đổ bóng nhẹ và trạng thái `active:opacity-80` đồng bộ trên toàn bộ 7 màn hình).
  - **Tối ưu hiệu năng render:** Tách [src/components/LiveClockBadge.tsx](src/components/LiveClockBadge.tsx) ra khỏi [insights.tsx](src/app/insights.tsx) (loại bỏ tình trạng re-render cả trang và đọc `AsyncStorage` mỗi giây) và áp dụng `React.memo` cho [ProgressBar.tsx](src/components/ProgressBar.tsx), [TrendCharts.tsx](src/components/TrendCharts.tsx) và [PageContainer.tsx](src/components/PageContainer.tsx).
- [X] **Phần 3.14: Liên kết API Auth & Đăng nhập / Đăng ký bằng Google (`Google OAuth`)**
  - **Backend API (`server/`):** Cập nhật [server/config/db.js](server/config/db.js) (`auth_provider`, `google_id`), [server/controllers/healthController.js](server/controllers/healthController.js) và [server/routes/healthRoutes.js](server/routes/healthRoutes.js) với các endpoint `POST /api/v1/auth/google` (xác thực Google `idToken`/`accessToken` qua Google OAuth API), `POST /api/v1/auth/reset-password` và `POST /api/v1/auth/change-password`.
  - **Liên kết API Client ([src/services/api.ts](src/services/api.ts) & [src/services/authStorage.ts](src/services/authStorage.ts)):** Bổ sung `authApi`, tự động lưu và khôi phục JWT token (`@healthlife/auth_token`) vào `setApiAuthToken`; ưu tiên gọi API Backend và giữ fallback cục bộ khi mất mạng.
  - **Google OAuth trên Frontend ([src/screens/AuthScreen.tsx](src/screens/AuthScreen.tsx) & [src/contexts/AuthContext.tsx](src/contexts/AuthContext.tsx)):** Cài đặt `expo-auth-session` + `expo-crypto`, thêm nút **Đăng nhập / Đăng ký nhanh bằng Google** dùng `Google.useAuthRequest` (khi cấu hình `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` trong [.env.example](.env.example)) hoặc chọn nhanh Gmail trên môi trường dev.
  - **Kiểm thử:** `npx tsc --noEmit` đạt 0 lỗi, [scripts/test-backend.mjs](scripts/test-backend.mjs) xác nhận luồng `/api/v1/auth/google` tạo mới & đăng nhập lại thành công.
- [X] **Phần 3.15: Tự nhập bài tập tùy chỉnh & Lưu lịch tập theo User**
  - Cập nhật [src/app/workout.tsx](src/app/workout.tsx): bổ sung form **➕ Tự nhập bài tập của bạn** (tên bài tập, nhóm cơ, thời gian tập/nghỉ, `kcal/phút`) để lưu vào thư viện riêng (`Tự tạo`), thêm vào lịch từng thứ (`T2`–`CN`) hoặc bấm **Tập ngay**; hiển thị số bài tập trên từng thứ và lưu bền vững trên `AsyncStorage` + Backend API (đã gỡ bỏ khối tự điền lịch tuần theo yêu cầu).
