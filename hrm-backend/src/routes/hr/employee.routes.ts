import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue } from '../system/setting.routes';

const router = Router();

// Áp dụng xác thực cho toàn bộ phân hệ quản trị nhân sự Core HR
router.use(authenticateToken);

// Phân quyền cho cán bộ phụ trách nhân sự
const hrOnly = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'HR_STAFF', 'CB_SPECIALIST');

// Helper: Cho phép HR quản trị HOẶC chính nhân sự tự thao tác hồ sơ cá nhân qua ESS (Chống IDOR)
const canManageOrSelf = (req: any, targetEmployeeId: string): boolean => {
  const role = req.user?.role?.toUpperCase();
  if (['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_STAFF', 'CB_SPECIALIST'].includes(role)) {
    return true;
  }
  return req.user?.employeeId === targetEmployeeId;
};

// 0. GET /me: Lấy thông tin cá nhân của người dùng đang đăng nhập (dành cho Cổng ESS)
router.get('/me', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.user?.employeeId;
    if (!employeeId) {
      // Trường hợp tài khoản quản trị hệ thống không gắn với Employee cụ thể
      return res.json({
        id: null,
        fullName: req.user?.username || 'Quản trị viên',
        code: 'ADMIN',
        role: req.user?.role || 'SUPER_ADMIN',
        department: { name: 'Ban Quản Trị Hệ Thống' },
        position: { title: 'Quản trị viên' }
      });
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        department: true,
        position: true,
        contracts: { orderBy: { startDate: 'desc' }, include: { appendices: { orderBy: { effectiveDate: 'desc' } } } },
        relatives: true,
        degrees: true,
        certificates: true
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên tương ứng với tài khoản này.' });
    }

    return res.json(employee);
  } catch (error) {
    console.error('Error in GET /api/employees/me:', error);
    return res.status(500).json({ error: 'Lỗi server khi lấy thông tin cá nhân' });
  }
});

// 1. Get all employees
router.get('/', async (req: Request, res: Response) => {
  try {
    // Tự động chuyển các hợp đồng đã qua endDate sang EXPIRED
    await prisma.contract.updateMany({
      where: {
        status: 'ACTIVE',
        endDate: {
          lt: new Date()
        }
      },
      data: {
        status: 'EXPIRED'
      }
    });

    const userRole = (req as any).user?.role?.toUpperCase();
    const userEmpId = (req as any).user?.employeeId;

    const employees = await prisma.employee.findMany({
      where: userRole === 'EMPLOYEE' && userEmpId ? { id: userEmpId } : undefined,
      include: {
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true } },
        contracts: { orderBy: { startDate: 'desc' }, include: { appendices: { orderBy: { effectiveDate: 'desc' } } } }
      },
      orderBy: { joinDate: 'desc' }
    });
    res.json(employees);
  } catch (error) {
    console.error('Error in GET /api/employees:', error);
    res.status(500).json({ error: 'Lỗi khi lấy danh sách nhân viên' });
  }
});

// 1.5 Get employment history
router.get('/history', async (req: Request, res: Response) => {
  try {
    const history = await prisma.employmentHistory.findMany({
      include: {
        employee: true,
        department: true,
        position: true
      },
      orderBy: { effectiveDate: 'desc' }
    });
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy lịch sử việc làm' });
  }
});

// 2. Add employee (HR Only + Quota Check + Input Validation + Comprehensive Fields)
router.post('/', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { 
      code, fullName, cccd, cccdIssueDate, cccdIssuePlace, cccdExpiryDate,
      birthPlace, hometown, ethnicity, religion, dataConsent, dataConsentDate,
      email, phone, gender, dateOfBirth, address, permanentAddress, temporaryAddress, currentAddress,
      nationality, maritalStatus, taxCode, bankName, bankBranch, bankAccount, bankAccountHolder,
      socialInsurance, healthInsurance, emergencyContactName, emergencyContactPhone, emergencyContactRelation,
      emergencyContacts, highestEducation, workExperience, attachedFiles,
      status, managementRole, managerId, workLocation, employmentType,
      probationStartDate, probationEndDate, officialJoinDate, resignationDate, resignationReason,
      joinDate, departmentId, positionId 
    } = req.body;
    const effectiveSocialInsurance = socialInsurance !== undefined ? socialInsurance : req.body.socialInsuranceNo;
    
    if (!code?.trim() || !fullName?.trim() || !joinDate) {
      return res.status(400).json({ error: 'Mã nhân viên, Họ và tên và Ngày vào làm không được để trống.' });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const cleanCccd = cccd ? String(cccd).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPhone = phone ? String(phone).trim() : null;
    const cleanTaxCode = taxCode ? String(taxCode).trim() : null;

    if (cleanCccd && !/^\d{9}(\d{3})?$/.test(cleanCccd)) {
      return res.status(400).json({ error: 'Số CCCD không hợp lệ (yêu cầu 9 hoặc 12 chữ số).' });
    }

    // Kiểm tra định biên phòng ban
    if (departmentId) {
      const dept = await prisma.department.findUnique({
        where: { id: departmentId },
        include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
      });
      if (dept && dept.quota && dept._count.employees >= dept.quota) {
        return res.status(400).json({
          error: `Phòng ban "${dept.name}" đã đủ định biên nhân sự (${dept._count.employees}/${dept.quota}). Không thể tuyển thêm!`
        });
      }
    }

    // Kiểm tra trùng lặp đa trường (Code, CCCD, Email, Phone, MST)
    const orConditions: any[] = [{ code: cleanCode }];
    if (cleanCccd) orConditions.push({ cccd: cleanCccd });
    if (cleanEmail) orConditions.push({ email: cleanEmail });
    if (cleanPhone) orConditions.push({ phone: cleanPhone });
    if (cleanTaxCode) orConditions.push({ taxCode: cleanTaxCode });

    const existing = await prisma.employee.findFirst({
      where: { OR: orConditions }
    });

    if (existing) {
      if (existing.code === cleanCode) return res.status(400).json({ error: 'Mã nhân viên đã tồn tại trong hệ thống.' });
      if (cleanCccd && existing.cccd === cleanCccd) return res.status(400).json({ error: 'Số CCCD đã tồn tại trong hệ thống.' });
      if (cleanEmail && existing.email === cleanEmail) return res.status(400).json({ error: 'Địa chỉ Email đã tồn tại trong hệ thống.' });
      if (cleanPhone && existing.phone === cleanPhone) return res.status(400).json({ error: 'Số điện thoại đã tồn tại trong hệ thống.' });
      if (cleanTaxCode && existing.taxCode === cleanTaxCode) return res.status(400).json({ error: 'Mã số thuế đã tồn tại trong hệ thống.' });
    }

    const newEmployee = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.create({
        data: {
          code: cleanCode,
          fullName: String(fullName).trim(),
          cccd: cleanCccd,
          cccdIssueDate: cccdIssueDate ? new Date(cccdIssueDate) : null,
          cccdIssuePlace: cccdIssuePlace ? String(cccdIssuePlace).trim() : null,
          cccdExpiryDate: cccdExpiryDate ? new Date(cccdExpiryDate) : null,
          birthPlace: birthPlace ? String(birthPlace).trim() : null,
          hometown: hometown ? String(hometown).trim() : null,
          ethnicity: ethnicity ? String(ethnicity).trim() : null,
          religion: religion ? String(religion).trim() : null,
          dataConsent: dataConsent !== undefined ? Boolean(dataConsent) : true,
          dataConsentDate: dataConsentDate ? new Date(dataConsentDate) : new Date(),

          email: cleanEmail,
          phone: cleanPhone,
          gender: gender || null,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          address: permanentAddress || address || null,
          permanentAddress: permanentAddress ? String(permanentAddress).trim() : (address || null),
          temporaryAddress: temporaryAddress ? String(temporaryAddress).trim() : null,
          currentAddress: currentAddress ? String(currentAddress).trim() : null,
          nationality: nationality ? String(nationality).trim() : 'Việt Nam',
          maritalStatus: maritalStatus || null,
          taxCode: cleanTaxCode,
          bankName: bankName ? String(bankName).trim() : null,
          bankBranch: bankBranch ? String(bankBranch).trim() : null,
          bankAccount: bankAccount ? String(bankAccount).trim() : null,
          bankAccountHolder: bankAccountHolder ? String(bankAccountHolder).trim() : null,
          socialInsurance: (socialInsurance || req.body.socialInsuranceNo) ? String(socialInsurance || req.body.socialInsuranceNo).trim() : null,
          healthInsurance: healthInsurance ? String(healthInsurance).trim() : null,
          emergencyContactName: emergencyContactName ? String(emergencyContactName).trim() : null,
          emergencyContactPhone: emergencyContactPhone ? String(emergencyContactPhone).trim() : null,
          emergencyContactRelation: emergencyContactRelation ? String(emergencyContactRelation).trim() : null,
          emergencyContacts: emergencyContacts ? (typeof emergencyContacts === 'string' ? emergencyContacts : JSON.stringify(emergencyContacts)) : null,
          
          highestEducation: highestEducation || null,
          workExperience: workExperience ? (typeof workExperience === 'string' ? workExperience : JSON.stringify(workExperience)) : null,
          attachedFiles: attachedFiles ? (typeof attachedFiles === 'string' ? attachedFiles : JSON.stringify(attachedFiles)) : null,
          
          status: status || 'ACTIVE',
          managementRole: managementRole || 'STAFF',
          managerId: managerId || null,
          workLocation: workLocation || 'Trụ sở chính',
          employmentType: employmentType || 'FULL_TIME',
          probationStartDate: probationStartDate ? new Date(probationStartDate) : null,
          probationEndDate: probationEndDate ? new Date(probationEndDate) : null,
          officialJoinDate: officialJoinDate ? new Date(officialJoinDate) : null,
          resignationDate: resignationDate ? new Date(resignationDate) : null,
          resignationReason: resignationReason ? String(resignationReason).trim() : null,
          
          joinDate: new Date(joinDate),
          departmentId: departmentId || null,
          positionId: positionId || null
        }
      });
      
      await tx.employmentHistory.create({
        data: {
          employeeId: emp.id,
          departmentId: departmentId || null,
          positionId: positionId || null,
          changeReason: 'Tuyển mới (New Hire)'
        }
      });
      
      return emp;
    });

    await createAuditLog({
      action: 'CREATE_EMPLOYEE',
      tableName: 'Employee',
      recordId: newEmployee.id,
      accountId: (req as any).user?.accountId,
      details: `Thêm mới hồ sơ nhân sự ${newEmployee.fullName} (${newEmployee.code})`
    });
    
    return res.status(201).json(newEmployee);
  } catch (error: any) {
    console.error('Error adding employee:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Mã nhân viên, CCCD, Email, SĐT hoặc MST đã tồn tại.' });
    }
    return res.status(500).json({ error: 'Lỗi khi thêm nhân viên' });
  }
});

