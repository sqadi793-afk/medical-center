<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>المركز الاستشاري التخصصي الطبي</title>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<style>
*{box-sizing:border-box}
body{font-family:Arial,sans-serif;background:#f1f5f9;margin:0;color:#1e293b}
header{background:#075985;color:white;padding:22px 12px;text-align:center}
main{max-width:950px;margin:20px auto;padding:12px}
.card{background:white;padding:18px;border-radius:12px;margin-bottom:16px;box-shadow:0 2px 8px #0001}
input,textarea,button{width:100%;padding:12px;margin:7px 0;border:1px solid #cbd5e1;border-radius:7px;font-size:16px}
button{background:#0369a1;color:white;border:0;cursor:pointer}
.secondary{background:#475569}
.nav{display:flex;flex-wrap:wrap;gap:7px}
.nav button{flex:1;min-width:100px}
.hidden{display:none}
.item{padding:12px;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere}
.message{padding:10px;color:#b91c1c}
h2{color:#075985}
</style>
</head>
<body>

<header>
<h1>المركز الاستشاري التخصصي الطبي</h1>
<p>نظام إدارة المراجعين والمواعيد والفحوصات</p>
</header>

<main>

<section id="login" class="card">
<h2>تسجيل دخول المدير</h2>
<input id="email" type="email" placeholder="البريد الإلكتروني">
<input id="password" type="password" placeholder="كلمة المرور">
<button onclick="login()">دخول</button>
<div id="loginMessage" class="message"></div>
</section>

<section id="app" class="hidden">

<div class="card">
<h2>لوحة التحكم</h2>
<div class="nav">
<button onclick="showSection('patients')">المراجعون</button>
<button onclick="showSection('appointments')">المواعيد</button>
<button onclick="showSection('labs')">الفحوصات</button>
<button class="secondary" onclick="logout()">خروج</button>
</div>
</div>

<section id="patients" class="card">
<h2>إضافة مراجع جديد</h2>
<input id="patientName" placeholder="اسم المراجع">
<input id="patientPhone" placeholder="رقم الهاتف">
<button onclick="addPatient()">حفظ المراجع</button>
<h2>قائمة المراجعين</h2>
<input id="patientSearch" placeholder="ابحث بالاسم أو الهاتف" oninput="filterPatients()">
<div id="patientsList"></div>
</section>

<section id="appointments" class="card hidden">
<h2>إضافة موعد</h2>
<input id="appointmentPatient" type="number" placeholder="رقم المراجع">
<input id="appointmentDate" type="datetime-local">
<textarea id="appointmentNotes" placeholder="ملاحظات الموعد"></textarea>
<button onclick="addAppointment()">حفظ الموعد</button>
<h2>قائمة المواعيد</h2>
<div id="appointmentsList"></div>
</section>

<section id="labs" class="card hidden">
<h2>تسجيل فحص مخبري</h2>
<input id="labPatient" type="number" placeholder="رقم المراجع">
<input id="labName" placeholder="اسم الفحص">
<input id="labDate" type="date">
<textarea id="labResult" placeholder="نتيجة الفحص"></textarea>
<button onclick="addLab()">حفظ الفحص</button>
<h2>قائمة الفحوصات</h2>
<div id="labsList"></div>
</section>

</section>
</main>

<script>
const SUPABASE_URL = "https://lbvllxbepdxfixrrasvd.supabase.co";
const SUPABASE_KEY = "sb_publishable__IVU1i8BA806cBxCsMPxrw_uw9csjiE";
const API_URL = "https://medical-center-api-m1cf.onrender.com/api";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let patientsData = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  })[c]);
}

async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    showMessage("أدخل البريد الإلكتروني وكلمة المرور");
    return;
  }

  showMessage("جارٍ تسجيل الدخول...");

  try {
    const { error } = await db.auth.signInWithPassword({email,password});
    if (error) throw error;
    await startApp();
  } catch(error) {
    showMessage("تعذر الدخول: " + error.message);
  }
}

function showMessage(message) {
  document.getElementById("loginMessage").textContent = message;
}

async function logout() {
  await db.auth.signOut();
  document.getElementById("app").classList.add("hidden");
  document.getElementById("login").classList.remove("hidden");
}

async function api(path, method="GET", body=null) {
  const {data,error} = await db.auth.getSession();
  if (error) throw error;

  const token = data.session?.access_token;
  if (!token) throw new Error("سجّل الدخول مجدداً");

  const options = {
    method,
    headers: {
      "Authorization":"Bearer " + token,
      "Content-Type":"application/json"
    }
  };

  if (body !== null) options.body = JSON.stringify(body);

  const response = await fetch(API_URL + path, options);
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || "خطأ في الاتصال بالخادم");
  }

  return result;
}

