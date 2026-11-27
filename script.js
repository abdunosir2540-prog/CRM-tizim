const STORAGE_KEY = "zavod_hr_crm_v2";
const LOGS_KEY = "zavod_hr_logs_v2";
const PAGE_SIZE = 20;

const DEPARTMENTS = [
  { name: "Quyish sexi", prefix: 1, baseRate: 280000, roles: ["Pech operatori", "Quyuvchi usta", "Metall quyuvchi", "Kran mashinisti"] },
  { name: "Yig‘uv liniyasi", prefix: 2, baseRate: 240000, roles: ["Yig‘uvchi mexanik", "Konveyer nazoratchisi", "Montajchi", "Texnik usta"] },
  { name: "Payvandlash bo‘limi", prefix: 3, baseRate: 270000, roles: ["Elektr payvandchi", "Gaz payvandchi", "Payvandlash nazoratchisi", "Chilangar"] },
  { name: "Ombor va Logistika", prefix: 4, baseRate: 210000, roles: ["Omborchi", "Yuklagich haydovchisi", "Logistika mutaxassisi", "Komplektlovchi"] },
  { name: "Sifat nazorati", prefix: 5, baseRate: 250000, roles: ["OTK nazoratchisi", "Laborant", "Metrolog", "Sifat muhandisi"] }
];

const FIRST_NAMES = ["Rustam", "Dilnoza", "Bekzod", "Jamshid", "Shoxrux", "Ulug‘bek", "Sardor", "Aziza", "Nodir", "Madina", "Jasur", "Shahlo", "Otabek", "Malika", "Bobur"];
const LAST_NAMES = ["Abdullayev", "Karimova", "Tursunov", "Xolmatov", "Nazarov", "Sobirov", "Rasulov", "Qodirova", "Ergashev", "Usmonova", "Ismoilov", "Yusupova", "Rahimov", "Valiyeva", "Mirzayev"];
const MIDDLE_NAMES = ["Farhodovich", "Anvarovna", "Olimovich", "Bahromovich", "Toxirovich", "Erkinovich", "Akmalovich", "Rustamovna", "Shavkatovich", "Botirovna"];
const SHIFTS = ["1-smena (08:00)", "2-smena (16:00)", "Tungi smena (00:00)"];
const LATE_PENALTY = 15000; // Har bir kechikish uchun jarima (so'm)

// Har bir bo'limda 100 tadan = 500 ta ishchi yaratish
function generate500Employees() {
  const list = [];
  DEPARTMENTS.forEach((dept) => {
    for (let i = 1; i <= 100; i++) {
      const codeNum = dept.prefix * 100 + i; // 101..199, 201..299, 500
      const id = `Z-${codeNum}`;
      const ln = LAST_NAMES[(codeNum * 3 + i) % LAST_NAMES.length];
      const fn = FIRST_NAMES[(codeNum * 5 + i) % FIRST_NAMES.length];
      const mn = MIDDLE_NAMES[(codeNum * 7 + i) % MIDDLE_NAMES.length];
      const role = dept.roles[i % dept.roles.length];
      const shift = SHIFTS[i % SHIFTS.length];

      const r = (i * 17 + dept.prefix * 11) % 100;
      let status = "Kelmagan";
      let checkIn = "—";
      let checkOut = "—";
      let shiftsWorked = 18 + (i % 6); // Oy davomida ishlangan smenalar
      let lateCount = 0;

      if (r < 62) {
        status = "Kelgan";
        checkIn = "07:50";
      } else if (r < 74) {
        status = "Kechikkan";
        checkIn = "08:18";
        lateCount = 1 + (i % 3);
      } else if (r < 84) {
        status = "Ketgan";
        checkIn = "07:45";
        checkOut = "16:05";
      } else {
        shiftsWorked = 14 + (i % 5);
      }

      list.push({
        id,
        name: `${ln} ${fn} ${mn}`,
        dept: dept.name,
        role,
        shift,
        dailyRate: dept.baseRate,
        shiftsWorked,
        lateCount,
        checkIn,
        checkOut,
        status
      });
    }
  });
  return list;
}