// 2.0 Bulk Import Employees (Nhập khẩu hàng loạt nhân sự từ Excel)
router.post('/bulk-import', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { employees } = req.body;
    if (!Array.isArray(employees) || employees.length === 0) {
      return res.status(400).json({ error: 'Danh sách nhân sự không hợp lệ hoặc rỗng.' });
    }

    // Lấy toàn bộ phòng ban và chức vụ để ánh xạ thông minh
    const [departments, positions, existingEmps] = await Promise.all([
      prisma.department.findMany({ select: { id: true, code: true, name: true } }),
      prisma.position.findMany({ select: { id: true, title: true } }),
      prisma.employee.findMany({ select: { code: true, cccd: true, phone: true, email: true } })
    ]);

    const existingCodes = new Set(existingEmps.map(e => e.code?.toLowerCase()));
    const existingCccds = new Set(existingEmps.map(e => e.cccd).filter(Boolean));
    const existingEmails = new Set(existingEmps.map(e => e.email?.toLowerCase()).filter(Boolean));

    // Tính toán số thứ tự mã NV lớn nhất hiện có (ví dụ NV007, NV028 -> max = 28)
    let maxCodeNum = 0;
    existingEmps.forEach(e => {
      const m = String(e.code || '').match(/^NV(\d+)$/i);
      if (m) {
        const num = parseInt(m[1], 10);
        if (num > maxCodeNum) maxCodeNum = num;
      }
    });

    const results = {
      total: employees.length,
      successCount: 0,
      skippedCount: 0,
      errors: [] as string[]
    };

    for (let i = 0; i < employees.length; i++) {
      const row = employees[i];
      let code = String(row.code || '').trim().toUpperCase();
      const fullName = String(row.fullName || '').trim();

      if (!fullName) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Thiếu họ và tên nhân viên.`);
        continue;
      }

      // Tự động sinh mã tăng dần nếu người dùng để trống
      if (!code) {
        maxCodeNum++;
        code = `NV${String(maxCodeNum).padStart(3, '0')}`;
        // Nếu chẳng may mã tự sinh trùng với mã khác thì tăng tiếp
        while (existingCodes.has(code.toLowerCase())) {
          maxCodeNum++;
          code = `NV${String(maxCodeNum).padStart(3, '0')}`;
        }
      } else {
        if (existingCodes.has(code.toLowerCase())) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1}: Mã nhân viên "${code}" đã tồn tại.`);
          continue;
        }
      }

      const cccd = row.cccd ? String(row.cccd).trim() : null;
      if (cccd && !/^\d{9}(\d{3})?$/.test(cccd)) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Số CCCD "${cccd}" không hợp lệ (9 hoặc 12 chữ số).`);
        continue;
      }
      if (cccd && existingCccds.has(cccd)) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Số CCCD "${cccd}" đã tồn tại.`);
        continue;
      }

      const cleanImportEmail = row.email ? String(row.email).trim().toLowerCase() : null;
      if (cleanImportEmail && existingEmails.has(cleanImportEmail)) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Email "${cleanImportEmail}" đã tồn tại.`);
        continue;
      }

      // Ánh xạ Phòng ban
      let departmentId = row.departmentId || null;
      if (!departmentId && row.departmentName) {
        const foundDept = departments.find(d => 
          d.name.toLowerCase() === String(row.departmentName).toLowerCase().trim() || 
          d.code.toLowerCase() === String(row.departmentName).toLowerCase().trim()
        );
        if (foundDept) departmentId = foundDept.id;
      }

      // Ánh xạ Chức vụ
      let positionId = row.positionId || null;
      if (!positionId && row.positionTitle) {
        const foundPos = positions.find(p => p.title.toLowerCase() === String(row.positionTitle).toLowerCase().trim());
        if (foundPos) positionId = foundPos.id;
      }

      // Format ngày tháng
      const parseDate = (val: any) => {
        if (!val) return null;
        if (typeof val === 'string' && val.includes('/')) {
          const parts = val.split('/');
          if (parts.length === 3) {
            const pDay = parts[0].padStart(2, '0');
            const pMonth = parts[1].padStart(2, '0');
            const parsed = new Date(`${parts[2]}-${pMonth}-${pDay}`);
            return isNaN(parsed.getTime()) ? null : parsed;
          }
        }
        const d = new Date(val);
        return isNaN(d.getTime()) ? null : d;
      };

      const joinDate = parseDate(row.joinDate) || new Date();
      const dateOfBirth = parseDate(row.dateOfBirth);

      try {
        const createdEmp = await prisma.$transaction(async (tx) => {
          const empCreated = await tx.employee.create({
            data: {
              code,
              fullName,
              phone: row.phone ? String(row.phone).trim() : null,
              email: cleanImportEmail,
              cccd,
              gender: row.gender === 'Nữ' || row.gender === 'FEMALE' ? 'FEMALE' : 'MALE',
              dateOfBirth,
              address: row.address || row.permanentAddress || null,
              permanentAddress: row.permanentAddress || row.address || null,
              bankAccount: row.bankAccount ? String(row.bankAccount).trim() : null,
              bankName: row.bankName ? String(row.bankName).trim() : null,
              taxCode: row.taxCode ? String(row.taxCode).trim() : null,
              socialInsurance: row.socialInsurance ? String(row.socialInsurance).trim() : null,
              joinDate,
              status: row.status === 'PROBATION' ? 'PROBATION' : 'ACTIVE',
              departmentId,
              positionId
            }
          });
          await tx.employmentHistory.create({
            data: {
              employeeId: empCreated.id,
              departmentId,
              positionId,
              changeReason: 'Tuyển mới (Import Excel)',
              effectiveDate: joinDate
            }
          });
          return empCreated;
        });

        existingCodes.add(code.toLowerCase());
        if (cccd) existingCccds.add(cccd);
        if (cleanImportEmail) existingEmails.add(cleanImportEmail);
        results.successCount++;
      } catch (err: any) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${fullName}): ${err.message || 'Lỗi lưu dữ liệu'}`);
      }
    }

    if (results.successCount > 0) {
      await createAuditLog({
        action: 'IMPORT_EMPLOYEE',
        tableName: 'Employee',
        recordId: 'BULK_IMPORT',
        accountId: (req as any).user?.accountId,
        details: `Import hàng loạt ${results.successCount}/${results.total} hồ sơ nhân sự từ Excel`
      });
    }

    return res.status(200).json({
      message: `Đã nạp thành công ${results.successCount}/${results.total} nhân sự.`,
      ...results
    });
  } catch (error: any) {
    console.error('Error in bulk import employees:', error);
    return res.status(500).json({ error: 'Lỗi server khi nạp dữ liệu hàng loạt' });
  }
});

