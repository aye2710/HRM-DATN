import swaggerUi from 'swagger-ui-express';
import { Application, Request, Response } from 'express';

export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: '🏢 LLA Enterprise HRM API Documentation',
    version: '1.0.0',
    description: `
**Hệ thống Quản trị Nguồn Nhân lực Doanh nghiệp (Enterprise HRM SaaS)**
Cung cấp đầy đủ RESTful API cho 3 cổng tương tác:
- **Admin / HR Portal**: Quản trị nhân sự, tiền lương, chấm công, tuyển dụng, tài sản.
- **Employee Portal (ESS)**: Cổng thông tin & tự phục vụ của nhân viên.
- **Candidate Portal**: Tuyển dụng công khai & nộp hồ sơ ứng tuyển.

*Bảo mật: Xác thực qua JSON Web Token (Bearer Token) tại header \`Authorization: Bearer <token>\`.*
    `,
    contact: {
      name: 'Ban Phát triển Hệ thống HRM',
      url: 'http://localhost:5173',
    },
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT Token nhận được từ API đăng nhập (/api/auth/login)',
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
  tags: [
    { name: '1. Xác thực & Tài khoản (Auth)', description: 'Đăng nhập, thông tin tài khoản, đổi mật khẩu & Magic Link' },
    { name: '2. Cơ cấu Tổ chức (Organization)', description: 'Quản lý Phòng ban, Chức danh/Vị trí & Định biên Quota' },
    { name: '3. Tuyển dụng & ATS (Recruitment)', description: 'Yêu cầu tuyển dụng, Tin đăng, Ứng viên Kanban, Lịch phỏng vấn & Offer' },
    { name: '4. Tiếp nhận & Hội nhập (Onboarding)', description: 'Pre-Onboarding, duyệt hồ sơ tân binh & tự động cấp tài khoản' },
    { name: '5. Hồ sơ Nhân sự & Hợp đồng (Core HR)', description: 'Hồ sơ nhân viên 15 nhóm, Hợp đồng lao động & Quyết định nhân sự' },
    { name: '6. Chấm công & Ca kíp (Time & Attendance)', description: 'Check-in/Check-out, Bảng công ma trận, Phân ca & Giải trình công' },
    { name: '7. Nghỉ phép & Làm thêm giờ (Leave & OT)', description: 'Hạn mức phép năm, Duyệt đơn xin nghỉ, Đăng ký làm thêm giờ & Ngày lễ' },
    { name: '8. Đánh giá Hiệu suất (Performance & KPI)', description: 'Mẫu KPI, Gán chỉ tiêu 100%, Đánh giá đa chiều & Liên thông thưởng lương' },
    { name: '9. Tiền lương & Thuế TNCN (Payroll & Tax)', description: 'Chu trình lương DRAFT-APPROVED-LOCKED, Bảng lương 16 cột, PIT & Phiếu lương' },
    { name: '10. Quản lý Tài sản (Asset Management)', description: 'Kho thiết bị, Biên bản cấp phát BM-01, Thu hồi BM-02 & Bồi thường' },
    { name: '11. Quy trình Thôi việc (Offboarding)', description: 'Thanh lý 4 bước: Bàn giao, Thu hồi tài sản, Khóa tài khoản & Quyết toán' },
    { name: '12. Báo cáo & Thống kê (Reports & Dashboard)', description: 'Thống kê tổng quan, Báo cáo cơ cấu nhân sự, Biến động & Quỹ lương' },
    { name: '13. Tham số & Kiểm toán (System & Audit Logs)', description: '28 Tham số hệ thống động & Vết kiểm toán Audit Trail' },
  ],
  paths: {
    // ----------------------------------------------------
    // DOMAIN 1: AUTH
    // ----------------------------------------------------
    '/api/auth/login': {
      post: {
        tags: ['1. Xác thực & Tài khoản (Auth)'],
        summary: 'Đăng nhập hệ thống (Admin, Quản lý, Kế toán, Nhân viên)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'password'],
                properties: {
                  username: { type: 'string', example: 'admin' },
                  password: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đăng nhập thành công, trả về JWT Token và thông tin tài khoản' },
          401: { description: 'Sai tên đăng nhập hoặc mật khẩu' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['1. Xác thực & Tài khoản (Auth)'],
        summary: 'Lấy thông tin tài khoản đang đăng nhập hiện tại',
        responses: {
          200: { description: 'Thông tin hồ sơ, vai trò và trạng thái mustChangePassword' },
          401: { description: 'Chưa đăng nhập hoặc Token không hợp lệ' },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['1. Xác thực & Tài khoản (Auth)'],
        summary: 'Đổi mật khẩu chủ động cho tài khoản',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string', example: '123456' },
                  newPassword: { type: 'string', example: 'NewSecurePass@2026' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đổi mật khẩu thành công' },
          400: { description: 'Mật khẩu hiện tại không đúng' },
        },
      },
    },
    '/api/auth/first-time-change-password': {
      post: {
        tags: ['1. Xác thực & Tài khoản (Auth)'],
        summary: 'Thiết lập mật khẩu bắt buộc ở lần đăng nhập đầu tiên',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['newPassword'],
                properties: {
                  newPassword: { type: 'string', example: 'MyStrongPassword123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Thiết lập mật khẩu thành công, mở khóa toàn quyền truy cập' },
        },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 2: ORGANIZATION
    // ----------------------------------------------------
    '/api/departments': {
      get: {
        tags: ['2. Cơ cấu Tổ chức (Organization)'],
        summary: 'Lấy danh sách cây phòng ban & định biên nhân sự',
        responses: {
          200: { description: 'Danh sách phòng ban kèm số lượng nhân viên thực tế và quota' },
        },
      },
      post: {
        tags: ['2. Cơ cấu Tổ chức (Organization)'],
        summary: 'Tạo mới một phòng ban',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'code'],
                properties: {
                  name: { type: 'string', example: 'Phòng Phát triển Phần mềm' },
                  code: { type: 'string', example: 'DEV' },
                  quota: { type: 'integer', example: 15 },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Tạo phòng ban thành công' } },
      },
    },
    '/api/positions': {
      get: {
        tags: ['2. Cơ cấu Tổ chức (Organization)'],
        summary: 'Lấy danh mục chức danh, vị trí công việc & bậc lương',
        responses: { 200: { description: 'Danh mục chức danh' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 3: RECRUITMENT & ATS
    // ----------------------------------------------------
    '/api/job-postings': {
      get: {
        tags: ['3. Tuyển dụng & ATS (Recruitment)'],
        summary: 'Lấy danh sách tin tuyển dụng công khai',
        responses: { 200: { description: 'Danh sách các vị trí đang mở tuyển dụng' } },
      },
    },
    '/api/candidates': {
      get: {
        tags: ['3. Tuyển dụng & ATS (Recruitment)'],
        summary: 'Lấy danh sách hồ sơ ứng viên theo quy trình ATS Kanban',
        responses: { 200: { description: 'Danh sách ứng viên kèm các vòng phỏng vấn' } },
      },
      post: {
        tags: ['3. Tuyển dụng & ATS (Recruitment)'],
        summary: 'Nộp hồ sơ ứng tuyển mới',
        responses: { 201: { description: 'Gửi hồ sơ thành công' } },
      },
    },
    '/api/offers': {
      get: {
        tags: ['3. Tuyển dụng & ATS (Recruitment)'],
        summary: 'Lấy danh sách Thư mời nhận việc (Offer Letters)',
        responses: { 200: { description: 'Danh sách Offer' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 4: ONBOARDING
    // ----------------------------------------------------
    '/api/onboarding/pending': {
      get: {
        tags: ['4. Tiếp nhận & Hội nhập (Onboarding)'],
        summary: 'Lấy danh sách hồ sơ tân binh đang chờ duyệt Pre-Onboarding',
        responses: { 200: { description: 'Danh sách hồ sơ tân binh' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 5: CORE HR & CONTRACTS
    // ----------------------------------------------------
    '/api/employees': {
      get: {
        tags: ['5. Hồ sơ Nhân sự & Hợp đồng (Core HR)'],
        summary: 'Lấy danh sách toàn bộ nhân viên (kèm tìm kiếm & bộ lọc)',
        responses: { 200: { description: 'Danh sách nhân viên' } },
      },
      post: {
        tags: ['5. Hồ sơ Nhân sự & Hợp đồng (Core HR)'],
        summary: 'Tiếp nhận thêm mới một nhân sự',
        responses: { 201: { description: 'Tạo hồ sơ nhân viên thành công' } },
      },
    },
    '/api/employees/{id}': {
      get: {
        tags: ['5. Hồ sơ Nhân sự & Hợp đồng (Core HR)'],
        summary: 'Lấy chi tiết 15 thẻ thông tin của nhân viên theo ID',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Chi tiết hồ sơ nhân sự' } },
      },
    },
    '/api/contracts': {
      get: {
        tags: ['5. Hồ sơ Nhân sự & Hợp đồng (Core HR)'],
        summary: 'Lấy danh sách hợp đồng lao động & cảnh báo hết hạn',
        responses: { 200: { description: 'Danh sách hợp đồng' } },
      },
    },
    '/api/decisions': {
      get: {
        tags: ['5. Hồ sơ Nhân sự & Hợp đồng (Core HR)'],
        summary: 'Lấy danh sách quyết định nhân sự (bổ nhiệm, tăng lương, kỷ luật)',
        responses: { 200: { description: 'Danh sách quyết định' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 6: TIME & ATTENDANCE
    // ----------------------------------------------------
    '/api/attendance': {
      get: {
        tags: ['6. Chấm công & Ca kíp (Time & Attendance)'],
        summary: 'Lấy dữ liệu bảng chấm công ma trận theo tháng',
        responses: { 200: { description: 'Dữ liệu chấm công chi tiết theo ngày' } },
      },
    },
    '/api/attendance/check-in': {
      post: {
        tags: ['6. Chấm công & Ca kíp (Time & Attendance)'],
        summary: 'Chấm công Vào ca (Check-in)',
        responses: { 200: { description: 'Ghi nhận giờ vào thành công' } },
      },
    },
    '/api/attendance/check-out': {
      post: {
        tags: ['6. Chấm công & Ca kíp (Time & Attendance)'],
        summary: 'Chấm công Ra ca (Check-out)',
        responses: { 200: { description: 'Ghi nhận giờ ra & tính số giờ làm việc' } },
      },
    },
    '/api/attendance/explanations': {
      get: {
        tags: ['6. Chấm công & Ca kíp (Time & Attendance)'],
        summary: 'Lấy danh sách đơn giải trình chấm công',
        responses: { 200: { description: 'Danh sách đơn giải trình' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 7: LEAVE & OT
    // ----------------------------------------------------
    '/api/leaves': {
      get: {
        tags: ['7. Nghỉ phép & Làm thêm giờ (Leave & OT)'],
        summary: 'Lấy danh sách đơn xin nghỉ phép',
        responses: { 200: { description: 'Danh sách đơn nghỉ phép' } },
      },
      post: {
        tags: ['7. Nghỉ phép & Làm thêm giờ (Leave & OT)'],
        summary: 'Nộp đơn xin nghỉ phép mới',
        responses: { 201: { description: 'Nộp đơn thành công' } },
      },
    },
    '/api/ot': {
      get: {
        tags: ['7. Nghỉ phép & Làm thêm giờ (Leave & OT)'],
        summary: 'Lấy danh sách đăng ký làm thêm giờ (OT)',
        responses: { 200: { description: 'Danh sách đơn OT' } },
      },
      post: {
        tags: ['7. Nghỉ phép & Làm thêm giờ (Leave & OT)'],
        summary: 'Đăng ký làm thêm giờ (OT)',
        responses: { 201: { description: 'Nộp đơn OT thành công' } },
      },
    },
    '/api/holidays': {
      get: {
        tags: ['7. Nghỉ phép & Làm thêm giờ (Leave & OT)'],
        summary: 'Lấy danh mục các ngày nghỉ lễ quốc gia trong năm',
        responses: { 200: { description: 'Danh sách ngày nghỉ lễ' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 8: PERFORMANCE & KPI
    // ----------------------------------------------------
    '/api/kpi/templates': {
      get: {
        tags: ['8. Đánh giá Hiệu suất (Performance & KPI)'],
        summary: 'Lấy danh mục mẫu tiêu chí đánh giá KPI',
        responses: { 200: { description: 'Danh sách template KPI' } },
      },
    },
    '/api/kpi/assignments': {
      get: {
        tags: ['8. Đánh giá Hiệu suất (Performance & KPI)'],
        summary: 'Lấy bảng giao chỉ tiêu & kết quả đánh giá KPI chu kỳ',
        responses: { 200: { description: 'Bảng đánh giá KPI' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 9: PAYROLL & TAX
    // ----------------------------------------------------
    '/api/payroll/periods': {
      get: {
        tags: ['9. Tiền lương & Thuế TNCN (Payroll & Tax)'],
        summary: 'Lấy danh sách các kỳ tính lương tháng (DRAFT, APPROVED, LOCKED)',
        responses: { 200: { description: 'Danh sách kỳ lương' } },
      },
    },
    '/api/payroll/generate': {
      post: {
        tags: ['9. Tiền lương & Thuế TNCN (Payroll & Tax)'],
        summary: 'Chạy engine tính lương tự động 16 cột cho một kỳ lương',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['periodId'],
                properties: {
                  periodId: { type: 'string', example: 'period-uuid' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Tính toán bảng lương hoàn tất' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 10: ASSET MANAGEMENT
    // ----------------------------------------------------
    '/api/assets': {
      get: {
        tags: ['10. Quản lý Tài sản (Asset Management)'],
        summary: 'Lấy danh mục tài sản và trạng thái kho',
        responses: { 200: { description: 'Danh mục tài sản' } },
      },
    },
    '/api/assets/assignments': {
      post: {
        tags: ['10. Quản lý Tài sản (Asset Management)'],
        summary: 'Lập biên bản cấp phát tài sản (BM-01)',
        responses: { 201: { description: 'Cấp phát tài sản thành công' } },
      },
    },
    '/api/assets/quick-return': {
      post: {
        tags: ['10. Quản lý Tài sản (Asset Management)'],
        summary: 'Lập biên bản thu hồi tài sản (BM-02) kèm bồi thường',
        responses: { 200: { description: 'Thu hồi tài sản thành công' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 11: OFFBOARDING
    // ----------------------------------------------------
    '/api/offboarding': {
      get: {
        tags: ['11. Quy trình Thôi việc (Offboarding)'],
        summary: 'Lấy danh sách thủ tục thôi việc và tiến độ 4 bước',
        responses: { 200: { description: 'Danh sách thôi việc' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 12: REPORTS & DASHBOARD
    // ----------------------------------------------------
    '/api/dashboard/stats': {
      get: {
        tags: ['12. Báo cáo & Thống kê (Reports & Dashboard)'],
        summary: 'Lấy số liệu thống kê tổng quan (Admin Dashboard)',
        responses: { 200: { description: 'Số liệu tổng quan' } },
      },
    },
    '/api/reports/headcount': {
      get: {
        tags: ['12. Báo cáo & Thống kê (Reports & Dashboard)'],
        summary: 'Báo cáo cơ cấu nhân sự theo phòng ban, độ tuổi, giới tính',
        responses: { 200: { description: 'Dữ liệu biểu đồ cơ cấu nhân sự' } },
      },
    },

    // ----------------------------------------------------
    // DOMAIN 13: SYSTEM & AUDIT LOGS
    // ----------------------------------------------------
    '/api/settings/parameters': {
      get: {
        tags: ['13. Tham số & Kiểm toán (System & Audit Logs)'],
        summary: 'Lấy danh sách 28 tham số hệ thống động',
        responses: { 200: { description: 'Danh mục tham số hệ thống' } },
      },
    },
    '/api/settings/audit-logs': {
      get: {
        tags: ['13. Tham số & Kiểm toán (System & Audit Logs)'],
        summary: 'Truy vấn nhật ký kiểm toán bất biến (Audit Trail)',
        responses: { 200: { description: 'Danh sách vết kiểm toán' } },
      },
    },
  },
};

/**
 * Đăng ký Swagger UI và các route tài liệu API vào ứng dụng Express
 */
export function setupSwagger(app: Application) {
  const swaggerCustomOptions = {
    customCss: `
      .swagger-ui .topbar { background-color: #1E293B; border-bottom: 2px solid #3B82F6; }
      .swagger-ui .topbar .topbar-wrapper img { content: url('https://img.icons8.com/color/96/human-resources.png'); width: 40px; height: 40px; }
      .swagger-ui .info .title { color: #1E293B; font-weight: 700; }
      .swagger-ui .btn.authorize { background-color: #3B82F6; color: white; border-color: #3B82F6; }
      .swagger-ui .btn.authorize svg { fill: white; }
    `,
    customSiteTitle: 'Enterprise HRM API Documentation (Swagger UI)',
    customfavIcon: 'https://img.icons8.com/color/48/human-resources.png',
  };

  // 1. Phục vụ Swagger UI tại /api-docs và /api/docs
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerCustomOptions));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerCustomOptions));

  // 2. Xuất dữ liệu JSON thô tại /api-docs.json
  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerDocument);
  });
}
