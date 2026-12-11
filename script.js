/**
 * منظومة الجداول الدراسية - قسم هندسة تقنيات الأمن السيبراني / جامعة أوروك
 * تطوير: م. ابراهيم جعفر
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getDatabase, ref, set, onValue } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyDPSI9hQ2ubX_DG_vZuqv4eHXrKncCs29c",
    authDomain: "tableforlatuer.firebaseapp.com",
    databaseURL: "https://tableforlatuer-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "tableforlatuer",
    storageBucket: "tableforlatuer.firebasestorage.app",
    messagingSenderId: "69931651986",
    appId: "1:69931651986:web:e79850cf24d23d1168674b",
    measurementId: "G-ZZD9NFF4H8"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getDatabase(firebaseApp);
const dbRef = ref(db, "uruk_cyber_schedule_v1");
const auth = getAuth(firebaseApp);

const app = (() => {
    const ALL_DAYS_LABEL = 'الأيام كلها';
    const ALL_STAGES_LABEL = 'كل المراحل';
    const ALL_SECTIONS_LABEL = 'كل الشعب';
    const ALL_SHIFTS_LABEL = 'كل الأفرع';

    const SUPPORT_EMAIL = 'ibrahim_j_ghazi.23@uruk.edu.iq';
    const PIN_STORAGE_KEY = 'uruk_student_pinned_profile_v1';
    const READ_NOTIFS_KEY = 'uruk_read_notif_ids_v1';
    const LAST_ALERTED_NOTIF_KEY = 'uruk_last_alerted_notif_id';
    const SEEN_BROADCAST_KEY = 'uruk_seen_broadcast_id_v1';

    const DAYS_LIST = [ALL_DAYS_LABEL, 'السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

    const defaultMeta = {
        stages: ['المرحلة الأولى', 'المرحلة الثانية', 'المرحلة الثالثة', 'المرحلة الرابعة'],
        sections: ['شعبة A', 'شعبة B'],
        shifts: ['صباحي', 'مسائي']
    };

    const defaultLectures = [
        {
            id: 1,
            type: 'theory',
            name: 'أمن الشبكات وبروتوكولات الحماية',
            stage: 'المرحلة الثالثة',
            section: 'شعبة A',
            shift: 'صباحي',
            day: 'الأحد',
            time: '08:30 - 10:30 صباحاً',
            doctor: 'د. علي حسين',
            location: 'قسم الأمن السيبراني - قاعة 101'
        },
        {
            id: 2,
            type: 'lab',
            name: 'مختبر الأمن السيبراني والشبكات',
            stage: 'المرحلة الثالثة',
            section: 'شعبة A',
            shift: 'صباحي',
            day: 'الأحد',
            time: '11:00 - 01:00 ظهراً',
            doctor: 'م. ابراهيم جعفر',
            location: 'مختبر الشبكات والأمن السيبراني'
        },
        {
            id: 3,
            type: 'theory',
            name: 'التشفير وأمن البيانات',
            stage: 'المرحلة الثالثة',
            section: 'شعبة A',
            shift: 'صباحي',
            day: 'الاثنين',
            time: '09:30 - 11:30 صباحاً',
            doctor: 'د. سارة عبد الله',
            location: 'قسم الأمن السيبراني - قاعة 204'
        }
    ];

    function loadPinnedStudent() {
        try {
            const raw = JSON.parse(localStorage.getItem(PIN_STORAGE_KEY) || 'null');
            if (raw && typeof raw === 'object' && raw.pinned && String(raw.name || '').trim()) {
                return {
                    id: Number(raw.id) || Date.now(),
                    name: String(raw.name || '').trim(),
                    stage: String(raw.stage || ALL_STAGES_LABEL),
                    section: String(raw.section || ALL_SECTIONS_LABEL),
                    shift: String(raw.shift || ALL_SHIFTS_LABEL),
                    pinned: true
                };
            }
        } catch {}
        return { id: 0, name: '', stage: '', section: '', shift: '', pinned: false };
    }

    function savePinnedStudentToStorage(profile) {
        try {
            localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(profile));
        } catch {}
    }

    function loadReadNotifIds() {
        try {
            const raw = JSON.parse(localStorage.getItem(READ_NOTIFS_KEY) || '[]');
            return Array.isArray(raw) ? raw.map(Number).filter(Boolean) : [];
        } catch {
            return [];
        }
    }

    function saveReadNotifIds(ids) {
        try {
            localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(ids));
        } catch {}
    }

    let state = {
        meta: JSON.parse(localStorage.getItem('uruk_cyber_meta_v1')) || defaultMeta,
        lectures: JSON.parse(localStorage.getItem('uruk_cyber_lectures_v1')) || defaultLectures,
        images: JSON.parse(localStorage.getItem('uruk_cyber_images_v1')) || [],
        students: JSON.parse(localStorage.getItem('uruk_cyber_students_v1')) || [],
        broadcasts: JSON.parse(localStorage.getItem('uruk_cyber_broadcasts_v1')) || [],
        notifications: JSON.parse(localStorage.getItem('uruk_cyber_notifications_v1')) || [],
        readNotifIds: loadReadNotifIds(),
        lastAlertedNotifId: Number(localStorage.getItem(LAST_ALERTED_NOTIF_KEY) || '0') || 0,
        lastSeenBroadcastId: Number(localStorage.getItem(SEEN_BROADCAST_KEY) || '0') || 0,
        initialSyncDone: false,
        pendingImg: null,

        editingMeta: { groupKey: null, oldValue: null },

        selectedStage: localStorage.getItem('uruk_sel_stage') || ALL_STAGES_LABEL,
        selectedSection: localStorage.getItem('uruk_sel_section') || ALL_SECTIONS_LABEL,
        selectedShift: localStorage.getItem('uruk_sel_shift') || ALL_SHIFTS_LABEL,

        pinnedStudent: loadPinnedStudent(),

        currentCategory: 'theory',
        selectedCategoryDay: ALL_DAYS_LABEL,
        selectedGeneralDay: ALL_DAYS_LABEL,

        adminVisible: false,
        adminUser: null,
        soundEnabled: true,
        theme: localStorage.getItem('uruk_theme_v1') || 'light'
    };

    let broadcastCountdownInterval = null;
    let activeBroadcastItem = null;

    function syncDefaultSelections() {
        const validStages = [ALL_STAGES_LABEL, ...state.meta.stages];
        const validSections = [ALL_SECTIONS_LABEL, ...state.meta.sections];
        const validShifts = [ALL_SHIFTS_LABEL, ...state.meta.shifts];

        if (!validStages.includes(state.selectedStage)) {
            state.selectedStage = ALL_STAGES_LABEL;
        }
        if (!validSections.includes(state.selectedSection)) {
            state.selectedSection = ALL_SECTIONS_LABEL;
        }
        if (!validShifts.includes(state.selectedShift)) {
            state.selectedShift = ALL_SHIFTS_LABEL;
        }
    }

    function applyPinnedStudentProfile(force = false) {
        const p = state.pinnedStudent;
        if (!p || !p.pinned) return;

        const validStages = [ALL_STAGES_LABEL, ...state.meta.stages];
        const validSections = [ALL_SECTIONS_LABEL, ...state.meta.sections];
        const validShifts = [ALL_SHIFTS_LABEL, ...state.meta.shifts];

        if (force || state.selectedStage === ALL_STAGES_LABEL) {
            if (p.stage && validStages.includes(p.stage)) state.selectedStage = p.stage;
        }
        if (force || state.selectedSection === ALL_SECTIONS_LABEL) {
            if (p.section && validSections.includes(p.section)) state.selectedSection = p.section;
        }
        if (force || state.selectedShift === ALL_SHIFTS_LABEL) {
            if (p.shift && validShifts.includes(p.shift)) state.selectedShift = p.shift;
        }
    }

    function renderStudentPinUI() {
        const banner = document.getElementById('pinnedStudentBanner');
        const formArea = document.getElementById('studentPinFormArea');
        const badge = document.getElementById('pinStatusBadge');
        const nameDisplay = document.getElementById('pinnedStudentNameDisplay');
        const ctxDisplay = document.getElementById('pinnedStudentContextDisplay');

        if (!banner || !formArea || !badge) return;

        const p = state.pinnedStudent;
        if (p && p.pinned && p.name) {
            banner.style.display = 'flex';
            formArea.style.display = 'none';
            badge.style.display = 'inline-flex';
            nameDisplay.textContent = `الطالب: ${p.name}`;
            const ctxParts = [
                p.stage || ALL_STAGES_LABEL,
                p.section || ALL_SECTIONS_LABEL,
                p.shift || ALL_SHIFTS_LABEL
            ];
            ctxDisplay.textContent = ctxParts.join(' • ');
        } else {
            banner.style.display = 'none';
            formArea.style.display = 'block';
            badge.style.display = 'none';
        }
        refreshIcons();
    }

    function upsertStudentRecord(record) {
        if (!Array.isArray(state.students)) state.students = [];
        const existingIdx = state.students.findIndex(
            s => Number(s.id) === Number(record.id) ||
                (s.name && record.name && s.name.trim() === record.name.trim())
        );
        if (existingIdx !== -1) {
            state.students[existingIdx] = {
                ...state.students[existingIdx],
                ...record,
                updatedAt: Date.now()
            };
        } else {
            state.students.unshift({
                id: Number(record.id) || Date.now(),
                name: record.name.trim(),
                stage: record.stage || ALL_STAGES_LABEL,
                section: record.section || ALL_SECTIONS_LABEL,
                shift: record.shift || ALL_SHIFTS_LABEL,
                createdAt: Date.now(),
                updatedAt: Date.now()
            });
        }
    }

    function pinStudentProfile() {
        const nameInput = document.getElementById('studentNameInput');
        const enteredName = nameInput ? nameInput.value.trim() : '';

        if (!enteredName) {
            SoundFX.play('alert');
            notify('إدخال اسم الطالب إجباري قبل التثبيت', true);
            if (nameInput) nameInput.focus();
            return;
        }

        const studentId = (state.pinnedStudent && state.pinnedStudent.id) ? state.pinnedStudent.id : Date.now();
        const profile = {
            id: studentId,
            name: enteredName,
            stage: state.selectedStage || ALL_STAGES_LABEL,
            section: state.selectedSection || ALL_SECTIONS_LABEL,
            shift: state.selectedShift || ALL_SHIFTS_LABEL,
            pinned: true
        };

        state.pinnedStudent = profile;
        savePinnedStudentToStorage(profile);
        applyPinnedStudentProfile(true);
        upsertStudentRecord(profile);
        saveLocalCache();
        syncLiveViews();

        if (state.adminUser) {
            set(dbRef, buildCloudPayload()).catch(() => {});
        }

        SoundFX.play('success');
        notify(`تم تثبيت بيانات الطالب (${enteredName}) ولا يمكن تعديلها إلا عبر الدعم التقني`);
    }

    function openTechSupportSheet() {
        SoundFX.play('tap');
        const notesInput = document.getElementById('supportRequestedChanges');
        if (notesInput) notesInput.value = '';
        document.getElementById('techSupportSheet').classList.add('active');
        refreshIcons();
    }

    function sendTechSupportEmail() {
        const p = state.pinnedStudent || {};
        const notes = (document.getElementById('supportRequestedChanges')?.value || '').trim();
        const subject = encodeURIComponent(`طلب تعديل بيانات طالب - ${p.name || 'طالب'}`);
        const bodyLines = [
            'مرحباً بالدعم التقني، أرغب بطلب تعديل بياناتي المثبّتة في منظومة الجداول الدراسية:',
            `الاسم الحالي: ${p.name || 'غير محدد'}`,
            `المرحلة الحالية: ${p.stage || ALL_STAGES_LABEL}`,
            `الشعبة الحالية: ${p.section || ALL_SECTIONS_LABEL}`,
            `الفرع الحالي: ${p.shift || ALL_SHIFTS_LABEL}`,
            `التعديل المطلوب: ${notes || 'يرجى التواصل لتحديث البيانات'}`
        ];
        const body = encodeURIComponent(bodyLines.join('\n'));
        SoundFX.play('success');
        closeSheet('techSupportSheet');
        notify(`جاري فتح البريد لإرسال الطلب إلى ${SUPPORT_EMAIL}`);
        window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    }

    function resetAdminStudentForm() {
        document.getElementById('editStudentId').value = '';
        document.getElementById('admStudentName').value = '';
        document.getElementById('saveStudentBtnText').textContent = 'إضافة / حفظ بيانات الطالب';
        document.getElementById('cancelStudentEditBtn').style.display = 'none';
    }

    function saveAdminStudent() {
        const idVal = document.getElementById('editStudentId').value;
        const name = document.getElementById('admStudentName').value.trim();
        const stage = document.getElementById('admStudentStage').value;
        const section = document.getElementById('admStudentSection').value;
        const shift = document.getElementById('admStudentShift').value;

        if (!name) {
            SoundFX.play('alert');
            notify('اكتب اسم الطالب أولاً', true);
            return;
        }

        if (idVal) {
            const targetId = Number(idVal);
            const idx = state.students.findIndex(s => Number(s.id) === targetId);
            if (idx !== -1) {
                state.students[idx] = {
                    ...state.students[idx],
                    id: targetId,
                    name,
                    stage,
                    section,
                    shift,
                    updatedAt: Date.now()
                };
            }
            if (state.pinnedStudent && state.pinnedStudent.pinned && Number(state.pinnedStudent.id) === targetId) {
                state.pinnedStudent = {
                    ...state.pinnedStudent,
                    name,
                    stage,
                    section,
                    shift,
                    pinned: true
                };
                savePinnedStudentToStorage(state.pinnedStudent);
                applyPinnedStudentProfile(true);
            }
            pushActivityNotification('edit', `تحديث بيانات الطالب: ${name}`, `${stage} • ${section} • ${shift}`, { stage, section, shift });
            notify('تم تعديل بيانات الطالب بنجاح');
        } else {
            const newId = Date.now();
            state.students.unshift({
                id: newId,
                name,
                stage,
                section,
                shift,
                createdAt: newId,
                updatedAt: newId
            });
            pushActivityNotification('add', `إضافة بيانات طالب: ${name}`, `${stage} • ${section} • ${shift}`, { stage, section, shift });
            notify('تمت إضافة بيانات الطالب بنجاح');
        }

        SoundFX.play('success');
        persistAll();
        resetAdminStudentForm();
    }

    function editAdminStudent(id) {
        SoundFX.play('tap');
        const st = state.students.find(s => Number(s.id) === Number(id));
        if (!st) return;

        document.getElementById('editStudentId').value = st.id;
        document.getElementById('admStudentName').value = st.name;
        document.getElementById('admStudentStage').value = st.stage;
        document.getElementById('admStudentSection').value = st.section;
        document.getElementById('admStudentShift').value = st.shift;

        document.getElementById('saveStudentBtnText').textContent = 'حفظ تعديل الطالب';
        document.getElementById('cancelStudentEditBtn').style.display = 'block';
        document.getElementById('admStudentName').scrollIntoView({ behavior: 'smooth' });
    }

    function deleteAdminStudent(id) {
        if (!confirm('هل تريد حذف بيانات هذا الطالب؟')) return;
        SoundFX.play('alert');
        const target = state.students.find(s => Number(s.id) === Number(id));
        state.students = state.students.filter(s => Number(s.id) !== Number(id));
        if (state.pinnedStudent && Number(state.pinnedStudent.id) === Number(id)) {
            state.pinnedStudent = { id: 0, name: '', stage: '', section: '', shift: '', pinned: false };
            savePinnedStudentToStorage(state.pinnedStudent);
        }
        pushActivityNotification('edit', `حذف بيانات طالب: ${target ? target.name : 'طالب'}`, 'تم حذف سجل الطالب من القائمة');
        persistAll();
        notify('تم حذف بيانات الطالب');
    }

    function renderAdminStudentsList() {
        const list = document.getElementById('adminStudentsList');
        const countEl = document.getElementById('adminStudentsCount');
        if (!list) return;

        const students = Array.isArray(state.students) ? state.students : [];
        if (countEl) countEl.textContent = students.length;

        if (students.length === 0) {
            list.innerHTML = `<div class="notif-empty">لا توجد بيانات طلاب مثبّتة حتى الآن.</div>`;
            return;
        }

        list.innerHTML = students.map(st => `
            <div class="admin-row">
                <div>
                    <h4 style="font-size:0.96rem; margin:0 0 2px;">${st.name}</h4>
                    <small style="color:var(--text-secondary);">${st.stage || ALL_STAGES_LABEL} • ${st.section || ALL_SECTIONS_LABEL} • ${st.shift || ALL_SHIFTS_LABEL}</small>
                </div>
                <div class="row-btns">
                    <button type="button" class="sm-btn sm-edit" onclick="app.editAdminStudent(${st.id})">تعديل</button>
                    <button type="button" class="sm-btn sm-del" onclick="app.deleteAdminStudent(${st.id})">حذف</button>
                </div>
            </div>
        `).join('');
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function exportStudentsPdf() {
        const students = Array.isArray(state.students) ? state.students : [];
        if (students.length === 0) {
            SoundFX.play('alert');
            notify('لا توجد بيانات طلاب لتصديرها إلى PDF', true);
            return;
        }

        SoundFX.play('success');
        const rowsHtml = students.map((st, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(st.name)}</td>
                <td>${escapeHtml(st.stage || ALL_STAGES_LABEL)}</td>
                <td>${escapeHtml(st.section || ALL_SECTIONS_LABEL)}</td>
                <td>${escapeHtml(st.shift || ALL_SHIFTS_LABEL)}</td>
            </tr>
        `).join('');

        const printWindow = window.open('', '_blank', 'width=860,height=640');
        if (!printWindow) {
            notify('يرجى السماح بالنوافذ المنبثقة لتصدير ملف PDF', true);
            return;
        }

        printWindow.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>سجل بيانات الطلاب المثبّتة - PDF</title>
<style>
  body { font-family: 'IBM Plex Sans Arabic', Tahoma, sans-serif; padding: 24px; color: #102a43; }
  h2 { margin-bottom: 6px; font-size: 1.35rem; }
  p { margin-bottom: 16px; color: #486581; font-size: 0.92rem; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: right; font-size: 0.9rem; }
  th { background: #eef4f9; font-weight: 700; }
  @media print { body { padding: 8px; } }
</style>
</head>
<body>
  <h2>سجل بيانات الطلاب المثبّتة</h2>
  <p>قسم هندسة تقنيات الأمن السيبراني - جامعة أوروك | إجمالي الطلاب: ${students.length}</p>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>اسم الطالب</th>
        <th>المرحلة</th>
        <th>الشعبة</th>
        <th>الفرع</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 200);
    };
  <\/script>
</body>
</html>`);
        printWindow.document.close();
    }

    function isBroadcastRelevantToStudent(item) {
        if (!item) return false;
        const targetStage = item.targetStage || ALL_STAGES_LABEL;
        if (!targetStage || targetStage === ALL_STAGES_LABEL) return true;
        if (!state.selectedStage || state.selectedStage === ALL_STAGES_LABEL) return true;
        return state.selectedStage === targetStage;
    }

    function openBroadcastModalWithTimer(item) {
        if (!item) return;
        activeBroadcastItem = item;

        const overlay = document.getElementById('broadcastModal');
        const titleEl = document.getElementById('broadcastModalTitle');
        const scopeEl = document.getElementById('broadcastModalScope');
        const msgEl = document.getElementById('broadcastModalMessage');
        const timeEl = document.getElementById('broadcastModalTime');
        const countEl = document.getElementById('broadcastCountdownText');
        const barEl = document.getElementById('broadcastProgressBar');
        const btnEl = document.getElementById('broadcastDismissBtn');
        const btnTextEl = document.getElementById('broadcastDismissBtnText');

        titleEl.textContent = item.title || 'إعلان معمم';
        scopeEl.textContent = item.targetStage && item.targetStage !== ALL_STAGES_LABEL
            ? `موجه إلى: ${item.targetStage}`
            : 'موجه إلى جميع الطلبة';
        msgEl.textContent = item.message || '';
        timeEl.textContent = formatNotifTime(item.id);

        let remaining = 5;
        countEl.textContent = `${remaining} ثوانٍ`;
        btnEl.disabled = true;
        btnTextEl.textContent = `انتظر ${remaining} ثوانٍ...`;
        if (barEl) {
            barEl.style.transition = 'none';
            barEl.style.width = '100%';
            void barEl.offsetWidth;
            barEl.style.transition = 'width 1s linear';
        }

        overlay.classList.add('active');
        refreshIcons();

        if (broadcastCountdownInterval) {
            clearInterval(broadcastCountdownInterval);
            broadcastCountdownInterval = null;
        }

        broadcastCountdownInterval = setInterval(() => {
            remaining -= 1;
            if (remaining > 0) {
                countEl.textContent = remaining === 1 ? 'ثانية واحدة' : `${remaining} ثوانٍ`;
                btnTextEl.textContent = remaining === 1 ? 'انتظر ثانية واحدة...' : `انتظر ${remaining} ثوانٍ...`;
                if (barEl) {
                    barEl.style.width = `${(remaining / 5) * 100}%`;
                }
            } else {
                clearInterval(broadcastCountdownInterval);
                broadcastCountdownInterval = null;
                countEl.textContent = 'جاهز للإغلاق';
                btnEl.disabled = false;
                btnTextEl.textContent = 'إخفاء الإعلان';
                if (barEl) {
                    barEl.style.width = '0%';
                }
                refreshIcons();
            }
        }, 1000);
    }

    function dismissBroadcastModal() {
        const btnEl = document.getElementById('broadcastDismissBtn');
        if (btnEl && btnEl.disabled) return;

        if (broadcastCountdownInterval) {
            clearInterval(broadcastCountdownInterval);
            broadcastCountdownInterval = null;
        }

        const overlay = document.getElementById('broadcastModal');
        if (overlay) overlay.classList.remove('active');

        if (activeBroadcastItem && activeBroadcastItem.id) {
            const idNum = Number(activeBroadcastItem.id);
            state.lastSeenBroadcastId = Math.max(state.lastSeenBroadcastId, idNum);
            localStorage.setItem(SEEN_BROADCAST_KEY, String(state.lastSeenBroadcastId));
        }
        activeBroadcastItem = null;
        SoundFX.play('tap');
    }

    function publishBroadcastAnnouncement() {
        const title = document.getElementById('broadcastTitleInput').value.trim();
        const message = document.getElementById('broadcastMessageInput').value.trim();
        const targetStage = document.getElementById('broadcastTargetStage').value || ALL_STAGES_LABEL;

        if (!title || !message) {
            SoundFX.play('alert');
            notify('يرجى كتابة عنوان الإعلان ونصه أولاً', true);
            return;
        }

        const nowId = Date.now();
        const item = {
            id: nowId,
            title,
            message,
            targetStage,
            createdAt: nowId
        };

        if (!Array.isArray(state.broadcasts)) state.broadcasts = [];
        state.broadcasts.unshift(item);
        state.broadcasts = state.broadcasts.slice(0, 30);

        const targetObj = targetStage !== ALL_STAGES_LABEL ? { stage: targetStage } : null;
        pushActivityNotification('add', `إعلان معمم: ${title}`, message, targetObj);

        document.getElementById('broadcastTitleInput').value = '';
        document.getElementById('broadcastMessageInput').value = '';

        SoundFX.play('success');
        persistAll();
        notify('تم نشر الإعلان المعمم');
        openBroadcastModalWithTimer(item);
    }

    function checkAndShowLatestBroadcast(fromLiveUpdate = false) {
        const list = Array.isArray(state.broadcasts) ? state.broadcasts : [];
        const matching = list.filter(isBroadcastRelevantToStudent);
        if (matching.length === 0) return;

        const latest = matching[0];
        const latestId = Number(latest.id) || 0;
        if (latestId > state.lastSeenBroadcastId) {
            if (!state.initialSyncDone || fromLiveUpdate) {
                openBroadcastModalWithTimer(latest);
            }
        }
    }

    function getRelevantNotifications() {
        const list = Array.isArray(state.notifications) ? state.notifications : [];
        return list.filter(n => {
            if (!n || !n.target) return true;
            const stageMatch = !state.selectedStage || state.selectedStage === ALL_STAGES_LABEL || !n.target.stage || n.target.stage === state.selectedStage;
            const sectionMatch = !state.selectedSection || state.selectedSection === ALL_SECTIONS_LABEL || !n.target.section || n.target.section === state.selectedSection;
            const shiftMatch = !state.selectedShift || state.selectedShift === ALL_SHIFTS_LABEL || !n.target.shift || n.target.shift === state.selectedShift;
            return stageMatch && sectionMatch && shiftMatch;
        });
    }

    function updateNotificationBadge() {
        const badge = document.getElementById('notifBadge');
        const bellBtn = document.getElementById('notifBellBtn');
        if (!badge || !bellBtn) return;

        const relevant = getRelevantNotifications();
        const unreadCount = relevant.filter(n => !state.readNotifIds.includes(Number(n.id))).length;

        if (unreadCount > 0) {
            badge.style.display = 'flex';
            badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
            bellBtn.classList.add('has-unread');
        } else {
            badge.style.display = 'none';
            bellBtn.classList.remove('has-unread');
        }
    }

    function triggerSiteAndAppNotification(title, body) {
        const cleanTitle = String(title || 'تحديث الجدول الدراسي');
        const cleanBody = String(body || '');

        if (window.AndroidNotificationBridge && typeof window.AndroidNotificationBridge.showNotification === 'function') {
            try {
                window.AndroidNotificationBridge.showNotification(cleanTitle, cleanBody);
            } catch {}
        }

        if ('Notification' in window && Notification.permission === 'granted') {
            try {
                new Notification(cleanTitle, {
                    body: cleanBody,
                    tag: 'uruk-schedule-alert'
                });
            } catch {}
        }
    }

    function formatNotifTime(ts) {
        if (!ts) return '';
        try {
            const d = new Date(Number(ts));
            return d.toLocaleString('ar-IQ', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return '';
        }
    }

    function openNotificationsSheet() {
        SoundFX.play('tap');
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission().catch(() => {});
        }
        renderNotificationsList();
        document.getElementById('notificationsSheet').classList.add('active');
    }

    function markAllNotificationsRead() {
        SoundFX.play('tap');
        const allIds = (state.notifications || []).map(n => Number(n.id)).filter(Boolean);
        state.readNotifIds = Array.from(new Set([...state.readNotifIds, ...allIds]));
        saveReadNotifIds(state.readNotifIds);
        updateNotificationBadge();
        renderNotificationsList();
        notify('تم تحديد جميع الإشعارات كمقروءة');
    }

    function renderNotificationsList() {
        const listEl = document.getElementById('notificationsList');
        if (!listEl) return;

        const relevant = getRelevantNotifications();
        if (relevant.length === 0) {
            listEl.innerHTML = `<div class="notif-empty">لا توجد إشعارات أو تعديلات أو إضافات حتى الآن.</div>`;
            return;
        }

        listEl.innerHTML = relevant.map(n => {
            const idNum = Number(n.id);
            const isUnread = !state.readNotifIds.includes(idNum);
            let tagClass = 'notif-tag-edit';
            let tagLabel = 'تعديل';
            if (n.kind === 'add') { tagClass = 'notif-tag-add'; tagLabel = 'إضافة'; }
            else if (n.kind === 'image') { tagClass = 'notif-tag-img'; tagLabel = 'صورة جدول'; }

            return `
                <div class="notif-item ${isUnread ? 'unread' : ''}">
                    <div class="notif-item-top">
                        <span class="notif-tag ${tagClass}">${tagLabel}</span>
                        <span class="notif-time">${formatNotifTime(n.id)}</span>
                    </div>
                    <h4>${n.title || 'تحديث جديد'}</h4>
                    <p>${n.details || ''}</p>
                </div>
            `;
        }).join('');
    }

    function pushActivityNotification(kind, title, details, target = null) {
        const nowId = Date.now();
        const entry = {
            id: nowId,
            kind,
            title,
            details,
            target
        };
        if (!Array.isArray(state.notifications)) state.notifications = [];
        state.notifications.unshift(entry);
        state.notifications = state.notifications.slice(0, 80);
        state.lastAlertedNotifId = nowId;
        localStorage.setItem(LAST_ALERTED_NOTIF_KEY, String(nowId));
        triggerSiteAndAppNotification(title, details);
    }

    const SoundFX = {
        ctx: null,
        ensureCtx() {
            if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            if (this.ctx.state === 'suspended') this.ctx.resume();
        },
        play(type = 'tap') {
            if (!state.soundEnabled) return;
            this.ensureCtx();
            if (navigator.vibrate) navigator.vibrate(12);

            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            const now = this.ctx.currentTime;

            if (type === 'tap') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(520, now);
                osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
                gain.gain.setValueAtTime(0.05, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'success') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(587, now);
                osc.frequency.setValueAtTime(880, now + 0.09);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                osc.start(now);
                osc.stop(now + 0.22);
            } else if (type === 'alert') {
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(210, now);
                osc.frequency.linearRampToValueAtTime(150, now + 0.16);
                gain.gain.setValueAtTime(0.06, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
                osc.start(now);
                osc.stop(now + 0.18);
            }
        }
    };

    function refreshIcons() {
        if (window.lucide) lucide.createIcons();
    }

    function syncLiveViews() {
        syncDefaultSelections();
        applyPinnedStudentProfile(false);
        renderStudentPinUI();
        populateContextDropdowns();
        updateHomeSummaries();
        updateNotificationBadge();

        const categoryActive = document.getElementById('view-category')?.classList.contains('active');
        if (categoryActive) {
            document.getElementById('categoryContextPill').textContent = formatContextLabel();
            renderCategorySubjects();
        }

        const generalActive = document.getElementById('view-general')?.classList.contains('active');
        if (generalActive) {
            document.getElementById('generalContextPill').textContent = formatContextLabel();
            renderGeneralGallery();
            renderGeneralDayLectures();
        }

        const adminActive = document.getElementById('view-admin')?.classList.contains('active');
        if (adminActive) {
            renderAdminMetaTags();
            renderAdminGalleryThumbs();
            renderAdminLecturesList();
            renderAdminStudentsList();
        }

        if (document.getElementById('notificationsSheet')?.classList.contains('active')) {
            renderNotificationsList();
        }

        refreshIcons();
    }

    function saveLocalCache() {
        try {
            localStorage.setItem('uruk_cyber_meta_v1', JSON.stringify(state.meta));
            localStorage.setItem('uruk_cyber_lectures_v1', JSON.stringify(state.lectures));
            localStorage.setItem('uruk_cyber_images_v1', JSON.stringify(state.images));
            localStorage.setItem('uruk_cyber_students_v1', JSON.stringify(state.students));
            localStorage.setItem('uruk_cyber_broadcasts_v1', JSON.stringify(state.broadcasts));
            localStorage.setItem('uruk_cyber_notifications_v1', JSON.stringify(state.notifications));
            localStorage.setItem('uruk_sel_stage', state.selectedStage);
            localStorage.setItem('uruk_sel_section', state.selectedSection);
            localStorage.setItem('uruk_sel_shift', state.selectedShift);
        } catch (err) {
            // تجاهل خطأ امتلاء التخزين المحلي عند كثرة الصور
        }
    }

    function buildCloudPayload() {
        return {
            meta: state.meta,
            lectures: state.lectures,
            images: state.images,
            students: state.students,
            broadcasts: state.broadcasts,
            notifications: state.notifications
        };
    }

    function persistAll() {
        saveLocalCache();
        syncLiveViews();
        window.dispatchEvent(new CustomEvent('uruk:live-sync'));

        if (!state.adminUser) {
            notify('يرجى تسجيل الدخول بحساب الإدارة أولاً', true);
            return;
        }

        set(dbRef, buildCloudPayload()).catch(() => {
            notify('تعذر المزامنة مع السحابة، تحقق من الاتصال أو قواعد Firebase', true);
        });
    }

    function initRealtimeSync() {
        window.addEventListener('uruk:live-sync', syncLiveViews);

        onAuthStateChanged(auth, (user) => {
            state.adminUser = user || null;
            if (!user && document.getElementById('view-admin')?.classList.contains('active')) {
                document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
                document.getElementById('view-home').classList.add('active');
                syncLiveViews();
            }
        });

        onValue(dbRef, (snapshot) => {
            const data = snapshot.val();
            if (!data) {
                if (state.adminUser) {
                    set(dbRef, buildCloudPayload()).catch(() => {});
                }
                state.initialSyncDone = true;
                return;
            }

            if (data.meta) {
                state.meta = {
                    stages: Array.isArray(data.meta.stages) && data.meta.stages.length ? data.meta.stages : defaultMeta.stages,
                    sections: Array.isArray(data.meta.sections) && data.meta.sections.length ? data.meta.sections : defaultMeta.sections,
                    shifts: Array.isArray(data.meta.shifts) && data.meta.shifts.length ? data.meta.shifts : defaultMeta.shifts
                };
            }
            if (Array.isArray(data.lectures)) {
                state.lectures = data.lectures;
            } else if (data.lectures && typeof data.lectures === 'object') {
                state.lectures = Object.values(data.lectures);
            }

            if (Array.isArray(data.images)) {
                state.images = data.images;
            } else if (data.images && typeof data.images === 'object') {
                state.images = Object.values(data.images);
            } else {
                state.images = [];
            }

            if (Array.isArray(data.students)) {
                state.students = data.students;
            } else if (data.students && typeof data.students === 'object') {
                state.students = Object.values(data.students).sort((a, b) => (b.updatedAt || b.id || 0) - (a.updatedAt || a.id || 0));
            }

            if (state.pinnedStudent && state.pinnedStudent.pinned && Array.isArray(state.students)) {
                const serverMatch = state.students.find(s => Number(s.id) === Number(state.pinnedStudent.id));
                if (serverMatch) {
                    state.pinnedStudent = {
                        ...state.pinnedStudent,
                        name: serverMatch.name,
                        stage: serverMatch.stage,
                        section: serverMatch.section,
                        shift: serverMatch.shift,
                        pinned: true
                    };
                    savePinnedStudentToStorage(state.pinnedStudent);
                    applyPinnedStudentProfile(true);
                }
            }

            if (Array.isArray(data.broadcasts)) {
                state.broadcasts = data.broadcasts;
            } else if (data.broadcasts && typeof data.broadcasts === 'object') {
                state.broadcasts = Object.values(data.broadcasts).sort((a, b) => (b.id || 0) - (a.id || 0));
            }

            if (Array.isArray(data.notifications)) {
                state.notifications = data.notifications;
            } else if (data.notifications && typeof data.notifications === 'object') {
                state.notifications = Object.values(data.notifications).sort((a, b) => (b.id || 0) - (a.id || 0));
            }

            const relevant = getRelevantNotifications();
            if (relevant.length > 0) {
                const latest = relevant[0];
                const latestId = Number(latest.id) || 0;
                if (state.initialSyncDone && latestId > state.lastAlertedNotifId) {
                    state.lastAlertedNotifId = latestId;
                    localStorage.setItem(LAST_ALERTED_NOTIF_KEY, String(latestId));
                    SoundFX.play('success');
                    notify(`${latest.title}: ${latest.details}`);
                    triggerSiteAndAppNotification(latest.title, latest.details);
                } else if (!state.initialSyncDone && state.lastAlertedNotifId === 0) {
                    state.lastAlertedNotifId = latestId;
                    localStorage.setItem(LAST_ALERTED_NOTIF_KEY, String(latestId));
                }
            }

            const wasInitialDone = state.initialSyncDone;
            state.initialSyncDone = true;
            saveLocalCache();
            syncLiveViews();
            checkAndShowLatestBroadcast(wasInitialDone);
        });
    }

    let toastTimeout;
    function notify(message, isError = false) {
        const bar = document.getElementById('toastBar');
        const ic = document.getElementById('toastIcon');
        document.getElementById('toastText').textContent = message;
        ic.setAttribute('data-lucide', isError ? 'alert-triangle' : 'check-circle');
        ic.style.color = isError ? 'var(--coral)' : 'var(--mint)';
        refreshIcons();

        bar.classList.add('show');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => bar.classList.remove('show'), 2800);
    }

    function initSecretF3Shortcut() {
        window.addEventListener('keydown', (e) => {
            if (e.key === 'F3' || e.code === 'F3') {
                e.preventDefault();
                const btn = document.getElementById('adminTriggerBtn');
                state.adminVisible = !state.adminVisible;
                btn.classList.toggle('revealed', state.adminVisible);
                SoundFX.play('success');
                notify(state.adminVisible ? 'تم إظهار زر الإدارة' : 'تم إخفاء زر الإدارة');
                refreshIcons();
            }
        });
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('uruk_theme_v1', theme);
        document.getElementById('themeIcon').setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon');
        refreshIcons();
    }

    function toggleTheme() {
        SoundFX.play('tap');
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme(state.theme);
    }

    function toggleSound() {
        state.soundEnabled = !state.soundEnabled;
        document.getElementById('soundIcon').setAttribute('data-lucide', state.soundEnabled ? 'volume-2' : 'volume-x');
        refreshIcons();
        if (state.soundEnabled) SoundFX.play('tap');
    }

    function handleRipple(e) {
        const card = e.currentTarget;
        const circle = document.createElement('span');
        const d = Math.max(card.clientWidth, card.clientHeight);
        const r = d / 2;
        const rect = card.getBoundingClientRect();
        circle.style.width = circle.style.height = `${d}px`;
        circle.style.left = `${e.clientX - rect.left - r}px`;
        circle.style.top = `${e.clientY - rect.top - r}px`;
        circle.classList.add('ripple-effect');
        const prev = card.querySelector('.ripple-effect');
        if (prev) prev.remove();
        card.appendChild(circle);
    }

    function initSpotlight() {
        document.querySelectorAll('.spotlight').forEach(el => {
            el.addEventListener('pointermove', ev => {
                const rect = el.getBoundingClientRect();
                el.style.setProperty('--mx', `${ev.clientX - rect.left}px`);
                el.style.setProperty('--my', `${ev.clientY - rect.top}px`);
            });
        });
    }

    function populateContextDropdowns() {
        syncDefaultSelections();

        document.getElementById('studentStageLabel').textContent = state.selectedStage;
        document.getElementById('studentSectionLabel').textContent = state.selectedSection;
        document.getElementById('studentShiftLabel').textContent = state.selectedShift;

        const prevStage = document.getElementById('lecStage').value;
        const prevSection = document.getElementById('lecSection').value;
        const prevShift = document.getElementById('lecShift').value;

        document.getElementById('lecStage').innerHTML = state.meta.stages.map(s => `<option value="${s}">${s}</option>`).join('');
        document.getElementById('lecSection').innerHTML = state.meta.sections.map(s => `<option value="${s}">${s}</option>`).join('');
        document.getElementById('lecShift').innerHTML = state.meta.shifts.map(s => `<option value="${s}">${s}</option>`).join('');

        if (state.meta.stages.includes(prevStage)) document.getElementById('lecStage').value = prevStage;
        if (state.meta.sections.includes(prevSection)) document.getElementById('lecSection').value = prevSection;
        if (state.meta.shifts.includes(prevShift)) document.getElementById('lecShift').value = prevShift;

        const admStageEl = document.getElementById('admStudentStage');
        const admSecEl = document.getElementById('admStudentSection');
        const admShiftEl = document.getElementById('admStudentShift');
        if (admStageEl && admSecEl && admShiftEl) {
            const pSt = admStageEl.value;
            const pSe = admSecEl.value;
            const pSh = admShiftEl.value;
            admStageEl.innerHTML = state.meta.stages.map(s => `<option value="${s}">${s}</option>`).join('');
            admSecEl.innerHTML = state.meta.sections.map(s => `<option value="${s}">${s}</option>`).join('');
            admShiftEl.innerHTML = state.meta.shifts.map(s => `<option value="${s}">${s}</option>`).join('');
            if (state.meta.stages.includes(pSt)) admStageEl.value = pSt;
            if (state.meta.sections.includes(pSe)) admSecEl.value = pSe;
            if (state.meta.shifts.includes(pSh)) admShiftEl.value = pSh;
        }

        const broadcastTargetEl = document.getElementById('broadcastTargetStage');
        if (broadcastTargetEl) {
            const prevTarget = broadcastTargetEl.value;
            const targetOptions = [ALL_STAGES_LABEL, ...state.meta.stages];
            broadcastTargetEl.innerHTML = targetOptions.map(s => `<option value="${s}">${s}</option>`).join('');
            if (targetOptions.includes(prevTarget)) broadcastTargetEl.value = prevTarget;
        }
    }

    function openPickerSheet(kind) {
        if (state.pinnedStudent && state.pinnedStudent.pinned) {
            SoundFX.play('alert');
            notify('البيانات مثبّتة. تواصل مع الدعم التقني لطلب تعديلها.', true);
            return;
        }

        SoundFX.play('tap');
        const listEl = document.getElementById('pickerOptionsList');
        const titleEl = document.getElementById('pickerSheetTitle');
        listEl.innerHTML = '';

        let options = [];
        let currentVal = '';

        if (kind === 'stage') {
            titleEl.textContent = 'اختر المرحلة الدراسية';
            options = [ALL_STAGES_LABEL, ...state.meta.stages];
            currentVal = state.selectedStage;
        } else if (kind === 'section') {
            titleEl.textContent = 'اختر الشعبة الدراسية';
            options = [ALL_SECTIONS_LABEL, ...state.meta.sections];
            currentVal = state.selectedSection;
        } else if (kind === 'shift') {
            titleEl.textContent = 'اختر الفرع (صباحي / مسائي)';
            options = [ALL_SHIFTS_LABEL, ...state.meta.shifts];
            currentVal = state.selectedShift;
        }

        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `picker-option-btn ${opt === currentVal ? 'selected' : ''}`;
            btn.innerHTML = `<span>${opt}</span><span class="picker-radio-dot"></span>`;
            btn.onclick = () => {
                SoundFX.play('tap');
                if (kind === 'stage') state.selectedStage = opt;
                if (kind === 'section') state.selectedSection = opt;
                if (kind === 'shift') state.selectedShift = opt;
                saveLocalCache();
                syncLiveViews();
                closeSheet('pickerSheet');
            };
            listEl.appendChild(btn);
        });

        document.getElementById('pickerSheet').classList.add('active');
    }

    function getStudentMatchingLectures(typeFilter = null) {
        return state.lectures.filter(lec => {
            const matchStage = !state.selectedStage || state.selectedStage === ALL_STAGES_LABEL || lec.stage === state.selectedStage;
            const matchSec = !state.selectedSection || state.selectedSection === ALL_SECTIONS_LABEL || lec.section === state.selectedSection;
            const matchShift = !state.selectedShift || state.selectedShift === ALL_SHIFTS_LABEL || lec.shift === state.selectedShift;
            const matchType = !typeFilter || lec.type === typeFilter;
            return matchStage && matchSec && matchShift && matchType;
        });
    }

    function updateHomeSummaries() {
        const theoryCount = getStudentMatchingLectures('theory').length;
        const labCount = getStudentMatchingLectures('lab').length;
        document.getElementById('theorySummaryText').textContent = `${theoryCount} محاضرات نظرية مطابقة`;
        document.getElementById('labSummaryText').textContent = `${labCount} مختبرات عملية مطابقة`;
        document.getElementById('generalSummaryText').textContent = `${state.images.length} صور • جدول يومي شامل`;
    }

    function formatContextLabel() {
        const prefix = (state.pinnedStudent && state.pinnedStudent.pinned && state.pinnedStudent.name)
            ? `${state.pinnedStudent.name} • `
            : '';
        return `${prefix}${state.selectedStage || ALL_STAGES_LABEL} • ${state.selectedSection || ALL_SECTIONS_LABEL} • ${state.selectedShift || ALL_SHIFTS_LABEL}`;
    }

    function navigate(viewId) {
        SoundFX.play('tap');
        document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.add('active');
        syncLiveViews();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function buildDaysStrip(containerId, activeDay, onSelectCallback) {
        const strip = document.getElementById(containerId);
        strip.innerHTML = '';

        DAYS_LIST.forEach(day => {
            const btn = document.createElement('button');
            btn.className = `day-pill ${day === activeDay ? 'active' : ''}`;
            btn.textContent = day;
            btn.onclick = () => {
                SoundFX.play('tap');
                strip.querySelectorAll('.day-pill').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                onSelectCallback(day);
            };
            strip.appendChild(btn);
        });
    }

    function openCategory(type) {
        state.currentCategory = type;
        document.getElementById('categoryViewTitle').textContent =
            type === 'theory' ? 'جدول النظري' : 'جدول العملي';
        document.getElementById('categoryContextPill').textContent = formatContextLabel();
        document.getElementById('categorySearchInput').value = '';

        buildDaysStrip('categoryDaysStrip', state.selectedCategoryDay, (day) => {
            state.selectedCategoryDay = day;
            renderCategorySubjects();
        });

        renderCategorySubjects();
        navigate('category');
    }

    function renderCategorySubjects() {
        const query = document.getElementById('categorySearchInput').value.trim();
        const container = document.getElementById('categorySubjectsList');
        container.innerHTML = '';

        const dayLectures = getStudentMatchingLectures(state.currentCategory).filter(lec => {
            const matchesDay = state.selectedCategoryDay === ALL_DAYS_LABEL || lec.day === state.selectedCategoryDay;
            const matchesSearch = !query || lec.name.includes(query) || lec.doctor.includes(query);
            return matchesDay && matchesSearch;
        });

        if (dayLectures.length === 0) {
            const dayText = state.selectedCategoryDay === ALL_DAYS_LABEL ? 'في الأيام كلها' : `في يوم <b>${state.selectedCategoryDay}</b>`;
            container.innerHTML = `
                <div style="grid-column:1/-1; text-align:center; padding:36px; background:var(--bg-card); border-radius:18px; border:1px solid var(--border-hairline); color:var(--text-secondary);">
                    لا توجد محاضرات ${dayText} لهذا الاختيار.
                </div>`;
            return;
        }

        dayLectures.forEach(lec => {
            const item = document.createElement('div');
            item.className = 'subject-item-card';
            item.onclick = () => openLectureModal(lec);
            const dayTag = state.selectedCategoryDay === ALL_DAYS_LABEL ? `📅 ${lec.day} • ` : '';
            item.innerHTML = `
                <div>
                    <h4>${lec.name}</h4>
                    <p>${dayTag}⏰ ${lec.time} • 👨‍🏫 ${lec.doctor}</p>
                </div>
                <div class="view-ic"><i data-lucide="eye"></i></div>
            `;
            container.appendChild(item);
        });
        refreshIcons();
    }

    function openGeneral() {
        document.getElementById('generalContextPill').textContent = formatContextLabel();
        renderGeneralGallery();

        buildDaysStrip('generalDaysStrip', state.selectedGeneralDay, (day) => {
            state.selectedGeneralDay = day;
            renderGeneralDayLectures();
        });

        renderGeneralDayLectures();
        navigate('general');
    }

    function renderGeneralGallery() {
        const box = document.getElementById('generalGalleryBox');
        const grid = document.getElementById('generalGalleryGrid');
        grid.innerHTML = '';

        if (state.images.length === 0) {
            box.style.display = 'none';
            return;
        }

        box.style.display = 'block';
        state.images.forEach(img => {
            const tile = document.createElement('div');
            tile.className = 'gallery-tile';
            tile.onclick = () => openLightbox(img.src, img.caption);
            tile.innerHTML = `
                <div class="gallery-img-box"><img src="${img.src}" alt="جدول" loading="lazy"></div>
                ${img.caption ? `<div class="gallery-cap">${img.caption}</div>` : ''}
            `;
            grid.appendChild(tile);
        });
    }

    function renderGeneralDayLectures() {
        const container = document.getElementById('generalScheduleList');
        container.innerHTML = '';

        const list = getStudentMatchingLectures(null).filter(lec =>
            state.selectedGeneralDay === ALL_DAYS_LABEL || lec.day === state.selectedGeneralDay
        );

        if (list.length === 0) {
            const dayText = state.selectedGeneralDay === ALL_DAYS_LABEL ? 'في الأيام كلها' : `في يوم <b>${state.selectedGeneralDay}</b>`;
            container.innerHTML = `
                <div style="text-align:center; padding:32px; background:var(--bg-card); border-radius:16px; border:1px solid var(--border-hairline); color:var(--text-secondary);">
                    لا توجد محاضرات نظرية أو عملية ${dayText}.
                </div>`;
            return;
        }

        list.forEach(lec => {
            const isLab = lec.type === 'lab';
            const card = document.createElement('div');
            card.className = `lec-card ${isLab ? 'lab-border' : ''}`;
            card.onclick = () => openLectureModal(lec);
            card.innerHTML = `
                <div class="lec-top">
                    <span class="chip-type ${isLab ? 'chip-lab' : 'chip-theory'}">${isLab ? 'عملي' : 'نظري'} • ${lec.day}</span>
                    <span class="lec-time">⏰ ${lec.time}</span>
                </div>
                <h4>${lec.name}</h4>
                <div class="lec-meta">
                    <span>👨‍🏫 ${lec.doctor}</span>
                    <span>📍 ${lec.location}</span>
                </div>
            `;
            container.appendChild(card);
        });
    }

    function openLectureModal(lec) {
        SoundFX.play('success');
        const badge = document.getElementById('modalLecTypeBadge');
        badge.textContent = lec.type === 'lab' ? 'مختبر عملي' : 'محاضرة نظرية';
        badge.className = `chip-type ${lec.type === 'lab' ? 'chip-lab' : 'chip-theory'}`;

        document.getElementById('modalLecName').textContent = lec.name;
        document.getElementById('modalLecContext').textContent = `${lec.stage} • ${lec.section} • ${lec.shift}`;
        document.getElementById('modalLecDay').textContent = lec.day;
        document.getElementById('modalLecTime').textContent = lec.time;
        document.getElementById('modalLecDoctor').textContent = lec.doctor;
        document.getElementById('modalLecLocation').textContent = lec.location;

        document.getElementById('lectureModal').classList.add('active');
    }

    function openLightbox(src, title) {
        SoundFX.play('tap');
        document.getElementById('lightboxImage').src = src;
        document.getElementById('lightboxTitle').textContent = title || 'صورة الجدول';
        document.getElementById('lightboxDownload').href = src;
        document.getElementById('lightboxModal').classList.add('active');
    }
    function closeLightbox() { SoundFX.play('tap'); document.getElementById('lightboxModal').classList.remove('active'); }
    function closeLightboxBackdrop(e) { if (e.target.id === 'lightboxModal') closeLightbox(); }

    function openAdminModal() {
        SoundFX.play('tap');
        if (state.adminUser) {
            renderAdminMetaTags();
            renderAdminGalleryThumbs();
            renderAdminLecturesList();
            renderAdminStudentsList();
            navigate('admin');
            return;
        }
        document.getElementById('adminEmailInput').value = '';
        document.getElementById('adminPasswordInput').value = '';
        document.getElementById('authSheet').classList.add('active');
        setTimeout(() => document.getElementById('adminEmailInput').focus(), 180);
    }

    function verifyAdminLogin() {
        const email = document.getElementById('adminEmailInput').value.trim();
        const password = document.getElementById('adminPasswordInput').value;

        if (!email || !password) {
            SoundFX.play('alert');
            notify('أدخل البريد الإلكتروني وكلمة المرور', true);
            return;
        }

        signInWithEmailAndPassword(auth, email, password)
            .then((cred) => {
                state.adminUser = cred.user;
                SoundFX.play('success');
                closeSheet('authSheet');
                renderAdminMetaTags();
                renderAdminGalleryThumbs();
                renderAdminLecturesList();
                renderAdminStudentsList();
                navigate('admin');
                notify('تم تسجيل الدخول بنجاح');
            })
            .catch(() => {
                SoundFX.play('alert');
                notify('بيانات الدخول غير صحيحة أو الحساب غير موجود في Firebase', true);
            });
    }

    function logoutAdmin() {
        SoundFX.play('tap');
        signOut(auth)
            .then(() => {
                state.adminUser = null;
                navigate('home');
                notify('تم تسجيل الخروج');
            })
            .catch(() => {
                navigate('home');
            });
    }

    function addMetaItem(groupKey, inputId) {
        const val = document.getElementById(inputId).value.trim();
        if (!val) {
            SoundFX.play('alert');
            notify('اكتب القيمة أولاً', true);
            return;
        }
        if (state.meta[groupKey].includes(val)) {
            notify('هذه القيمة مضافة مسبقاً', true);
            return;
        }
        state.meta[groupKey].push(val);
        document.getElementById(inputId).value = '';
        SoundFX.play('success');
        pushActivityNotification('add', 'إضافة تصنيف دراسي جديد', `تمت إضافة: ${val}`);
        persistAll();
        notify('تمت الإضافة بنجاح');
    }

    function openEditMetaModal(groupKey, oldValue) {
        SoundFX.play('tap');
        state.editingMeta = { groupKey, oldValue };
        const groupTitle = groupKey === 'stages' ? 'المرحلة الدراسية' : groupKey === 'sections' ? 'الشعبة الدراسية' : 'الفرع';
        document.getElementById('editMetaSheetTitle').textContent = `تعديل ${groupTitle}`;
        document.getElementById('editMetaValueInput').value = oldValue;
        document.getElementById('editMetaSheet').classList.add('active');
        setTimeout(() => document.getElementById('editMetaValueInput').focus(), 180);
    }

    function saveMetaEdit() {
        const { groupKey, oldValue } = state.editingMeta;
        const newValue = document.getElementById('editMetaValueInput').value.trim();
        if (!groupKey || !oldValue) return;

        if (!newValue) {
            SoundFX.play('alert');
            notify('اكتب الاسم الجديد أولاً', true);
            return;
        }

        if (newValue !== oldValue && state.meta[groupKey].includes(newValue)) {
            SoundFX.play('alert');
            notify('هذا الاسم موجود مسبقاً', true);
            return;
        }

        const idx = state.meta[groupKey].indexOf(oldValue);
        if (idx !== -1) {
            state.meta[groupKey][idx] = newValue;
        }

        state.lectures.forEach(lec => {
            if (groupKey === 'stages' && lec.stage === oldValue) lec.stage = newValue;
            if (groupKey === 'sections' && lec.section === oldValue) lec.section = newValue;
            if (groupKey === 'shifts' && lec.shift === oldValue) lec.shift = newValue;
        });

        state.students.forEach(st => {
            if (groupKey === 'stages' && st.stage === oldValue) st.stage = newValue;
            if (groupKey === 'sections' && st.section === oldValue) st.section = newValue;
            if (groupKey === 'shifts' && st.shift === oldValue) st.shift = newValue;
        });

        if (groupKey === 'stages' && state.selectedStage === oldValue) state.selectedStage = newValue;
        if (groupKey === 'sections' && state.selectedSection === oldValue) state.selectedSection = newValue;
        if (groupKey === 'shifts' && state.selectedShift === oldValue) state.selectedShift = newValue;

        if (state.pinnedStudent && state.pinnedStudent.pinned) {
            if (groupKey === 'stages' && state.pinnedStudent.stage === oldValue) state.pinnedStudent.stage = newValue;
            if (groupKey === 'sections' && state.pinnedStudent.section === oldValue) state.pinnedStudent.section = newValue;
            if (groupKey === 'shifts' && state.pinnedStudent.shift === oldValue) state.pinnedStudent.shift = newValue;
            savePinnedStudentToStorage(state.pinnedStudent);
        }

        SoundFX.play('success');
        pushActivityNotification('edit', 'تعديل بيانات دراسية', `تم تعديل "${oldValue}" إلى "${newValue}"`);
        persistAll();
        closeSheet('editMetaSheet');
        notify('تم تعديل الخيار بنجاح');
    }

    function removeMetaItem(groupKey, value) {
        if (state.meta[groupKey].length <= 1) {
            SoundFX.play('alert');
            notify('يجب الإبقاء على خيار واحد على الأقل', true);
            return;
        }
        state.meta[groupKey] = state.meta[groupKey].filter(v => v !== value);
        SoundFX.play('tap');
        pushActivityNotification('edit', 'حذف تصنيف دراسي', `تم حذف: ${value}`);
        persistAll();
        notify('تم الحذف');
    }

    function renderAdminMetaTags() {
        const renderBox = (key, targetId) => {
            const box = document.getElementById(targetId);
            box.innerHTML = '';
            state.meta[key].forEach(val => {
                const safeVal = val.replace(/'/g, "\\'");
                const tag = document.createElement('span');
                tag.className = 'meta-tag';
                tag.innerHTML = `
                    <span>${val}</span>
                    <button type="button" class="meta-tag-edit" onclick="app.openEditMetaModal('${key}', '${safeVal}')">تعديل</button>
                    <button type="button" class="meta-tag-del" onclick="app.removeMetaItem('${key}', '${safeVal}')">×</button>
                `;
                box.appendChild(tag);
            });
        };
        renderBox('stages', 'adminStagesTags');
        renderBox('sections', 'adminSectionsTags');
        renderBox('shifts', 'adminShiftsTags');
    }

    function onImageFileSelected(e) {
        const file = e.target.files[0];
        if (!file) return;
        document.getElementById('imgFileLabelText').textContent = file.name;

        const reader = new FileReader();
        reader.onload = ev => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const maxSide = 1350;
                let w = img.width, h = img.height;
                if (w > maxSide || h > maxSide) {
                    if (w > h) { h = Math.round((h * maxSide) / w); w = maxSide; }
                    else { w = Math.round((w * maxSide) / h); h = maxSide; }
                }
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                state.pendingImg = canvas.toDataURL('image/jpeg', 0.82);
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    }

    function publishGeneralImage() {
        if (!state.pendingImg) {
            SoundFX.play('alert');
            notify('اختر صورة أولاً', true);
            return;
        }
        const caption = document.getElementById('imgCaptionInput').value.trim();
        state.images.unshift({ id: Date.now(), src: state.pendingImg, caption });
        state.pendingImg = null;
        document.getElementById('imgCaptionInput').value = '';
        document.getElementById('imgFileInput').value = '';
        document.getElementById('imgFileLabelText').textContent = 'اختر صورة من الجهاز';
        SoundFX.play('success');
        pushActivityNotification('image', 'إضافة صورة جدول عام', caption || 'تم نشر صورة جديدة في الجدول العام');
        persistAll();
        notify('تم نشر الصورة في الجدول العام');
    }

    function deleteGeneralImg(id) {
        state.images = state.images.filter(i => i.id !== id);
        SoundFX.play('tap');
        pushActivityNotification('edit', 'حذف صورة جدول', 'تم حذف صورة من الجدول العام');
        persistAll();
        notify('تم حذف الصورة');
    }

    function renderAdminGalleryThumbs() {
        const grid = document.getElementById('adminGalleryThumbs');
        grid.innerHTML = '';
        state.images.forEach(img => {
            const card = document.createElement('div');
            card.className = 'thumb-card';
            card.innerHTML = `<img src="${img.src}" alt=""><button class="thumb-del" onclick="app.deleteGeneralImg(${img.id})">×</button>`;
            grid.appendChild(card);
        });
    }

    function saveLecture() {
        const id = document.getElementById('editLectureId').value;
        const type = document.getElementById('lecType').value;
        const name = document.getElementById('lecName').value.trim();
        const stage = document.getElementById('lecStage').value;
        const section = document.getElementById('lecSection').value;
        const shift = document.getElementById('lecShift').value;
        const day = document.getElementById('lecDay').value;
        const time = document.getElementById('lecTime').value.trim();
        const doctor = document.getElementById('lecDoctor').value.trim();
        const location = document.getElementById('lecLocation').value.trim();

        if (!name || !time || !doctor || !location) {
            SoundFX.play('alert');
            notify('يرجى ملء جميع حقول المحاضرة', true);
            return;
        }

        const typeLabel = type === 'lab' ? 'عملي' : 'نظري';

        if (id) {
            const idx = state.lectures.findIndex(l => l.id == id);
            if (idx !== -1) state.lectures[idx] = { id: Number(id), type, name, stage, section, shift, day, time, doctor, location };
            pushActivityNotification(
                'edit',
                `تعديل محاضرة (${typeLabel}): ${name}`,
                `${stage} • ${section} • ${shift} | ${day} (${time}) - ${location}`,
                { stage, section, shift }
            );
            notify('تم تعديل المحاضرة بنجاح');
        } else {
            state.lectures.unshift({ id: Date.now(), type, name, stage, section, shift, day, time, doctor, location });
            pushActivityNotification(
                'add',
                `إضافة محاضرة (${typeLabel}): ${name}`,
                `${stage} • ${section} • ${shift} | ${day} (${time}) - ${location}`,
                { stage, section, shift }
            );
            notify('تمت إضافة المحاضرة بنجاح');
        }

        SoundFX.play('success');
        persistAll();
        resetLectureForm();
    }

    function editLecture(id) {
        SoundFX.play('tap');
        const lec = state.lectures.find(l => l.id === id);
        if (!lec) return;

        document.getElementById('editLectureId').value = lec.id;
        document.getElementById('lecType').value = lec.type;
        document.getElementById('lecName').value = lec.name;
        document.getElementById('lecStage').value = lec.stage;
        document.getElementById('lecSection').value = lec.section;
        document.getElementById('lecShift').value = lec.shift;
        document.getElementById('lecDay').value = lec.day;
        document.getElementById('lecTime').value = lec.time;
        document.getElementById('lecDoctor').value = lec.doctor;
        document.getElementById('lecLocation').value = lec.location;

        document.getElementById('lectureFormTitle').textContent = 'تعديل المحاضرة';
        document.getElementById('saveLectureBtnText').textContent = 'حفظ التعديلات';
        document.getElementById('cancelLectureEditBtn').style.display = 'block';
        document.getElementById('lectureFormTitle').scrollIntoView({ behavior: 'smooth' });
    }

    function deleteLecture(id) {
        if (confirm('هل تريد حذف هذه المحاضرة؟')) {
            SoundFX.play('alert');
            const targetLec = state.lectures.find(l => l.id === id);
            state.lectures = state.lectures.filter(l => l.id !== id);
            pushActivityNotification(
                'edit',
                `حذف محاضرة: ${targetLec ? targetLec.name : 'محاضرة'}`,
                targetLec ? `${targetLec.stage} • ${targetLec.section} • ${targetLec.shift} | ${targetLec.day}` : 'تم حذف محاضرة من الجدول',
                targetLec ? { stage: targetLec.stage, section: targetLec.section, shift: targetLec.shift } : null
            );
            persistAll();
            notify('تم حذف المحاضرة');
        }
    }

    function resetLectureForm() {
        document.getElementById('editLectureId').value = '';
        document.getElementById('lecName').value = '';
        document.getElementById('lecTime').value = '';
        document.getElementById('lecDoctor').value = '';
        document.getElementById('lecLocation').value = '';
        document.getElementById('lectureFormTitle').textContent = 'إضافة محاضرة جديدة';
        document.getElementById('saveLectureBtnText').textContent = 'حفظ المحاضرة';
        document.getElementById('cancelLectureEditBtn').style.display = 'none';
    }

    function renderAdminLecturesList() {
        const list = document.getElementById('adminLecturesList');
        document.getElementById('adminLecturesCount').textContent = state.lectures.length;
        list.innerHTML = '';

        state.lectures.forEach(lec => {
            const isLab = lec.type === 'lab';
            const row = document.createElement('div');
            row.className = 'admin-row';
            row.innerHTML = `
                <div>
                    <span class="chip-type ${isLab ? 'chip-lab' : 'chip-theory'}">${isLab ? 'عملي' : 'نظري'}</span>
                    <h4 style="font-size:0.96rem; margin:4px 0 2px;">${lec.name}</h4>
                    <small style="color:var(--text-secondary);">${lec.stage} • ${lec.section} • ${lec.shift} | ${lec.day} (${lec.time})</small>
                </div>
                <div class="row-btns">
                    <button class="sm-btn sm-edit" onclick="app.editLecture(${lec.id})">تعديل</button>
                    <button class="sm-btn sm-del" onclick="app.deleteLecture(${lec.id})">حذف</button>
                </div>
            `;
            list.appendChild(row);
        });
    }

    function closeSheet(id) { SoundFX.play('tap'); document.getElementById(id).classList.remove('active'); }
    function closeSheetBackdrop(e, id) { if (e.target.id === id) closeSheet(id); }

    function initSwipeClose() {
        let startY = 0;
        document.querySelectorAll('.sheet-card').forEach(card => {
            card.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
            card.addEventListener('touchend', e => {
                if (e.changedTouches[0].clientY - startY > 85) {
                    card.parentElement.classList.remove('active');
                }
            }, { passive: true });
        });
    }

    function init() {
        applyTheme(state.theme);
        initRealtimeSync();
        syncLiveViews();
        initSpotlight();
        initSwipeClose();
        initSecretF3Shortcut();
        refreshIcons();
    }

    document.addEventListener('DOMContentLoaded', init);

    return {
        navigate,
        openPickerSheet,
        pinStudentProfile,
        openTechSupportSheet,
        sendTechSupportEmail,
        saveAdminStudent,
        editAdminStudent,
        deleteAdminStudent,
        resetAdminStudentForm,
        exportStudentsPdf,
        publishBroadcastAnnouncement,
        dismissBroadcastModal,
        openNotificationsSheet,
        markAllNotificationsRead,
        openCategory,
        renderCategorySubjects,
        openGeneral,
        openAdminModal,
        verifyAdminLogin,
        logoutAdmin,
        addMetaItem,
        openEditMetaModal,
        saveMetaEdit,
        removeMetaItem,
        onImageFileSelected,
        publishGeneralImage,
        deleteGeneralImg,
        openLightbox,
        closeLightbox,
        closeLightboxBackdrop,
        saveLecture,
        editLecture,
        deleteLecture,
        resetLectureForm,
        closeSheet,
        closeSheetBackdrop,
        toggleTheme,
        toggleSound,
        handleRipple
    };
})();

// 1. إخفاء الهيدر بسلاسة عند التمرير للأسفل وإظهاره عند الصعود
(function initSmoothHeaderScroll() {
  let lastScrollY = window.scrollY || 0;
  let ticking = false;

  function getHeaderElement() {
    return document.querySelector("header, .top-header, .site-header");
  }

  function updateHeader() {
    const headerEl = getHeaderElement();
    if (!headerEl) {
      ticking = false;
      return;
    }

    const currentY = window.scrollY || 0;
    const delta = currentY - lastScrollY;

    if (currentY > 75 && delta > 4) {
      headerEl.classList.add("header-hidden");
    } else if (delta < -4 || currentY <= 30) {
      headerEl.classList.remove("header-hidden");
    }

    lastScrollY = currentY <= 0 ? 0 : currentY;
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        window.requestAnimationFrame(updateHeader);
        ticking = true;
      }
    },
    { passive: true }
  );
})();

// 2. تحسين إغلاق النوافذ المنبثقة (الضغط خارج النافذة أو السحب للأسفل)
(function initModalDismissHelpers() {
  function closeModalContainer(container) {
    if (!container) return;
    container.classList.remove("open", "active", "show", "visible");
    if (container.style.display === "block" || container.style.display === "flex") {
      container.style.display = "none";
    }
    document.body.classList.remove("modal-open", "no-scroll", "overflow-hidden");
    document.body.style.overflow = "";
  }

  document.addEventListener("click", (event) => {
    const backdrop = event.target.closest(".modal-backdrop, .sheet-backdrop, .modal-overlay");
    if (backdrop && event.target === backdrop) {
      closeModalContainer(backdrop);
    }
  });

  let touchStartY = 0;
  let activeSheet = null;

  document.addEventListener(
    "touchstart",
    (event) => {
      const sheet = event.target.closest(".bottom-sheet, .sheet-content, .modal-content");
      if (!sheet) return;
      if (sheet.scrollTop <= 0) {
        touchStartY = event.touches[0].clientY;
        activeSheet = sheet;
      } else {
        activeSheet = null;
      }
    },
    { passive: true }
  );

  document.addEventListener(
    "touchend",
    (event) => {
      if (!activeSheet) return;
      const touchEndY = event.changedTouches[0].clientY;
      if (touchEndY - touchStartY > 110) {
        const container =
          activeSheet.closest(".modal-backdrop, .sheet-backdrop, .modal-overlay") || activeSheet;
        closeModalContainer(container);
      }
      activeSheet = null;
    },
    { passive: true }
  );
})();

// 3. استبدال الإيموجيز القديمة بأخرى أنظف وأحدث داخل الواجهة
(function upgradeModernEmojis() {
  const emojiMap = [
    ["⏰", "🕒"],
    ["⏱️", "⏳"],
    ["⏲️", "🕒"],
    ["👨‍🏫", "🧑‍🏫"],
    ["📍", "🏛️"],
    ["📌", "🏛️"],
    ["👁️", "🔍"],
    ["✨", "✦"]
  ];

  function replaceInTextNodes(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parentTag = node.parentElement ? node.parentElement.tagName : "";
        if (parentTag === "SCRIPT" || parentTag === "STYLE" || parentTag === "INPUT" || parentTag === "TEXTAREA") {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let currentNode;
    while ((currentNode = walker.nextNode())) {
      let text = currentNode.nodeValue;
      let changed = false;
      for (const [oldEmoji, newEmoji] of emojiMap) {
        if (text.includes(oldEmoji)) {
          text = text.split(oldEmoji).join(newEmoji);
          changed = true;
        }
      }
      if (changed) {
        currentNode.nodeValue = text;
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    replaceInTextNodes(document.body);
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
            replaceInTextNodes(node);
          }
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
window.app = app;