// 2.1 Get all pending profile change requests across all employees (HR Only)
router.get('/change-requests/pending', hrOnly, async (req: Request, res: Response) => {
  try {
    const requests = await prisma.profileChangeRequest.findMany({
      where: { status: 'PENDING' },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            fullName: true,
            email: true,
            phone: true,
            department: { select: { name: true } },
            position: { select: { title: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(requests);
  } catch (error) {
    console.error('Error fetching pending change requests:', error);
    res.status(500).json({ error: 'Lỗi khi lấy danh sách yêu cầu chờ duyệt' });
  }
});

// 2.2 Approve a profile change request (HR Only)
router.put('/change-requests/:requestId/approve', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { requestId } = req.params;
    const request = await prisma.profileChangeRequest.findUnique({
      where: { id: requestId },
      include: { employee: true }
    });

    if (!request) {
      return res.status(404).json({ error: 'Không tìm thấy yêu cầu thay đổi hồ sơ.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({ error: `Yêu cầu này đã được xử lý trước đó (${request.status}).` });
    }

    const proposed = JSON.parse(request.proposedData || '{}');
    const reviewerName = req.user?.fullName || req.user?.username || 'Cán bộ Nhân sự';

    // Whitelist các trường nhạy cảm hợp lệ & kiểm tra ngày / trùng lặp CCCD, MST
    const allowedSensitive = [
      'fullName', 'gender', 'dateOfBirth', 'nationality', 'ethnicity', 'religion',
      'birthPlace', 'hometown', 'maritalStatus', 'permanentAddress',
      'cccd', 'cccdIssueDate', 'cccdExpiryDate', 'cccdIssuePlace',
      'highestEducation', 'bankName', 'bankBranch', 'bankAccount',
      'bankAccountHolder', 'taxCode', 'socialInsurance', 'healthInsurance'
    ];
    const updatePayload: any = {};
    for (const key of allowedSensitive) {
      if (proposed[key] !== undefined) {
        updatePayload[key] = proposed[key];
      }
    }
    if (updatePayload.cccd) {
      const cleanCccd = String(updatePayload.cccd).trim();
      if (!/^\d{9}(\d{3})?$/.test(cleanCccd)) {
        return res.status(400).json({ error: 'Số CCCD đề xuất không hợp lệ (yêu cầu 9 hoặc 12 chữ số).' });
      }
      const dup = await prisma.employee.findFirst({ where: { cccd: cleanCccd, id: { not: request.employeeId } } });
      if (dup) {
        return res.status(400).json({ error: `Số CCCD ${cleanCccd} đã tồn tại ở hồ sơ nhân sự khác.` });
      }
      updatePayload.cccd = cleanCccd;
    }
    for (const dateField of ['dateOfBirth', 'cccdIssueDate', 'cccdExpiryDate']) {
      if (updatePayload[dateField]) {
        const d = new Date(updatePayload[dateField]);
        if (isNaN(d.getTime())) {
          return res.status(400).json({ error: `Trường ngày ${dateField} không hợp lệ.` });
        }
        updatePayload[dateField] = d;
      }
    }

    // Cập nhật dữ liệu vào Employee và chuyển trạng thái Request sang APPROVED
    await prisma.$transaction([
      prisma.employee.update({
        where: { id: request.employeeId },
        data: updatePayload
      }),
      prisma.profileChangeRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPROVED',
          reviewedBy: reviewerName,
          reviewedAt: new Date()
        }
      })
    ]);

    await createAuditLog({
      action: 'APPROVE_PROFILE_CHANGE',
      tableName: 'Employee',
      recordId: request.employeeId,
      accountId: req.user?.accountId,
      details: `Phê duyệt yêu cầu chỉnh sửa hồ sơ cho nhân sự ${request.employee?.fullName || request.employeeId}`
    });

    return res.json({
      success: true,
      message: 'Đã phê duyệt và cập nhật thành công các thông tin vào hồ sơ nhân viên!'
    });
  } catch (error) {
    console.error('Error approving change request:', error);
    return res.status(500).json({ error: 'Lỗi khi phê duyệt yêu cầu thay đổi' });
  }
});

// 2.3 Reject a profile change request (HR Only)
router.put('/change-requests/:requestId/reject', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { requestId } = req.params;
    const { rejectReason } = req.body;
    const reviewerName = req.user?.fullName || req.user?.username || 'Cán bộ Nhân sự';

    const request = await prisma.profileChangeRequest.findUnique({
      where: { id: requestId }
    });

    if (!request) {
      return res.status(404).json({ error: 'Không tìm thấy yêu cầu thay đổi hồ sơ.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({ error: `Yêu cầu này đã được xử lý trước đó (${request.status}).` });
    }

    await prisma.profileChangeRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        rejectReason: rejectReason || 'Thông tin chưa chính xác hoặc thiếu tài liệu minh chứng.',
        reviewedBy: reviewerName,
        reviewedAt: new Date()
      }
    });

    await createAuditLog({
      action: 'REJECT_PROFILE_CHANGE',
      tableName: 'Employee',
      recordId: request.employeeId,
      accountId: req.user?.accountId,
      details: `Từ chối yêu cầu chỉnh sửa hồ sơ (${rejectReason || 'Thông tin chưa chính xác'})`
    });

    return res.json({
      success: true,
      message: 'Đã từ chối yêu cầu thay đổi hồ sơ của nhân viên.'
    });
  } catch (error) {
    console.error('Error rejecting change request:', error);
    return res.status(500).json({ error: 'Lỗi khi từ chối yêu cầu thay đổi' });
  }
});

// 2.4 Get change requests for a specific employee
router.get('/:id/change-requests', async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    if (!canManageOrSelf(req, id)) {
      return res.status(403).json({ error: 'Không có quyền xem yêu cầu này.' });
    }

    const requests = await prisma.profileChangeRequest.findMany({
      where: { employeeId: id },
      orderBy: { createdAt: 'desc' }
    });
    res.json(requests);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy lịch sử yêu cầu của nhân viên' });
  }
});