let employees = JSON.parse(localStorage.getItem(STORAGE_KEY)) || generate500Employees();
let activityLogs = JSON.parse(localStorage.getItem(LOGS_KEY)) || [
  { text: "Tizim 500 nafar ishchi (5 bo‘lim x 100) bilan ishga tushdi", time: "08:00" }
];

let pages = { attendance: 1, payroll: 1, employees: 1 };

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(employees));
  localStorage.setItem(LOGS_KEY, JSON.stringify(activityLogs));
}

function formatMoney(num) {
  return Math.max(0, num).toLocaleString("uz-UZ") + " so‘m";
}

function calcSalary(emp) {
  return Math.max(0, emp.shiftsWorked * emp.dailyRate - emp.lateCount * LATE_PENALTY);
}

// Jonli soat
function updateClock() {
  const now = new Date();
  document.getElementById("liveClock").textContent = now.toLocaleTimeString("uz-UZ");
  document.getElementById("liveDate").textContent = now.toLocaleDateString("uz-UZ", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });
}
setInterval(updateClock, 1000);
updateClock();

function getCurrentTimeStr() {
  return new Date().toTimeString().slice(0, 5);
}

function evaluateCheckInStatus(shift, timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const mins = h * 60 + m;
  if (shift.startsWith("1-smena") && mins > 8 * 60) return "Kechikkan";
  if (shift.startsWith("2-smena") && mins > 16 * 60) return "Kechikkan";
  return "Kelgan";
}

function updateStats() {
  const total = employees.length;
  const present = employees.filter(e => e.status === "Kelgan" || e.status === "Kechikkan").length;
  const late = employees.filter(e => e.status === "Kechikkan").length;
  const totalPayroll = employees.reduce((sum, e) => sum + calcSalary(e), 0);
  const pct = total ? Math.round((present / total) * 100) : 0;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statPresent").textContent = present;
  document.getElementById("statPresentPercent").textContent = `${pct}% davomat`;
  document.getElementById("statLate").textContent = late;
  document.getElementById("statPayroll").textContent = formatMoney(totalPayroll);
}

function getStatusBadge(status) {
  const map = {
    "Kelgan": "badge-present",
    "Kechikkan": "badge-late",
    "Kelmagan": "badge-absent",
    "Ketgan": "badge-left"
  };
  return `<span class="badge ${map[status] || "badge-absent"}">${status}</span>`;
}

function renderPagination(containerId, totalItems, currentPage, onPageChange) {
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const el = document.getElementById(containerId);

  el.innerHTML = `
    <span>Jami: <strong>${totalItems}</strong> ta yozuv • Sahifa <strong>${safePage}</strong> / ${totalPages}</span>
    <div class="pagination-btns">
      <button class="btn btn-outline btn-sm" ${safePage <= 1 ? "disabled" : ""} id="${containerId}-prev">Oldingi</button>
      <button class="btn btn-outline btn-sm" ${safePage >= totalPages ? "disabled" : ""} id="${containerId}-next">Keyingi</button>
    </div>
  `;

  document.getElementById(`${containerId}-prev`).onclick = () => onPageChange(safePage - 1);
  document.getElementById(`${containerId}-next`).onclick = () => onPageChange(safePage + 1);
}

function renderAttendanceTable() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const dept = document.getElementById("deptFilter").value;
  const shift = document.getElementById("shiftFilter").value;
  const status = document.getElementById("statusFilter").value;

  const filtered = employees.filter(emp =>
    (emp.name.toLowerCase().includes(search) || emp.id.toLowerCase().includes(search)) &&
    (dept === "ALL" || emp.dept === dept) &&
    (shift === "ALL" || emp.shift === shift) &&
    (status === "ALL" || emp.status === status)
  );

  const start = (pages.attendance - 1) * PAGE_SIZE;
  const slice = filtered.slice(start, start + PAGE_SIZE);

  document.getElementById("attendanceTableBody").innerHTML = slice.map(emp => `
    <tr>
      <td><strong>${emp.id}</strong></td>
      <td>${emp.name}</td>
      <td>${emp.dept}</td>
      <td>${emp.role}</td>
      <td>${emp.shift}</td>
      <td>${emp.checkIn}</td>
      <td>${emp.checkOut}</td>
      <td>${getStatusBadge(emp.status)}</td>
      <td>
        ${emp.status === "Kelmagan" || emp.status === "Ketgan"
          ? `<button class="btn btn-primary btn-sm" onclick="markCheckIn('${emp.id}')">Kirish</button>`
          : `<button class="btn btn-outline btn-sm" onclick="markCheckOut('${emp.id}')">Chiqish</button>`
        }
      </td>
    </tr>
  `).join("");

  renderPagination("attendancePagination", filtered.length, pages.attendance, (p) => {
    pages.attendance = p;
    renderAttendanceTable();
  });

  updateStats();
}