function rows(result) {
  return Array.isArray(result) ? result :
    (Array.isArray(result.data) ? result.data : []);
}

async function startApp() {
  document.getElementById("login").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  showSection("patients");

  try {
    await loadPatients();
    await loadAppointments();
    await loadLabs();
  } catch(error) {
    alert(error.message);
  }
}

function showSection(section) {
  ["patients","appointments","labs"].forEach(id => {
    document.getElementById(id).classList.toggle("hidden",id !== section);
  });
}

/* المراجعون */
async function addPatient() {
  const full_name = document.getElementById("patientName").value.trim();
  const phone = document.getElementById("patientPhone").value.trim();

  if (!full_name) return alert("اكتب اسم المراجع");

  try {
    await api("/patients","POST",{full_name,phone});
    document.getElementById("patientName").value = "";
    document.getElementById("patientPhone").value = "";
    await loadPatients();
    alert("تم حفظ المراجع");
  } catch(error) {
    alert(error.message);
  }
}

async function loadPatients() {
  patientsData = rows(await api("/patients"));
  renderPatients(patientsData);
}

function renderPatients(list) {
  document.getElementById("patientsList").innerHTML =
    list.map(p => `
      <div class="item">
        <strong>${escapeHTML(p.full_name)}</strong><br>
        رقم المراجع: ${escapeHTML(p.id)}<br>
        الهاتف: ${escapeHTML(p.phone || "")}
      </div>
    `).join("") || "لا يوجد مراجعين حالياً";
}

function filterPatients() {
  const q = document.getElementById("patientSearch").value.trim().toLowerCase();
  renderPatients(patientsData.filter(p =>
    String(p.full_name || "").toLowerCase().includes(q) ||
    String(p.phone || "").toLowerCase().includes(q)
  ));
}

/* المواعيد */
async function addAppointment() {
  const patient_id = Number(document.getElementById("appointmentPatient").value);
  const appointment_date = document.getElementById("appointmentDate").value;
  const notes = document.getElementById("appointmentNotes").value.trim();

  if (!patient_id || !appointment_date) {
    return alert("أدخل رقم المراجع وتاريخ الموعد");
  }

  try {
    await api("/appointments","POST",{patient_id,appointment_date,notes});
    document.getElementById("appointmentPatient").value = "";
    document.getElementById("appointmentDate").value = "";
    document.getElementById("appointmentNotes").value = "";
    await loadAppointments();
    alert("تم حفظ الموعد");
  } catch(error) {
    alert(error.message);
  }
}

async function loadAppointments() {
  const list = rows(await api("/appointments"));

  document.getElementById("appointmentsList").innerHTML =
    list.map(a => `
      <div class="item">
        رقم المراجع: ${escapeHTML(a.patient_id)}<br>
        الموعد: ${escapeHTML(a.appointment_date)}<br>
        الملاحظات: ${escapeHTML(a.notes || "")}
      </div>
    `).join("") || "لا توجد مواعيد";
}

/* الفحوصات المخبرية */
async function addLab() {
  const patient_id = Number(document.getElementById("labPatient").value);
  const test_name = document.getElementById("labName").value.trim();
  const test_date = document.getElementById("labDate").value;
  const result = document.getElementById("labResult").value.trim();

  if (!patient_id || !test_name || !test_date) {
    return alert("أدخل رقم المراجع واسم الفحص والتاريخ");
  }

  try {
    await api("/lab-tests","POST",{
      patient_id,test_name,test_date,result
    });

    document.getElementById("labPatient").value = "";
    document.getElementById("labName").value = "";
    document.getElementById("labDate").value = "";
    document.getElementById("labResult").value = "";

    await loadLabs();
    alert("تم حفظ الفحص");
  } catch(error) {
    alert(error.message);
  }
}

async function loadLabs() {
  const list = rows(await api("/lab-tests"));

  document.getElementById("labsList").innerHTML =
    list.map(l => `
      <div class="item">
        رقم المراجع: ${escapeHTML(l.patient_id)}<br>
        الفحص: ${escapeHTML(l.test_name)}<br>
        التاريخ: ${escapeHTML(l.test_date)}<br>
        النتيجة: ${escapeHTML(l.result || "")}
      </div>
    `).join("") || "لا توجد فحوصات";
}

/* استعادة جلسة الدخول */
db.auth.getSession().then(({data,error}) => {
  if (!error && data.session) startApp();
});
</script>

</body>
</html>