// 2.5 Get employee details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    
    // Tự động chuyển các hợp đồng đã qua endDate sang EXPIRED
    await prisma.contract.updateMany({
      where: {
        employeeId: id,
        status: 'ACTIVE',
        endDate: {
          lt: new Date()
        }
      },
      data: {
        status: 'EXPIRED'
      }
    });

    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true, position: { select: { title: true } } } },
        contracts: { orderBy: { startDate: 'desc' }, include: { appendices: { orderBy: { effectiveDate: 'desc' } } } },
        account: {
          select: {
            id: true,
            username: true,
            isActive: true,
            mustChangePassword: true,
            role: { select: { name: true } }
          }
        },
        relatives: true,
        degrees: true,
        certificates: true,
        assetAssignments: {
          include: { asset: true },
          orderBy: { assignedDate: 'desc' }
        },
        decisions: {
          include: {
            newDepartment: { select: { name: true } },
            newPosition: { select: { title: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        employmentHistories: {
          include: { department: true, position: true },
          orderBy: { effectiveDate: 'desc' }
        },
        profileChangeRequests: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });
    if (!employee) return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    res.json(employee);
  } catch (error) {
    console.error('Error in GET /api/employees/:id:', error);
    res.status(500).json({ error: 'Lỗi khi lấy thông tin nhân viên' });
  }
});