function renderPayrollTable() {
  const search = document.getElementById("payrollSearchInput").value.toLowerCase();
  const dept = document.getElementById("payrollDeptFilter").value;

  const filtered = employees.filter(emp =>
    (emp.name.toLowerCase().includes(search) || emp.id.toLowerCase().includes(search)) &&
    (dept === "ALL" || emp.dept === dept)
  );

  const start = (pages.payroll - 1) * PAGE_SIZE;
  const slice = filtered.slice(start, start + PAGE_SIZE);

  document.getElementById("payrollTableBody").innerHTML = slice.map(emp => `
    <tr>
      <td><strong>${emp.id}</strong></td>
      <td>${emp.name}</td>
      <td>${emp.dept}</td>
      <td>${formatMoney(emp.dailyRate)}</td>
      <td><strong>${emp.shiftsWorked}</strong> smena</td>
      <td>${emp.lateCount} (${formatMoney(emp.lateCount * LATE_PENALTY)})</td>
      <td><strong style="color: var(--accent)">${formatMoney(calcSalary(emp))}</strong></td>
      <td>
        <button class="btn btn-primary btn-sm" onclick="addShift('${emp.id}')">+1 smena</button>
      </td>
    </tr>
  `).join("");

  renderPagination("payrollPagination", filtered.length, pages.payroll, (p) => {
    pages.payroll = p;
    renderPayrollTable();
  });
}

function renderEmployeesTable() {
  const start = (pages.employees - 1) * PAGE_SIZE;
  const slice = employees.slice(start, start + PAGE_SIZE);

  document.getElementById("employeesTableBody").innerHTML = slice.map(emp => `
    <tr>
      <td><strong>${emp.id}</strong></td>
      <td>${emp.name}</td>
      <td>${emp.dept}</td>
      <td>${emp.role}</td>
      <td>${emp.shift}</td>
      <td>${formatMoney(emp.dailyRate)}</td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="deleteEmployee('${emp.id}')">O‘chirish</button>
      </td>
    </tr>
  `).join("");

  renderPagination("employeesPagination", employees.length, pages.employees, (p) => {
    pages.employees = p;
    renderEmployeesTable();
  });
}

function renderLogs() {
  document.getElementById("activityLogList").innerHTML = activityLogs.slice(0, 30).map(log => `
    <li><span>${log.text}</span><strong>${log.time}</strong></li>
  `).join("");
}

window.addShift = function(id) {
  const emp = employees.find(e => e.id === id);
  if (!emp) return;
  emp.shiftsWorked += 1;
  saveData();
  renderAll();
};

window.markCheckIn = function(id) {
  const emp = employees.find(e => e.id.toUpperCase() === id.toUpperCase());
  if (!emp) return false;

  const nowStr = getCurrentTimeStr();
  const isFirstCheckToday = emp.checkIn === "—";
  emp.checkIn = nowStr;
  emp.checkOut = "—";
  emp.status = evaluateCheckInStatus(emp.shift, nowStr);

  if (isFirstCheckToday) {
    emp.shiftsWorked += 1;
    if (emp.status === "Kechikkan") emp.lateCount += 1;
  }

  activityLogs.unshift({ text: `${emp.id} (${emp.name}) kirdi [${emp.status}]`, time: nowStr });
  saveData();
  renderAll();
  return emp;
};

