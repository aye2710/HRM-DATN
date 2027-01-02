import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId, canAccessEmployee } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { expireOverdueContracts } from '../../services/contract.service';
import { parseCalendarDateToUtc } from '../../utils/date';

const router = Router();

// Áp dụng xác thực cho toàn bộ phân hệ quản trị nhân sự Core HR
router.use(authenticateToken);

// Phân quyền 3 vai trò: chỉ ADMIN được quản trị nhân sự toàn công ty
const hrOnly = adminOnly;

// Helper: Cho phép ADMIN HOẶC chính nhân sự tự thao tác hồ sơ cá nhân qua ESS (Chống IDOR)
const canManageOrSelf = (req: any, targetEmployeeId: string): boolean => {
  return canAccessEmployee(req, targetEmployeeId);
};

// 1. Get all employees
router.get('/', async (req: Request, res: Response): Promise<any> => {
  try {
    // Tự động chuyển các hợp đồng đã thực sự qua ngày kết thúc (theo giờ VN UTC+7) sang EXPIRED
    await expireOverdueContracts();

    let whereClause: any = undefined;
    if (!isAdminRole((req as any).user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      whereClause = { id: selfEmpId };
    }

    const employees = await prisma.employee.findMany({
      where: whereClause,
      select: {
        id: true,
        code: true,
        fullName: true,
        cccd: true,
        email: true,
        personalEmail: true,
        phone: true,
        gender: true,
        dateOfBirth: true,
        address: true,
        permanentAddress: true,
        currentAddress: true,
        nationality: true,
        maritalStatus: true,
        taxCode: true,
        bankName: true,
        bankAccount: true,
        socialInsurance: true,
        highestEducation: true,
        status: true,
        managementRole: true,
        managerId: true,
        workLocation: true,
        employmentType: true,
        probationStartDate: true,
        probationEndDate: true,
        officialJoinDate: true,
        resignationDate: true,
        resignationReason: true,
        joinDate: true,
        departmentId: true,
        positionId: true,
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true } },
        contracts: {
          orderBy: { startDate: 'desc' },
          select: {
            id: true,
            contractNumber: true,
            contractType: true,
            baseSalary: true,
            allowance: true,
            insuranceSalary: true,
            paymentMethod: true,
            startDate: true,
            endDate: true,
            signBy: true,
            signDate: true,
            workLocation: true,
            appendixNote: true,
            status: true,
            appendices: {
              orderBy: { effectiveDate: 'desc' },
              select: {
                id: true,
                appendixNumber: true,
                title: true,
                changeType: true,
                oldSalary: true,
                newSalary: true,
                effectiveDate: true
              }
            }
          }
        }
      },
      orderBy: { joinDate: 'desc' }
    });
    return res.json(employees);
  } catch (error) {
    console.error('Error in GET /api/employees:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách nhân viên' });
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
      highestEducation, workExperience, attachedFiles,
      status, managementRole, managerId, workLocation, employmentType,
      probationStartDate, probationEndDate, officialJoinDate, resignationDate, resignationReason,
      joinDate, departmentId, positionId 
    } = req.body;
    
    if (!code?.trim() || !fullName?.trim() || !joinDate) {
      return res.status(400).json({ error: 'Mã nhân viên, Họ và tên và Ngày vào làm không được để trống.' });
    }

    const normalizedCreateStatus = String(status || 'ACTIVE').trim().toUpperCase();
    const ALLOWED_CREATE_STATUSES = ['ACTIVE', 'PROBATION', 'INTERNSHIP', 'ONBOARDING', 'MATERNITY_LEAVE', 'UNPAID_LEAVE', 'SUSPENDED'];
    if (normalizedCreateStatus === 'RESIGNED' || !ALLOWED_CREATE_STATUSES.includes(normalizedCreateStatus)) {
      return res.status(400).json({ error: 'Không thể khởi tạo hồ sơ nhân sự mới trực tiếp ở trạng thái Đã thôi việc (RESIGNED) hoặc trạng thái không hợp lệ.' });
    }

    const parsedJoinDate = parseCalendarDateToUtc(joinDate);
    if (!parsedJoinDate) {
      return res.status(400).json({ error: 'Ngày vào làm không hợp lệ.' });
    }
    const parseCreateOptDate = (val: any, label: string): Date | null => {
      if (!val) return null;
      const p = parseCalendarDateToUtc(val);
      if (!p) throw Object.assign(new Error(`${label} không hợp lệ.`), { statusCode: 400 });
      return p.utcDate;
    };
    const parsedCccdIssueDate = parseCreateOptDate(cccdIssueDate, 'Ngày cấp CCCD');
    const parsedCccdExpiryDate = parseCreateOptDate(cccdExpiryDate, 'Ngày hết hạn CCCD');
    const parsedDob = parseCreateOptDate(dateOfBirth, 'Ngày sinh');
    const parsedProbStart = parseCreateOptDate(probationStartDate, 'Ngày bắt đầu thử việc');
    const parsedProbEnd = parseCreateOptDate(probationEndDate, 'Ngày kết thúc thử việc');
    const parsedOfficialJoin = parseCreateOptDate(officialJoinDate, 'Ngày tiếp nhận chính thức');
    const parsedResignDate = parseCreateOptDate(resignationDate, 'Ngày nghỉ việc');

    const cleanCode = String(code).trim().toUpperCase();
    const cleanCccd = cccd ? String(cccd).trim() : null;
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    const cleanPhone = phone ? String(phone).trim() : null;
    const cleanTaxCode = taxCode ? String(taxCode).trim() : null;

    if (cleanCccd && !/^\d{9}(\d{3})?$/.test(cleanCccd)) {
      return res.status(400).json({ error: 'Số CCCD không hợp lệ (yêu cầu 9 hoặc 12 chữ số).' });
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
      // Kiểm tra phòng ban ACTIVE & định biên nhân sự trong transaction kèm khóa chống race condition
      if (departmentId) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'dept:' + departmentId}))`;
        const dept = await tx.department.findUnique({
          where: { id: departmentId },
          include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
        });
        if (!dept) {
          throw Object.assign(new Error('Phòng ban đã chọn không tồn tại.'), { statusCode: 400 });
        }
        if (dept.status !== 'ACTIVE') {
          throw Object.assign(new Error(`Phòng ban "${dept.name}" đang tạm khóa (INACTIVE), không thể tiếp nhận nhân sự mới.`), { statusCode: 400 });
        }
        if (dept.quota && dept._count.employees >= dept.quota) {
          throw Object.assign(
            new Error(`Phòng ban "${dept.name}" đã đủ định biên nhân sự (${dept._count.employees}/${dept.quota}). Không thể tuyển thêm!`),
            { statusCode: 400 }
          );
        }
      }

      if (positionId) {
        const pos = await tx.position.findUnique({ where: { id: positionId }, select: { id: true, title: true, status: true } });
        if (!pos) {
          throw Object.assign(new Error('Chức danh / vị trí đã chọn không tồn tại.'), { statusCode: 400 });
        }
        if (pos.status !== 'ACTIVE') {
          throw Object.assign(new Error(`Chức danh "${pos.title}" đang tạm khóa (INACTIVE), không thể gán cho nhân sự mới.`), { statusCode: 400 });
        }
      }

      if (managerId) {
        const mgr = await tx.employee.findUnique({ where: { id: managerId }, select: { id: true, status: true } });
        if (!mgr || mgr.status === 'RESIGNED') {
          throw Object.assign(new Error('Người quản lý trực tiếp không tồn tại hoặc đã nghỉ việc.'), { statusCode: 400 });
        }
      }

      const emp = await tx.employee.create({
        data: {
          code: cleanCode,
          fullName: String(fullName).trim(),
          cccd: cleanCccd,
          cccdIssueDate: parsedCccdIssueDate,
          cccdIssuePlace: cccdIssuePlace ? String(cccdIssuePlace).trim() : null,
          cccdExpiryDate: parsedCccdExpiryDate,
          birthPlace: birthPlace ? String(birthPlace).trim() : null,
          hometown: hometown ? String(hometown).trim() : null,
          ethnicity: ethnicity ? String(ethnicity).trim() : null,
          religion: religion ? String(religion).trim() : null,
          dataConsent: dataConsent !== undefined ? Boolean(dataConsent) : true,
          dataConsentDate: dataConsentDate ? new Date(dataConsentDate) : new Date(),

          email: cleanEmail,
          phone: cleanPhone,
          gender: gender || null,
          dateOfBirth: parsedDob,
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
          
          highestEducation: highestEducation || null,
          workExperience: workExperience ? (typeof workExperience === 'string' ? workExperience : JSON.stringify(workExperience)) : null,
          attachedFiles: attachedFiles ? (typeof attachedFiles === 'string' ? attachedFiles : JSON.stringify(attachedFiles)) : null,
          
          status: normalizedCreateStatus as any,
          managementRole: managementRole || 'STAFF',
          managerId: managerId || null,
          workLocation: workLocation || 'Trụ sở chính',
          employmentType: employmentType || 'FULL_TIME',
          probationStartDate: parsedProbStart,
          probationEndDate: parsedProbEnd,
          officialJoinDate: parsedOfficialJoin,
          resignationDate: parsedResignDate,
          resignationReason: resignationReason ? String(resignationReason).trim() : null,
          
          joinDate: parsedJoinDate.utcDate,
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
    if (error?.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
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

    // Lấy toàn bộ phòng ban (kèm status & quota) và chức vụ để ánh xạ thông minh
    const [departments, positions, existingEmps] = await Promise.all([
      prisma.department.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          quota: true,
          _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } }
        }
      }),
      prisma.position.findMany({ select: { id: true, title: true, status: true } }),
      prisma.employee.findMany({ select: { code: true, cccd: true, phone: true, email: true, taxCode: true } })
    ]);
    const deptHeadcountMap = new Map<string, number>(
      departments.map(d => [d.id, d._count.employees])
    );
    const deptByIdMap = new Map(departments.map(d => [d.id, d]));

    const existingCodes = new Set(existingEmps.map(e => e.code?.toLowerCase()));
    const existingCccds = new Set(existingEmps.map(e => e.cccd).filter(Boolean));
    const existingEmails = new Set(existingEmps.map(e => e.email?.toLowerCase()).filter(Boolean));
    const existingPhones = new Set(existingEmps.map(e => e.phone?.trim()).filter(Boolean));
    const existingTaxCodes = new Set(existingEmps.map(e => e.taxCode?.trim()).filter(Boolean));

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

      const cleanImportPhone = row.phone ? String(row.phone).trim() : null;
      if (cleanImportPhone && existingPhones.has(cleanImportPhone)) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Số điện thoại "${cleanImportPhone}" đã tồn tại.`);
        continue;
      }

      const cleanImportTaxCode = row.taxCode ? String(row.taxCode).trim() : null;
      if (cleanImportTaxCode && existingTaxCodes.has(cleanImportTaxCode)) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Mã số thuế "${cleanImportTaxCode}" đã tồn tại.`);
        continue;
      }

      // Ánh xạ Phòng ban + kiểm tra tồn tại, status ACTIVE & định biên quota
      let departmentId = row.departmentId || null;
      if (!departmentId && row.departmentName && String(row.departmentName).trim()) {
        const deptQuery = String(row.departmentName).toLowerCase().trim();
        const foundDept = departments.find(d =>
          d.name.toLowerCase() === deptQuery ||
          d.code.toLowerCase() === deptQuery
        );
        if (!foundDept) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Không tìm thấy phòng ban "${String(row.departmentName).trim()}".`);
          continue;
        }
        departmentId = foundDept.id;
      }
      if (departmentId) {
        const targetDept = deptByIdMap.get(departmentId);
        if (!targetDept) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Phòng ban không tồn tại.`);
          continue;
        }
        if (targetDept.status !== 'ACTIVE') {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Phòng ban "${targetDept.name}" đang tạm khóa (INACTIVE).`);
          continue;
        }
        const curCount = deptHeadcountMap.get(departmentId) || 0;
        if (targetDept.quota && curCount >= targetDept.quota) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Phòng ban "${targetDept.name}" đã đủ định biên (${curCount}/${targetDept.quota}).`);
          continue;
        }
      }

      // Ánh xạ Chức vụ + kiểm tra tồn tại
      let positionId = row.positionId || null;
      if (!positionId && row.positionTitle && String(row.positionTitle).trim()) {
        const posQuery = String(row.positionTitle).toLowerCase().trim();
        const foundPos = positions.find(p => p.title.toLowerCase() === posQuery);
        if (!foundPos) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Không tìm thấy chức danh "${String(row.positionTitle).trim()}".`);
          continue;
        }
        if (foundPos.status !== 'ACTIVE') {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Chức danh "${foundPos.title}" đang tạm khóa (INACTIVE).`);
          continue;
        }
        positionId = foundPos.id;
      }

      // Chuẩn hóa Giới tính (không phân biệt hoa thường, giữ nguyên OTHER/null)
      const rawGender = String(row.gender || '').trim().toLowerCase();
      let normalizedGender: string | null = null;
      if (rawGender) {
        if (['nữ', 'nu', 'female', 'f'].includes(rawGender)) normalizedGender = 'FEMALE';
        else if (['nam', 'male', 'm'].includes(rawGender)) normalizedGender = 'MALE';
        else if (['khác', 'khac', 'other'].includes(rawGender)) normalizedGender = 'OTHER';
        else {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Giới tính "${row.gender}" không hợp lệ (chấp nhận Nam/Nữ/Khác).`);
          continue;
        }
      }

      // Chuẩn hóa Trạng thái (không phân biệt hoa thường, chặn RESIGNED)
      const rawStatus = String(row.status || '').trim().toLowerCase();
      let normalizedStatus = 'ACTIVE';
      if (rawStatus) {
        if (['active', 'chính thức', 'chinh thuc'].includes(rawStatus)) normalizedStatus = 'ACTIVE';
        else if (['probation', 'thử việc', 'thu viec'].includes(rawStatus)) normalizedStatus = 'PROBATION';
        else if (['internship', 'intern', 'thực tập', 'thuc tap'].includes(rawStatus)) normalizedStatus = 'INTERNSHIP';
        else if (['onboarding', 'đang hội nhập', 'dang hoi nhap'].includes(rawStatus)) normalizedStatus = 'ONBOARDING';
        else if (['maternity_leave', 'nghỉ thai sản', 'nghi thai san'].includes(rawStatus)) normalizedStatus = 'MATERNITY_LEAVE';
        else if (['unpaid_leave', 'nghỉ không lương', 'nghi khong luong'].includes(rawStatus)) normalizedStatus = 'UNPAID_LEAVE';
        else if (['suspended', 'tạm hoãn', 'tạm đình chỉ'].includes(rawStatus)) normalizedStatus = 'SUSPENDED';
        else if (['resigned', 'đã thôi việc', 'nghỉ việc'].includes(rawStatus)) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Không thể import nhân sự mới ở trạng thái Đã thôi việc (RESIGNED).`);
          continue;
        } else {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1} (${fullName}): Trạng thái "${row.status}" không hợp lệ.`);
          continue;
        }
      }

      // Format ngày tháng (hỗ trợ cả Excel serial number lẫn DD/MM/YYYY và YYYY-MM-DD, chặn ngày sai lịch)
      const parseDate = (val: any) => {
        if (!val) return null;
        if (typeof val === 'number' && Number.isFinite(val)) {
          const d = new Date(Math.round((val - 25569) * 86400 * 1000));
          return isNaN(d.getTime()) ? null : d;
        }
        const parsed = parseCalendarDateToUtc(val);
        return parsed ? parsed.utcDate : null;
      };

      const joinDate = parseDate(row.joinDate) || new Date();
      const dateOfBirth = parseDate(row.dateOfBirth);

      try {
        const createdEmp = await prisma.$transaction(async (tx) => {
          const empCreated = await tx.employee.create({
            data: {
              code,
              fullName,
              phone: cleanImportPhone,
              email: cleanImportEmail,
              cccd,
              gender: normalizedGender,
              dateOfBirth,
              address: row.address || row.permanentAddress || null,
              permanentAddress: row.permanentAddress || row.address || null,
              bankAccount: row.bankAccount ? String(row.bankAccount).trim() : null,
              bankName: row.bankName ? String(row.bankName).trim() : null,
              taxCode: cleanImportTaxCode,
              socialInsurance: row.socialInsurance ? String(row.socialInsurance).trim() : null,
              joinDate,
              status: normalizedStatus as any,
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
        if (cleanImportPhone) existingPhones.add(cleanImportPhone);
        if (cleanImportTaxCode) existingTaxCodes.add(cleanImportTaxCode);
        if (departmentId) deptHeadcountMap.set(departmentId, (deptHeadcountMap.get(departmentId) || 0) + 1);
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
        const parsed = parseCalendarDateToUtc(updatePayload[dateField]);
        if (!parsed) {
          return res.status(400).json({ error: `Trường ngày ${dateField} không hợp lệ.` });
        }
        updatePayload[dateField] = parsed.utcDate;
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

// 2.5 Get employee details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    if (!canManageOrSelf(req, id)) {
      return res.status(403).json({ error: 'Bạn không có quyền xem thông tin hồ sơ nhân sự này.' });
    }
    
    // Tự động chuyển các hợp đồng đã thực sự qua ngày kết thúc (giờ VN UTC+7) sang EXPIRED
    await expireOverdueContracts(id);

    const isAdmin = isAdminRole((req as any).user?.role);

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
          where: isAdmin ? undefined : { status: 'APPROVED' },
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

    const isHR = isAdminRole(req.user?.role);
    const { 
      code, fullName, cccd, cccdIssueDate, cccdIssuePlace, cccdExpiryDate,
      birthPlace, hometown, ethnicity, religion, dataConsent, dataConsentDate,
      email, personalEmail, phone, gender, dateOfBirth, address, permanentAddress, temporaryAddress, currentAddress,
      nationality, maritalStatus, taxCode, bankName, bankBranch, bankAccount, bankAccountHolder,
      socialInsurance, healthInsurance, emergencyContactName, emergencyContactPhone, emergencyContactRelation,
      highestEducation, workExperience, attachedFiles,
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
            const oldStr = oldVal ? (parseCalendarDateToUtc(oldVal)?.dateStr || '') : '';
            if (newVal) {
              const parsedNew = parseCalendarDateToUtc(newVal);
              if (!parsedNew) {
                return res.status(400).json({ error: `Trường ngày ${field} không hợp lệ.` });
              }
              if (oldStr !== parsedNew.dateStr) {
                proposedChanges[field] = parsedNew.dateStr;
              }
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
    const existingEmp = await prisma.employee.findUnique({ where: { id }, select: { id: true, status: true, departmentId: true } });
    if (!existingEmp) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    }
    if (status && status !== existingEmp.status && (status === 'RESIGNED' || existingEmp.status === 'RESIGNED')) {
      return res.status(400).json({
        error: 'Không thể đổi trực tiếp trạng thái RESIGNED qua chỉnh sửa hồ sơ. Vui lòng dùng quy trình Thôi việc & Bàn giao (BM-02).'
      });
    }

    // Chống vòng lặp người quản lý trực tiếp (managerId)
    if (managerId !== undefined && managerId) {
      if (managerId === id) {
        return res.status(400).json({ error: 'Nhân viên không thể tự làm quản lý trực tiếp của chính mình.' });
      }
      const visited = new Set<string>([id]);
      let curMgrId: string | null = String(managerId);
      while (curMgrId) {
        if (visited.has(curMgrId)) {
          return res.status(400).json({ error: 'Phát hiện vòng lặp trong chuỗi quản lý trực tiếp (managerId).' });
        }
        visited.add(curMgrId);
        const mgrRow: { id: string; managerId: string | null; status: string } | null = await prisma.employee.findUnique({
          where: { id: curMgrId },
          select: { id: true, managerId: true, status: true }
        });
        if (!mgrRow) {
          return res.status(400).json({ error: 'Người quản lý trực tiếp không tồn tại.' });
        }
        if (curMgrId === String(managerId) && mgrRow.status === 'RESIGNED') {
          return res.status(400).json({ error: 'Không thể chọn nhân sự đã nghỉ việc làm quản lý trực tiếp.' });
        }
        curMgrId = mgrRow.managerId || null;
      }
    }

    // Kiểm tra phòng ban đích ACTIVE & quota khi đổi phòng ban
    if (departmentId !== undefined && departmentId && departmentId !== existingEmp.departmentId) {
      const destDept = await prisma.department.findUnique({
        where: { id: departmentId },
        include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
      });
      if (!destDept) {
        return res.status(400).json({ error: 'Phòng ban đích không tồn tại.' });
      }
      if (destDept.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Phòng ban "${destDept.name}" đang tạm khóa (INACTIVE), không thể chuyển nhân sự vào.` });
      }
      if (destDept.quota && destDept._count.employees >= destDept.quota) {
        return res.status(400).json({
          error: `Phòng ban "${destDept.name}" đã đủ định biên nhân sự (${destDept._count.employees}/${destDept.quota}).`
        });
      }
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

    const parseOptDate = (val: any, fieldLabel?: string): Date | null => {
      if (!val) return null;
      const parsed = parseCalendarDateToUtc(val);
      if (!parsed) {
        throw Object.assign(new Error(`Giá trị ngày ${fieldLabel || ''} không hợp lệ.`.trim()), { statusCode: 400 });
      }
      return parsed.utcDate;
    };

    const parsedCccdIssueDate = cccdIssueDate !== undefined ? parseOptDate(cccdIssueDate, 'ngày cấp CCCD') : undefined;
    const parsedCccdExpiryDate = cccdExpiryDate !== undefined ? parseOptDate(cccdExpiryDate, 'ngày hết hạn CCCD') : undefined;
    const parsedDataConsentDate = dataConsentDate !== undefined ? parseOptDate(dataConsentDate, 'ngày đồng ý dữ liệu') : undefined;
    const parsedDateOfBirth = dateOfBirth !== undefined ? parseOptDate(dateOfBirth, 'ngày sinh') : undefined;

    const updatedEmployee = await prisma.employee.update({
      where: { id },
      data: {
        ...(cleanCode && { code: cleanCode }),
        ...(fullName !== undefined && fullName && { fullName: String(fullName).trim() }),
        ...(cccd !== undefined && { cccd: cleanCccd }),
        ...(parsedCccdIssueDate !== undefined && { cccdIssueDate: parsedCccdIssueDate }),
        ...(cccdIssuePlace !== undefined && { cccdIssuePlace: cccdIssuePlace ? String(cccdIssuePlace).trim() : null }),
        ...(parsedCccdExpiryDate !== undefined && { cccdExpiryDate: parsedCccdExpiryDate }),
        ...(birthPlace !== undefined && { birthPlace: birthPlace ? String(birthPlace).trim() : null }),
        ...(hometown !== undefined && { hometown: hometown ? String(hometown).trim() : null }),
        ...(ethnicity !== undefined && { ethnicity: ethnicity ? String(ethnicity).trim() : null }),
        ...(religion !== undefined && { religion: religion ? String(religion).trim() : null }),
        ...(dataConsent !== undefined && { dataConsent: Boolean(dataConsent) }),
        ...(parsedDataConsentDate !== undefined && { dataConsentDate: parsedDataConsentDate }),

        ...(email !== undefined && { email: cleanEmail }),
        ...(personalEmail !== undefined && { personalEmail: cleanPersonalEmail }),
        ...(phone !== undefined && { phone: cleanPhone }),
        ...(gender !== undefined && { gender: gender || null }),
        ...(parsedDateOfBirth !== undefined && { dateOfBirth: parsedDateOfBirth }),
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
  } catch (error: any) {
    if (error?.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error updating employee:', error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật nhân viên' });
  }
});

// 4. Delete employee (HR Only + Delete Constraint BR-CHR-01-03 - kiểm tra đầy đủ tất cả khóa ngoại)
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
            attendanceAdjustments: true,
            leaveRequests: true,
            otRequests: true,
            payslips: true,
            decisions: true,
            kpis: true,
            reviews: true,
            assetAssignments: true,
            subordinates: true
          }
        }
      }
    });

    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên để xóa.' });
    }

    const counts = emp._count;
    if (counts.subordinates > 0) {
      return res.status(400).json({
        error: `Nhân sự này đang là quản lý trực tiếp của ${counts.subordinates} nhân viên khác. Vui lòng chuyển quản lý cho các nhân viên đó trước khi xóa.`
      });
    }
    if (
      counts.contracts > 0 ||
      counts.attendances > 0 ||
      counts.attendanceAdjustments > 0 ||
      counts.leaveRequests > 0 ||
      counts.otRequests > 0 ||
      counts.payslips > 0 ||
      counts.decisions > 0 ||
      counts.kpis > 0 ||
      counts.reviews > 0 ||
      counts.assetAssignments > 0
    ) {
      return res.status(400).json({
        error: 'Không thể xóa hồ sơ nhân viên đã phát sinh dữ liệu nghiệp vụ (Hợp đồng, Chấm công, Giải trình, Nghỉ phép, OT, Lương, Quyết định, KPI hoặc Tài sản). Hãy thực hiện thủ tục Thôi việc (Offboarding) để bảo lưu dữ liệu theo luật lao động!'
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.employmentHistory.deleteMany({ where: { employeeId: id } });
      await tx.relative.deleteMany({ where: { employeeId: id } });
      await tx.degree.deleteMany({ where: { employeeId: id } });
      await tx.certificate.deleteMany({ where: { employeeId: id } });
      await tx.onboardingTask.deleteMany({ where: { employeeId: id } });
      await tx.leaveBalance.deleteMany({ where: { employeeId: id } });
      await tx.profileChangeRequest.deleteMany({ where: { employeeId: id } });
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

// ==========================================
// 7. QUẢN LÝ NGƯỜI THÂN (RELATIVES)
// ==========================================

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