// 3. Update employee (HR Full Update OR Employee Self-Service Personal Update with Approval Workflow)
router.put('/:id', async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    if (!canManageOrSelf(req, id)) {
      return res.status(403).json({ error: 'Bạn không có quyền chỉnh sửa hồ sơ nhân sự này.' });
    }

    const userRole = req.user?.role?.toUpperCase();
    const isHR = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_STAFF', 'CB_SPECIALIST'].includes(userRole);
    const { 
      code, fullName, cccd, cccdIssueDate, cccdIssuePlace, cccdExpiryDate,
      birthPlace, hometown, ethnicity, religion, dataConsent, dataConsentDate,
      email, personalEmail, phone, gender, dateOfBirth, address, permanentAddress, temporaryAddress, currentAddress,
      nationality, maritalStatus, taxCode, bankName, bankBranch, bankAccount, bankAccountHolder,
      socialInsurance, healthInsurance, emergencyContactName, emergencyContactPhone, emergencyContactRelation,
      emergencyContacts, highestEducation, workExperience, attachedFiles,
      status, managementRole, managerId, workLocation, employmentType,
      probationStartDate, probationEndDate, officialJoinDate, resignationDate, resignationReason,
      joinDate, departmentId, positionId 
    } = req.body;
    const effectiveSocialInsurance = socialInsurance !== undefined ? socialInsurance : req.body.socialInsuranceNo;
    
    const cleanCode = code ? String(code).trim().toUpperCase() : undefined;
    const cleanCccd = cccd ? String(cccd).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPersonalEmail = personalEmail ? String(personalEmail).trim().toLowerCase() : null;
    const cleanPhone = phone ? String(phone).trim() : null;
    const cleanTaxCode = taxCode ? String(taxCode).trim() : null;

    if (cleanCccd && !/^\d{9}(\d{3})?$/.test(cleanCccd)) {
      return res.status(400).json({ error: 'Số CCCD không hợp lệ (yêu cầu 9 hoặc 12 chữ số).' });
    }

    // NẾU LÀ NHÂN VIÊN TỰ SỬA QUA CỔNG ESS:
    if (!isHR) {
      const currentEmp = await prisma.employee.findUnique({ where: { id } });
      if (!currentEmp) return res.status(404).json({ error: 'Không tìm thấy nhân viên' });

      // 🟢 1. Các trường tự sửa trực tiếp có hiệu lực ngay
      const immediateUpdate: any = {};
      if (phone !== undefined) immediateUpdate.phone = cleanPhone;
      if (personalEmail !== undefined) immediateUpdate.personalEmail = cleanPersonalEmail;
      if (currentAddress !== undefined || temporaryAddress !== undefined) {
        const cleanCurrentAddr = (currentAddress !== undefined ? currentAddress : temporaryAddress)?.trim() || null;
        immediateUpdate.currentAddress = cleanCurrentAddr;
        immediateUpdate.temporaryAddress = cleanCurrentAddr;
      }
      if (emergencyContactName !== undefined) immediateUpdate.emergencyContactName = emergencyContactName?.trim() || null;
      if (emergencyContactPhone !== undefined) immediateUpdate.emergencyContactPhone = emergencyContactPhone?.trim() || null;
      if (emergencyContactRelation !== undefined) immediateUpdate.emergencyContactRelation = emergencyContactRelation?.trim() || null;
      if (workExperience !== undefined) {
        immediateUpdate.workExperience = workExperience
          ? (typeof workExperience === 'string' ? workExperience.trim() || null : JSON.stringify(workExperience))
          : null;
      }
      if (attachedFiles !== undefined) {
        immediateUpdate.attachedFiles = attachedFiles
          ? (typeof attachedFiles === 'string' ? attachedFiles : JSON.stringify(attachedFiles))
          : null;
      }

      // 🟡 2. Các trường nhạy cảm cần HR phê duyệt
      const sensitiveFields = [
        'fullName', 'gender', 'dateOfBirth', 'nationality', 'ethnicity', 'religion',
        'birthPlace', 'hometown', 'maritalStatus', 'permanentAddress',
        'cccd', 'cccdIssueDate', 'cccdExpiryDate', 'cccdIssuePlace',
        'highestEducation', 'bankName', 'bankBranch', 'bankAccount',
        'bankAccountHolder', 'taxCode', 'socialInsurance', 'healthInsurance'
      ];

      const proposedChanges: any = {};
      for (const field of sensitiveFields) {
        if (req.body[field] !== undefined) {
          const newVal = req.body[field];
          const oldVal = (currentEmp as any)[field];

          if (['dateOfBirth', 'cccdIssueDate', 'cccdExpiryDate'].includes(field)) {
            const oldStr = oldVal ? new Date(oldVal).toISOString().split('T')[0] : '';
            const newStr = newVal ? new Date(newVal).toISOString().split('T')[0] : '';
            if (oldStr !== newStr && newStr) {
              proposedChanges[field] = newStr;
            }
          } else {
            const oldStr = String(oldVal || '').trim();
            const newStr = String(newVal || '').trim();
            if (oldStr !== newStr && newStr) {
              proposedChanges[field] = newStr;
            }
          }
        }
      }

      // Cập nhật các trường immediate
      const updated = await prisma.employee.update({
        where: { id },
        data: immediateUpdate,
        include: { department: true, position: true }
      });

      // Tạo ProfileChangeRequest nếu có thay đổi nhạy cảm
      let createdRequest = null;
      if (Object.keys(proposedChanges).length > 0) {
        // Hủy các request PENDING cũ cùng loại nếu có
        await prisma.profileChangeRequest.updateMany({
          where: { employeeId: id, status: 'PENDING' },
          data: { status: 'REJECTED', rejectReason: 'Được thay thế bởi yêu cầu cập nhật mới hơn.' }
        });

        createdRequest = await prisma.profileChangeRequest.create({
          data: {
            employeeId: id,
            requestType: 'PROFILE_UPDATE',
            proposedData: JSON.stringify(proposedChanges),
            note: req.body.requestNote || 'Đề xuất cập nhật hồ sơ cá nhân qua Cổng tự phục vụ',
            attachmentUrl: req.body.attachmentUrl || null,
            status: 'PENDING'
          }
        });
      }

      return res.json({
        success: true,
        hasPendingApproval: createdRequest !== null,
        message: createdRequest 
          ? 'Thông tin liên hệ cơ bản đã được cập nhật. Các thông tin định danh & tài chính (CCCD, Ngân hàng, MST, BHXH...) đã gửi đến Ban Nhân sự chờ phê duyệt!'
          : 'Hồ sơ cá nhân đã được cập nhật thành công!',
        employee: updated,
        changeRequest: createdRequest
      });
    }

    // NẾU LÀ ADMIN / HR QUẢN TRỊ: Cập nhật trực tiếp toàn quyền
    const existingEmp = await prisma.employee.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existingEmp) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    }
    if (status && status !== existingEmp.status && (status === 'RESIGNED' || existingEmp.status === 'RESIGNED')) {
      return res.status(400).json({
        error: 'Không thể đổi trực tiếp trạng thái RESIGNED qua chỉnh sửa hồ sơ. Vui lòng dùng quy trình Thôi việc & Bàn giao (BM-02).'
      });
    }

    const orConditions: any[] = [];
    if (cleanCode) orConditions.push({ code: cleanCode });
    if (cleanCccd) orConditions.push({ cccd: cleanCccd });
    if (cleanEmail) orConditions.push({ email: cleanEmail });
    if (cleanPhone) orConditions.push({ phone: cleanPhone });
    if (cleanTaxCode) orConditions.push({ taxCode: cleanTaxCode });

    if (orConditions.length > 0) {
      const existing = await prisma.employee.findFirst({
        where: {
          OR: orConditions,
          NOT: { id }
        }
      });

      if (existing) {
        if (cleanCode && existing.code === cleanCode) return res.status(400).json({ error: 'Mã nhân viên đã tồn tại ở hồ sơ khác.' });
        if (cleanCccd && existing.cccd === cleanCccd) return res.status(400).json({ error: 'Số CCCD đã tồn tại ở hồ sơ khác.' });
        if (cleanEmail && existing.email === cleanEmail) return res.status(400).json({ error: 'Email đã tồn tại ở hồ sơ khác.' });
        if (cleanPhone && existing.phone === cleanPhone) return res.status(400).json({ error: 'Số điện thoại đã tồn tại ở hồ sơ khác.' });
        if (cleanTaxCode && existing.taxCode === cleanTaxCode) return res.status(400).json({ error: 'Mã số thuế đã tồn tại ở hồ sơ khác.' });
      }
    }

    const parseOptDate = (val: any): Date | null => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    };

    const updatedEmployee = await prisma.employee.update({
      where: { id },
      data: {
        ...(cleanCode && { code: cleanCode }),
        ...(fullName !== undefined && fullName && { fullName: String(fullName).trim() }),
        ...(cccd !== undefined && { cccd: cleanCccd }),
        ...(cccdIssueDate !== undefined && { cccdIssueDate: parseOptDate(cccdIssueDate) }),
        ...(cccdIssuePlace !== undefined && { cccdIssuePlace: cccdIssuePlace ? String(cccdIssuePlace).trim() : null }),
        ...(cccdExpiryDate !== undefined && { cccdExpiryDate: parseOptDate(cccdExpiryDate) }),
        ...(birthPlace !== undefined && { birthPlace: birthPlace ? String(birthPlace).trim() : null }),
        ...(hometown !== undefined && { hometown: hometown ? String(hometown).trim() : null }),
        ...(ethnicity !== undefined && { ethnicity: ethnicity ? String(ethnicity).trim() : null }),
        ...(religion !== undefined && { religion: religion ? String(religion).trim() : null }),
        ...(dataConsent !== undefined && { dataConsent: Boolean(dataConsent) }),
        ...(dataConsentDate !== undefined && { dataConsentDate: parseOptDate(dataConsentDate) }),

        ...(email !== undefined && { email: cleanEmail }),
        ...(personalEmail !== undefined && { personalEmail: cleanPersonalEmail }),
        ...(phone !== undefined && { phone: cleanPhone }),
        ...(gender !== undefined && { gender: gender || null }),
        ...(dateOfBirth !== undefined && { dateOfBirth: parseOptDate(dateOfBirth) }),
        ...(permanentAddress !== undefined || address !== undefined
          ? {
              address: (permanentAddress || address) ? String(permanentAddress || address).trim() : null,
              permanentAddress: permanentAddress ? String(permanentAddress).trim() : (address ? String(address).trim() : null)
            }
          : {}),
        ...(temporaryAddress !== undefined && { temporaryAddress: temporaryAddress ? String(temporaryAddress).trim() : null }),
        ...(currentAddress !== undefined && { currentAddress: currentAddress ? String(currentAddress).trim() : null }),
        ...(nationality !== undefined && { nationality: nationality ? String(nationality).trim() : null }),
        ...(maritalStatus !== undefined && { maritalStatus: maritalStatus || null }),
        ...(taxCode !== undefined && { taxCode: cleanTaxCode }),
        ...(bankName !== undefined && { bankName: bankName ? String(bankName).trim() : null }),
        ...(bankBranch !== undefined && { bankBranch: bankBranch ? String(bankBranch).trim() : null }),
        ...(bankAccount !== undefined && { bankAccount: bankAccount ? String(bankAccount).trim() : null }),
        ...(bankAccountHolder !== undefined && { bankAccountHolder: bankAccountHolder ? String(bankAccountHolder).trim() : null }),
        ...(effectiveSocialInsurance !== undefined && {
          socialInsurance: effectiveSocialInsurance ? String(effectiveSocialInsurance).trim() : null
        }),
        ...(healthInsurance !== undefined && { healthInsurance: healthInsurance ? String(healthInsurance).trim() : null }),
        ...(emergencyContactName !== undefined && { emergencyContactName: emergencyContactName ? String(emergencyContactName).trim() : null }),
        ...(emergencyContactPhone !== undefined && { emergencyContactPhone: emergencyContactPhone ? String(emergencyContactPhone).trim() : null }),
        ...(emergencyContactRelation !== undefined && { emergencyContactRelation: emergencyContactRelation ? String(emergencyContactRelation).trim() : null }),
        ...(emergencyContacts !== undefined && { 
          emergencyContacts: emergencyContacts ? (typeof emergencyContacts === 'string' ? emergencyContacts : JSON.stringify(emergencyContacts)) : null 
        }),
        
        ...(highestEducation !== undefined && { highestEducation: highestEducation || null }),
        ...(workExperience !== undefined && { 
          workExperience: workExperience ? (typeof workExperience === 'string' ? workExperience : JSON.stringify(workExperience)) : null 
        }),
        ...(attachedFiles !== undefined && { 
          attachedFiles: attachedFiles ? (typeof attachedFiles === 'string' ? attachedFiles : JSON.stringify(attachedFiles)) : null 
        }),
        
        ...(isHR && {
          ...(status && status !== existingEmp.status && { status }),
          ...(managementRole !== undefined && { managementRole: managementRole || null }),
          ...(managerId !== undefined && { managerId: managerId || null }),
          ...(workLocation !== undefined && { workLocation: workLocation || null }),
          ...(employmentType !== undefined && { employmentType: employmentType || null }),
          ...(probationStartDate !== undefined && { probationStartDate: parseOptDate(probationStartDate) }),
          ...(probationEndDate !== undefined && { probationEndDate: parseOptDate(probationEndDate) }),
          ...(officialJoinDate !== undefined && { officialJoinDate: parseOptDate(officialJoinDate) }),
          ...(resignationDate !== undefined && { resignationDate: parseOptDate(resignationDate) }),
          ...(resignationReason !== undefined && { resignationReason: resignationReason ? String(resignationReason).trim() : null }),
          ...(joinDate && { joinDate: parseOptDate(joinDate) || undefined }),
          ...(departmentId !== undefined && { departmentId: departmentId || null }),
          ...(positionId !== undefined && { positionId: positionId || null })
        })
      },
      include: {
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true, position: { select: { title: true } } } }
      }
    });
    await createAuditLog({
      action: 'UPDATE_EMPLOYEE',
      tableName: 'Employee',
      recordId: updatedEmployee.id,
      accountId: req.user?.accountId,
      details: `Cập nhật thông tin hồ sơ nhân sự ${updatedEmployee.fullName} (${updatedEmployee.code})`
    });

    return res.json(updatedEmployee);
  } catch (error) {
    console.error('Error updating employee:', error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật nhân viên' });
  }
});