window.markCheckOut = function(id) {
  const emp = employees.find(e => e.id.toUpperCase() === id.toUpperCase());
  if (!emp) return false;

  const nowStr = getCurrentTimeStr();
  emp.checkOut = nowStr;
  emp.status = "Ketgan";

  activityLogs.unshift({ text: `${emp.id} (${emp.name}) chiqdi`, time: nowStr });
  saveData();
  renderAll();
  return emp;
};

window.deleteEmployee = function(id) {
  if (!confirm(`${id} raqamli ishchini o‘chirmoqchimisiz?`)) return;
  employees = employees.filter(e => e.id !== id);
  saveData();
  renderAll();
};

document.getElementById("turnstileForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = document.getElementById("badgeInput").value.trim();
  const fb = document.getElementById("turnstileFeedback");
  const emp = markCheckIn(code);
  if (emp) {
    fb.className = "feedback-box success";
    fb.textContent = `✅ ${emp.name} (${emp.dept}) — kirish: ${emp.checkIn} (${emp.status})`;
    document.getElementById("badgeInput").value = "";
  } else {
    fb.className = "feedback-box error";
    fb.textContent = `❌ "${code}" ID topilmadi!`;
  }
});

document.getElementById("checkOutBtn").addEventListener("click", () => {
  const code = document.getElementById("badgeInput").value.trim();
  const fb = document.getElementById("turnstileFeedback");
  const emp = markCheckOut(code);
  if (emp) {
    fb.className = "feedback-box success";
    fb.textContent = `🚪 ${emp.name} — chiqish: ${emp.checkOut}`;
    document.getElementById("badgeInput").value = "";
  } else {
    fb.className = "feedback-box error";
    fb.textContent = `❌ "${code}" ID topilmadi!`;
  }
});

const modal = document.getElementById("addModal");
document.getElementById("openAddModalBtn").onclick = () => modal.classList.add("open");
document.getElementById("closeModalBtn").onclick = () => modal.classList.remove("open");
document.getElementById("cancelModalBtn").onclick = () => modal.classList.remove("open");

document.getElementById("addEmployeeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = document.getElementById("empId").value.trim().toUpperCase();
  if (employees.some(emp => emp.id === id)) {
    alert("Bu ID allaqachon mavjud!");
    return;
  }

  employees.unshift({
    id,
    name: document.getElementById("empName").value.trim(),
    dept: document.getElementById("empDept").value,
    role: document.getElementById("empRole").value.trim(),
    shift: document.getElementById("empShift").value,
    dailyRate: Number(document.getElementById("empRate").value),
    shiftsWorked: 0,
    lateCount: 0,
    checkIn: "—",
    checkOut: "—",
    status: "Kelmagan"
  });

  saveData();
  renderAll();
  e.target.reset();
  modal.classList.remove("open");
});

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const headers = ["ID", "F.I.SH", "Bolim", "Lavozim", "Smena", "Holati", "Smena haqi", "Ishlangan smena", "Jarima", "Jami oylik"];
  const rows = employees.map(e => [
    e.id, `"${e.name}"`, `"${e.dept}"`, `"${e.role}"`, `"${e.shift}"`, e.status,
    e.dailyRate, e.shiftsWorked, e.lateCount * LATE_PENALTY, calcSalary(e)
  ]);
  const csv = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const link = document.createElement("a");
  link.href = encodeURI(csv);
  link.download = `zavod_500_oylik_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

document.getElementById("resetDemoBtn").addEventListener("click", () => {
  employees = generate500Employees();
  pages = { attendance: 1, payroll: 1, employees: 1 };
  saveData();
  renderAll();
});

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    document.getElementById("pageTitle").textContent = btn.textContent.replace(/^[^\s]+\s/, "");
  });
});

["searchInput", "deptFilter", "shiftFilter", "statusFilter"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    pages.attendance = 1;
    renderAttendanceTable();
  });
});

["payrollSearchInput", "payrollDeptFilter"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    pages.payroll = 1;
    renderPayrollTable();
  });
});

function renderAll() {
  renderAttendanceTable();
  renderPayrollTable();
  renderEmployeesTable();
  renderLogs();
}

renderAll();