// 4. Delete employee (HR Only + Delete Constraint BR-CHR-01-03)
router.delete('/:id', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;

    const emp = await prisma.employee.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            contracts: true,
            attendances: true,
            leaveRequests: true,
            otRequests: true,
            payslips: true
          }
        }
      }
    });

    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên để xóa.' });
    }

    const counts = emp._count;
    if (counts.contracts > 0 || counts.attendances > 0 || counts.leaveRequests > 0 || counts.otRequests > 0 || counts.payslips > 0) {
      return res.status(400).json({
        error: 'Không thể xóa hồ sơ nhân viên đã phát sinh dữ liệu giao dịch (Hợp đồng, Chấm công, Nghỉ phép hoặc Bảng lương). Hãy thực hiện thủ tục Thôi việc (Offboarding) để bảo lưu dữ liệu theo luật lao động!'
      });
    }

    const activeAssets = await prisma.assetAssignment.count({ where: { employeeId: id } });
    if (activeAssets > 0) {
      return res.status(400).json({ error: 'Không thể xóa nhân viên đang có dữ liệu tài sản/thiết bị chưa giải quyết.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.employmentHistory.deleteMany({ where: { employeeId: id } });
      await tx.relative.deleteMany({ where: { employeeId: id } });
      await tx.degree.deleteMany({ where: { employeeId: id } });
      await tx.certificate.deleteMany({ where: { employeeId: id } });
      await tx.onboardingTask.deleteMany({ where: { employeeId: id } });
      await tx.account.deleteMany({ where: { employeeId: id } });
      await tx.employee.delete({ where: { id } });
    });

    await createAuditLog({
      action: 'DELETE_EMPLOYEE',
      tableName: 'Employee',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Xóa hồ sơ nhân sự ${emp.fullName} (${emp.code})`
    });

    return res.json({ message: 'Xóa nhân viên thành công' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    return res.status(500).json({ error: 'Lỗi khi xóa nhân viên' });
  }
});

// 5. Terminate employee (Thôi việc / Nghỉ việc - HR Only)
router.post('/:id/terminate', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { lastWorkingDate, terminationReason, note } = req.body;
    
    // Kiểm tra ràng buộc tài sản: Nhân viên còn giữ thiết bị chưa thu hồi thì không cho thôi việc
    const activeAssets = await prisma.assetAssignment.count({
      where: { employeeId: id, status: 'ACTIVE' }
    });
    if (activeAssets > 0) {
      return res.status(400).json({
        error: `Không thể hoàn tất thủ tục thôi việc! Nhân viên đang nắm giữ ${activeAssets} tài sản/thiết bị chưa hoàn trả. Vui lòng lập Biên bản thu hồi tài sản BM-02 trước.`
      });
    }

    const effectiveDate = lastWorkingDate ? new Date(lastWorkingDate) : new Date();
    const autoLock = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);

    const terminatedEmp = await prisma.$transaction(async (tx) => {
      // Lấy thông tin hiện tại
      const currentEmp = await tx.employee.findUnique({ where: { id } });
      if (!currentEmp) throw new Error('Không tìm thấy nhân viên');
      
      // Đổi status nhân viên sang RESIGNED (giữ nguyên departmentId/positionId để phục vụ lịch sử & báo cáo)
      await tx.employee.update({
        where: { id },
        data: {
          status: 'RESIGNED',
          resignationDate: effectiveDate,
          resignationReason: terminationReason || currentEmp.resignationReason || 'Thôi việc & Hoàn tất thủ tục bàn giao'
        }
      });
      
      // Đóng tất cả hợp đồng đang kích hoạt sang TERMINATED
      await tx.contract.updateMany({
        where: { employeeId: id, status: 'ACTIVE' },
        data: { status: 'TERMINATED', endDate: effectiveDate }
      });

      // Tự động thu hồi quyền & Khóa tài khoản theo tham số AUTO_LOCK_RESIGNED_ACCOUNTS
      if (autoLock !== false && String(autoLock) !== 'false') {
        await tx.account.updateMany({
          where: { employeeId: id },
          data: { isActive: false }
        });
      }
      
      // Ghi nhật ký lịch sử công tác
      await tx.employmentHistory.create({
        data: {
          employeeId: id,
          departmentId: currentEmp.departmentId,
          positionId: currentEmp.positionId,
          changeReason: terminationReason || 'Thôi việc & Hoàn tất thủ tục bàn giao',
          effectiveDate
        }
      });

      return currentEmp;
    });

    await createAuditLog({
      action: 'TERMINATE_EMPLOYEE',
      tableName: 'Employee',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Hoàn tất thủ tục thôi việc & khóa tài khoản cho ${terminatedEmp.fullName} (${terminatedEmp.code}) - Lý do: ${terminationReason || 'Thôi việc'}`
    });
    
    return res.json({ 
      message: `Đã hoàn tất thủ tục thôi việc. Tài khoản nhân sự đã được khóa an ninh theo quy định.`,
      effectiveDate
    });
  } catch (error: any) {
    console.error('Error in POST /api/employees/:id/terminate:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi xử lý thôi việc' });
  }
});

// 5b. Cron Check: Tự động khóa tài khoản nhân sự nghỉ việc lúc 18:00 (Security Check)
router.post('/cron/auto-lock-resigned', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const autoLock = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);
    if (autoLock === false || String(autoLock) === 'false') {
      return res.json({
        message: 'Cấu hình hệ thống đang tắt tự động khóa tài khoản nhân sự thôi việc.',
        lockedCount: 0
      });
    }

    const resignedWithActiveAccounts = await prisma.account.findMany({
      where: {
        isActive: true,
        employee: { status: 'RESIGNED' }
      },
      include: { employee: true }
    });

    if (resignedWithActiveAccounts.length > 0) {
      await prisma.account.updateMany({
        where: {
          id: { in: resignedWithActiveAccounts.map(a => a.id) }
        },
        data: { isActive: false }
      });

      await createAuditLog({
        action: 'TRIGGER_DAILY_SECURITY_CUTOFF',
        tableName: 'Account',
        recordId: 'SYSTEM',
        accountId: (req as any).user?.accountId,
        details: `Quét an ninh nhân sự nghỉ việc: Đã tự động khóa ${resignedWithActiveAccounts.length} tài khoản.`
      });
    }

    return res.json({
      message: `Kiểm tra an ninh hoàn tất: Đã tự động rà soát và khóa ${resignedWithActiveAccounts.length} tài khoản của nhân viên đã thôi việc.`,
      lockedCount: resignedWithActiveAccounts.length
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Lỗi khi tự động khóa tài khoản thôi việc' });
  }
});

// 6. Transfer employee (Điều chuyển công tác - HR Only + Quota Check + Salary/Appendix Support)
router.post('/:id/transfer', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { departmentId, positionId, changeReason, newSalary } = req.body;

    if (!departmentId && !positionId && !newSalary) {
      return res.status(400).json({ error: 'Vui lòng chọn phòng ban, vị trí chức danh mới hoặc mức lương mới cần điều chuyển.' });
    }
    if (newSalary !== undefined && newSalary !== '' && (isNaN(Number(newSalary)) || Number(newSalary) <= 0)) {
      return res.status(400).json({ error: 'Mức lương mới phải lớn hơn 0.' });
    }

    const empCheck = await prisma.employee.findUnique({ where: { id }, select: { status: true, departmentId: true } });
    if (!empCheck) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    }
    if (empCheck.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân sự đã thôi việc (RESIGNED), không thể điều chuyển công tác.' });
    }

    // Kiểm tra định biên phòng ban đích
    if (departmentId && empCheck.departmentId !== departmentId) {
      const destDept = await prisma.department.findUnique({
        where: { id: departmentId },
        include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
      });
      if (!destDept) {
        return res.status(400).json({ error: 'Phòng ban đích không tồn tại.' });
      }
      if (destDept.quota && destDept._count.employees >= destDept.quota) {
        return res.status(400).json({
          error: `Phòng ban đích "${destDept.name}" đã đạt trần định biên nhân sự (${destDept._count.employees}/${destDept.quota}). Không thể điều chuyển thêm!`
        });
      }
    }
    
    const updated = await prisma.$transaction(async (tx) => {
      const currentEmp = await tx.employee.findUnique({ 
        where: { id },
        include: { contracts: { where: { status: 'ACTIVE' } } }
      });
      if (!currentEmp) throw new Error('Không tìm thấy nhân viên');

      const empUpdateData: any = {};
      if (departmentId) empUpdateData.departmentId = departmentId;
      if (positionId) empUpdateData.positionId = positionId;

      const emp = await tx.employee.update({
        where: { id },
        data: empUpdateData,
        include: { department: true, position: true }
      });

      // Nếu có hợp đồng ACTIVE và có thay đổi vị trí / lương -> Tự động sinh Phụ lục HĐLĐ
      const activeContract = currentEmp.contracts[0];
      if (activeContract && (positionId || newSalary || departmentId)) {
        const appendixCount = await tx.contractAppendix.count({ where: { contractId: activeContract.id } });
        const year = new Date().getFullYear();
        const appNumber = `PLHĐ-${year}/${String(appendixCount + 1).padStart(2, '0')}/${activeContract.contractNumber ? activeContract.contractNumber.split('/')[0] : 'LLA'}`;

        const changes = [];
        if (positionId && emp.position) changes.push(`chức danh mới: ${emp.position.title}`);
        if (departmentId && emp.department) changes.push(`đơn vị mới: ${emp.department.name}`);
        if (newSalary) changes.push(`mức lương mới: ${Number(newSalary).toLocaleString('vi-VN')} VNĐ/tháng (mức cũ: ${Number(activeContract.baseSalary).toLocaleString('vi-VN')} VNĐ)`);

        await tx.contractAppendix.create({
          data: {
            appendixNumber: appNumber,
            contractId: activeContract.id,
            title: `Phụ lục điều chuyển vị trí công tác`,
            changeType: newSalary ? 'SALARY_ADJUSTMENT' : 'POSITION_CHANGE',
            oldSalary: activeContract.baseSalary,
            newSalary: newSalary ? Number(newSalary) : null,
            effectiveDate: new Date(),
            content: `Hai bên thống nhất điều chuyển và áp dụng ${changes.join(', ')} kể từ ngày ${new Date().toLocaleDateString('vi-VN')}.`
          }
        });

        if (newSalary) {
          await tx.contract.update({
            where: { id: activeContract.id },
            data: { baseSalary: Number(newSalary) }
          });
        }
      }
      
      await tx.employmentHistory.create({
        data: {
          employeeId: id,
          departmentId: departmentId || currentEmp.departmentId,
          positionId: positionId || currentEmp.positionId,
          changeReason: changeReason || `Điều chuyển công tác (Transfer)${newSalary ? ` - Lương mới: ${Number(newSalary).toLocaleString()} VNĐ` : ''}`,
          salary: newSalary ? Number(newSalary) : (activeContract?.baseSalary ? Number(activeContract.baseSalary) : undefined),
          effectiveDate: new Date()
        }
      });
      
      return emp;
    });
    
    await createAuditLog({
      action: 'TRANSFER_EMPLOYEE',
      tableName: 'Employee',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Điều chuyển công tác nhân sự ${updated.fullName} (${updated.code}) -> ${updated.department?.name || 'Giữ PB'} / ${updated.position?.title || 'Giữ CV'}${changeReason ? ` (${changeReason})` : ''}`
    });

    return res.json(updated);
  } catch (error: any) {
    console.error('Error in POST /api/employees/:id/transfer:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi điều chuyển nhân sự' });
  }
});

// ==========================================
// ==========================================
// 7. QUẢN LÝ NGƯỜI PHỤ THUỘC (RELATIVES / DEPENDENTS - THUẾ TNCN)
// ==========================================

// GET /api/employees/:id/relatives
router.get('/:id/relatives', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xem thông tin người thân của nhân viên này.' });
    }

    const relatives = await prisma.relative.findMany({
      where: { employeeId },
      orderBy: { fullName: 'asc' }
    });
    return res.json(relatives);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi lấy danh sách người thân/người phụ thuộc' });
  }
});

// POST /api/employees/:id/relatives
router.post('/:id/relatives', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền thêm người thân cho nhân viên này.' });
    }

    const { fullName, relation, dateOfBirth, taxCode, isDependent, cccd, taxDeductionStart, taxDeductionEnd, proofDocument } = req.body;

    if (!fullName || !relation) {
      return res.status(400).json({ error: 'Họ tên và mối quan hệ không được để trống' });
    }

    const relative = await prisma.relative.create({
      data: {
        employeeId,
        fullName: String(fullName).trim(),
        relation: String(relation).trim(),
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        taxCode: taxCode ? String(taxCode).trim() : null,
        isDependent: Boolean(isDependent),
        cccd: cccd ? String(cccd).trim() : null,
        taxDeductionStart: taxDeductionStart ? new Date(taxDeductionStart) : null,
        taxDeductionEnd: taxDeductionEnd ? new Date(taxDeductionEnd) : null,
        proofDocument: proofDocument ? String(proofDocument).trim() : null
      }
    });

    return res.status(201).json(relative);
  } catch (error) {
    console.error('Error adding relative:', error);
    return res.status(500).json({ error: 'Lỗi khi thêm thông tin người thân/người phụ thuộc' });
  }
});

// PUT /api/employees/:id/relatives/:relativeId
router.put('/:id/relatives/:relativeId', async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId, relativeId } = req.params;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền sửa thông tin người thân của nhân viên này.' });
    }

    const { fullName, relation, dateOfBirth, taxCode, isDependent, cccd, taxDeductionStart, taxDeductionEnd, proofDocument } = req.body;

    const existingRel = await prisma.relative.findFirst({ where: { id: relativeId, employeeId } });
    if (!existingRel) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin người phụ thuộc của nhân viên này.' });
    }

    const updated = await prisma.relative.update({
      where: { id: relativeId },
      data: {
        ...(fullName && { fullName: String(fullName).trim() }),
        ...(relation && { relation: String(relation).trim() }),
        ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
        ...(taxCode !== undefined && { taxCode: taxCode ? String(taxCode).trim() : null }),
        ...(isDependent !== undefined && { isDependent: Boolean(isDependent) }),
        ...(cccd !== undefined && { cccd: cccd ? String(cccd).trim() : null }),
        ...(taxDeductionStart !== undefined && { taxDeductionStart: taxDeductionStart ? new Date(taxDeductionStart) : null }),
        ...(taxDeductionEnd !== undefined && { taxDeductionEnd: taxDeductionEnd ? new Date(taxDeductionEnd) : null }),
        ...(proofDocument !== undefined && { proofDocument: proofDocument ? String(proofDocument).trim() : null })
      }
    });

    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật thông tin người phụ thuộc' });
  }
});

// DELETE /api/employees/:id/relatives/:relativeId
router.delete('/:id/relatives/:relativeId', async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId, relativeId } = req.params;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa thông tin người thân của nhân viên này.' });
    }

    const deletedRel = await prisma.relative.deleteMany({ where: { id: relativeId, employeeId } });
    if (deletedRel.count === 0) {
      return res.status(404).json({ error: 'Không tìm thấy người phụ thuộc thuộc hồ sơ nhân viên này.' });
    }
    return res.json({ message: 'Đã xóa người thân/người phụ thuộc thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa người phụ thuộc' });
  }
});

// ==========================================
// 8. QUẢN LÝ BẰNG CẤP & HỌC VẤN (DEGREES)
// ==========================================

// GET /api/employees/:id/degrees
router.get('/:id/degrees', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xem bằng cấp của nhân viên này.' });
    }

    const degrees = await prisma.degree.findMany({
      where: { employeeId },
      orderBy: { gradYear: 'desc' }
    });
    return res.json(degrees);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi lấy danh sách bằng cấp' });
  }
});

// POST /api/employees/:id/degrees
router.post('/:id/degrees', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền thêm bằng cấp cho nhân viên này.' });
    }

    const { degreeName, major, institution, gradYear, classification, fileUrl } = req.body;

    if (!degreeName || !major || !institution) {
      return res.status(400).json({ error: 'Tên bằng cấp, chuyên ngành và trường đào tạo không được để trống' });
    }

    const degree = await prisma.degree.create({
      data: {
        employeeId,
        degreeName: String(degreeName).trim(),
        major: String(major).trim(),
        institution: String(institution).trim(),
        gradYear: gradYear ? parseInt(String(gradYear)) : null,
        classification: classification ? String(classification).trim() : null,
        fileUrl: fileUrl || null
      }
    });

    return res.status(201).json(degree);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi thêm bằng cấp' });
  }
});

// DELETE /api/employees/:id/degrees/:degreeId
router.delete('/:id/degrees/:degreeId', async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId, degreeId } = req.params;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa bằng cấp của nhân viên này.' });
    }

    const deletedDeg = await prisma.degree.deleteMany({ where: { id: degreeId, employeeId } });
    if (deletedDeg.count === 0) {
      return res.status(404).json({ error: 'Không tìm thấy bằng cấp thuộc hồ sơ nhân viên này.' });
    }
    return res.json({ message: 'Đã xóa bằng cấp thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa bằng cấp' });
  }
});

// ==========================================
// 9. QUẢN LÝ CHỨNG CHỈ NGHỀ NGHIỆP (CERTIFICATES)
// ==========================================

// GET /api/employees/:id/certificates
router.get('/:id/certificates', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xem chứng chỉ của nhân viên này.' });
    }

    const certificates = await prisma.certificate.findMany({
      where: { employeeId },
      orderBy: { issueDate: 'desc' }
    });
    return res.json(certificates);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi lấy danh sách chứng chỉ' });
  }
});

// POST /api/employees/:id/certificates
router.post('/:id/certificates', async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.id as string;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền thêm chứng chỉ cho nhân viên này.' });
    }

    const { name, issuedBy, issueDate, expiryDate, fileUrl } = req.body;

    if (!name || !issuedBy) {
      return res.status(400).json({ error: 'Tên chứng chỉ và đơn vị cấp không được để trống' });
    }

    const certificate = await prisma.certificate.create({
      data: {
        employeeId,
        name: String(name).trim(),
        issuedBy: String(issuedBy).trim(),
        issueDate: issueDate ? new Date(issueDate) : null,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        fileUrl: fileUrl || null
      }
    });

    return res.status(201).json(certificate);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi thêm chứng chỉ' });
  }
});

// DELETE /api/employees/:id/certificates/:certId
router.delete('/:id/certificates/:certId', async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId, certId } = req.params;
    if (!canManageOrSelf(req, employeeId)) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa chứng chỉ của nhân viên này.' });
    }

    const deletedCert = await prisma.certificate.deleteMany({ where: { id: certId, employeeId } });
    if (deletedCert.count === 0) {
      return res.status(404).json({ error: 'Không tìm thấy chứng chỉ thuộc hồ sơ nhân viên này.' });
    }
    return res.json({ message: 'Đã xóa chứng chỉ thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa chứng chỉ' });
  }
});

// POST /api/employees/:id/account/create (Cấp mới tài khoản cổng ESS cho nhân viên)
router.post('/:id/account/create', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId } = req.params;
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { account: true }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
    }

    if (employee.account) {
      return res.status(400).json({ error: 'Nhân viên này đã có tài khoản cổng ESS.' });
    }

    let employeeRole = await prisma.role.findUnique({ where: { name: 'EMPLOYEE' } });
    if (!employeeRole) {
      employeeRole = await prisma.role.create({
        data: { name: 'EMPLOYEE', description: 'Nhân viên cổng tự phục vụ ESS' }
      });
    }

    const baseUsername = (employee.code || `emp_${employee.id.slice(0, 6)}`).toLowerCase();
    let finalUsername = baseUsername;
    const existing = await prisma.account.findUnique({ where: { username: finalUsername } });
    if (existing) {
      finalUsername = `${baseUsername}_${Math.floor(100 + Math.random() * 900)}`;
    }

    const rawPassword = req.body?.password ? String(req.body.password).trim() : '123456';
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const account = await prisma.account.create({
      data: {
        username: finalUsername,
        password: hashedPassword,
        employeeId: employee.id,
        roleId: employeeRole.id,
        isActive: true,
        mustChangePassword: true
      },
      select: {
        id: true,
        username: true,
        isActive: true,
        mustChangePassword: true,
        role: { select: { name: true } }
      }
    });

    await createAuditLog({
      action: 'CREATE_ACCOUNT',
      tableName: 'Account',
      recordId: account.id,
      accountId: req.user?.accountId,
      details: `Quản trị viên đã cấp mới tài khoản cổng ESS (${account.username}) cho nhân sự ${employee.fullName}`
    });

    return res.status(201).json({
      message: 'Cấp tài khoản cổng ESS thành công!',
      account,
      defaultPassword: rawPassword
    });
  } catch (error) {
    console.error('Error creating employee account:', error);
    return res.status(500).json({ error: 'Lỗi khi cấp tài khoản cổng ESS.' });
  }
});

// POST /api/employees/:id/account/reset-password (Admin/HR đặt lại mật khẩu tài khoản ESS cho nhân viên)
router.post('/:id/account/reset-password', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId } = req.params;
    const rawPassword = req.body?.newPassword ? String(req.body.newPassword).trim() : '123456';

    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
    }

    const account = await prisma.account.findFirst({
      where: { employeeId }
    });
    if (!account) {
      return res.status(404).json({ error: 'Nhân viên này chưa được cấp tài khoản cổng ESS.' });
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    await prisma.account.update({
      where: { id: account.id },
      data: {
        password: hashedPassword,
        mustChangePassword: true,
        tokenVersion: { increment: 1 }
      }
    });

    await createAuditLog({
      action: 'RESET_PASSWORD',
      tableName: 'Account',
      recordId: account.id,
      accountId: req.user?.accountId,
      details: `Quản trị viên đã đặt lại mật khẩu cho tài khoản ${account.username}`
    });

    return res.json({
      message: 'Đặt lại mật khẩu thành công!',
      username: account.username
    });
  } catch (error) {
    console.error('Error resetting employee password:', error);
    return res.status(500).json({ error: 'Lỗi khi đặt lại mật khẩu tài khoản.' });
  }
});

// PATCH /api/employees/:id/account/status (Admin/HR khóa hoặc mở khóa tài khoản ESS)
router.patch('/:id/account/status', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'Trạng thái isActive không hợp lệ.' });
    }

    const account = await prisma.account.findFirst({
      where: { employeeId }
    });
    if (!account) {
      return res.status(404).json({ error: 'Nhân viên này chưa được cấp tài khoản cổng ESS.' });
    }

    const updated = await prisma.account.update({
      where: { id: account.id },
      data: { isActive }
    });

    await createAuditLog({
      action: isActive ? 'UNLOCK_ACCOUNT' : 'LOCK_ACCOUNT',
      tableName: 'Account',
      recordId: account.id,
      accountId: req.user?.accountId,
      details: `${isActive ? 'Mở khóa' : 'Khóa'} tài khoản cổng ESS (${account.username})`
    });

    return res.json({
      message: isActive ? 'Đã mở khóa tài khoản thành công!' : 'Đã khóa tài khoản thành công!',
      isActive: updated.isActive
    });
  } catch (error) {
    console.error('Error toggling account status:', error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật trạng thái tài khoản.' });
  }
});

// GET /api/employees/:id/account/logs (Lịch sử hoạt động tài khoản ESS)
router.get('/:id/account/logs', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id: employeeId } = req.params;
    const account = await prisma.account.findFirst({
      where: { employeeId },
      select: { id: true }
    });
    if (!account) {
      return res.json({ logs: [] });
    }

    const logs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { accountId: account.id },
          { tableName: 'Account', recordId: account.id }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 25
    });

    return res.json({ logs });
  } catch (error) {
    console.error('Error fetching account logs:', error);
    return res.status(500).json({ error: 'Lỗi khi tải lịch sử tài khoản.' });
  }
});

export default router;
