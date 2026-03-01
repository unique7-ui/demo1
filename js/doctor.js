document.addEventListener('DOMContentLoaded', () => {
    // Auth Check
    const user = DB.getCurrentUser();
    if (!user || user.role !== 'doctor') {
        window.location.href = 'index.html';
        return;
    }

    // Initialize UI
    document.getElementById('docName').textContent = user.name;
    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', dateOptions);

    loadDoctorData();
});

// Tab Switching
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    document.getElementById(`tab-${tabId}`).classList.add('active');
    event.currentTarget.classList.add('active');

    // Update Page Title
    const titles = {
        'dashboard': 'Doctor Dashboard',
        'patients': 'My Patients',
        'appointments': 'Appointments',
        'routines': 'Routine Management'
    };
    document.getElementById('pageTitle').textContent = titles[tabId];
}

function loadDoctorData() {
    const user = DB.getCurrentUser();
    const doctorObj = DB.getById('doctors', user.id);
    const allPatients = DB.getCollection('patients');
    const allAppointments = DB.getCollection('appointments');

    // Filter data for this doctor
    const myPatients = allPatients.filter(p => p.assignedDoctor === user.id);
    const myAppointments = allAppointments.filter(a => a.doctorId === user.id);

    // Update Stats
    document.getElementById('totalPatients').textContent = myPatients.length;
    document.getElementById('todayAppointments').textContent = myAppointments.length;

    // Render Patients List
    renderPatientsList(myPatients);

    // Render Appointments
    renderAppointments(myAppointments, myPatients);

    // Load Routines
    if (doctorObj.routines) {
        document.getElementById('breakStart').value = doctorObj.routines.breakStart || '';
        document.getElementById('breakEnd').value = doctorObj.routines.breakEnd || '';
        document.getElementById('exerciseAlerts').checked = doctorObj.routines.exerciseAlerts || false;
    }
}

function renderPatientsList(patients) {
    const tbody = document.querySelector('#patientsListTable tbody');
    tbody.innerHTML = '';

    if (patients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No patients assigned yet.</td></tr>';
        return;
    }

    patients.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="patient-cell">
                    <img src="${p.avatar}" alt="${p.name}">
                    <span class="text-bold">${p.name}</span>
                </div>
            </td>
            <td><span class="badge" style="margin:0">${p.disease || 'General'}</span></td>
            <td>${p.age} yrs</td>
            <td>
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn btn-outline" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;" onclick="openPrescribeModal('${p.id}', '${p.name}')"><i class="fa-solid fa-pills"></i> Prescribe</button>
                    <button class="btn btn-danger" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;" onclick="dischargePatient('${p.id}')"><i class="fa-solid fa-user-minus"></i> Discharge</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function renderAppointments(appointments, patients) {
    const dashTbody = document.querySelector('#upcomingTable tbody');
    const allTbody = document.querySelector('#allAppointmentsTable tbody');

    dashTbody.innerHTML = '';
    allTbody.innerHTML = '';

    if (appointments.length === 0) {
        const emptyRow = '<tr><td colspan="4">No appointments found.</td></tr>';
        dashTbody.innerHTML = emptyRow;
        allTbody.innerHTML = emptyRow;
        return;
    }

    appointments.forEach(a => {
        const patientObj = patients.find(p => p.id === a.patientId);
        if (!patientObj) return;

        const pName = patientObj.name;
        const pAvatar = patientObj.avatar;
        const statusBadgeStyle = a.status === 'upcoming' ? 'bg-blue-light text-primary' : 'bg-green-light text-secondary';

        const rowHtmlDash = `
            <td>
                <div class="patient-cell">
                    <img src="${pAvatar}" alt="${pName}">
                    <span>${pName}</span>
                </div>
            </td>
            <td style="color: var(--clr-gray)"><i class="fa-regular fa-calendar"></i> ${a.date} <br> <i class="fa-regular fa-clock"></i> ${a.time}</td>
            <td><span class="badge ${statusBadgeStyle}" style="margin:0; text-transform: capitalize;">${a.status}</span></td>
            <td><button class="btn btn-primary" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;" onclick="showNotification('Started', 'Consultation with ${pName} started.')">Start</button></td>
        `;

        const rowHtmlAll = `
            <td>
                <div class="patient-cell">
                    <img src="${pAvatar}" alt="${pName}">
                    <span>${pName}</span>
                </div>
            </td>
            <td style="color: var(--clr-gray)"><i class="fa-regular fa-calendar"></i> ${a.date} <br> <i class="fa-regular fa-clock"></i> ${a.time}</td>
            <td><span class="badge ${statusBadgeStyle}" style="margin:0; text-transform: capitalize;">${a.status}</span></td>
            <td><button class="btn btn-outline" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;" onclick="openEditApptModal('${a.id}', '${a.date}', '${a.time}')"><i class="fa-solid fa-pen"></i> Edit</button></td>
        `;

        const trDash = document.createElement('tr');
        trDash.innerHTML = rowHtmlDash;
        dashTbody.appendChild(trDash);

        const trAll = document.createElement('tr');
        trAll.innerHTML = rowHtmlAll;
        allTbody.appendChild(trAll);
    });
}

// Handle Routine Save
document.getElementById('routineForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();

    const routines = {
        breakStart: document.getElementById('breakStart').value,
        breakEnd: document.getElementById('breakEnd').value,
        exerciseAlerts: document.getElementById('exerciseAlerts').checked
    };

    if (DB.updateById('doctors', user.id, { routines })) {
        showNotification('Success', 'Routine schedule updated successfully.', 'success');
    } else {
        showNotification('Error', 'Failed to update routine.', 'error');
    }
});

// Modal Logic
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// ----------------------------------------
// APPOINTMENT MANAGEMENT
// ----------------------------------------
function openEditApptModal(id, date, time) {
    document.getElementById('editApptId').value = id;
    document.getElementById('editApptDate').value = date;
    document.getElementById('editApptTime').value = time;
    document.getElementById('editApptModal').classList.add('active');
}

document.getElementById('editApptForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('editApptId').value;
    const date = document.getElementById('editApptDate').value;
    const time = document.getElementById('editApptTime').value;

    if (DB.updateById('appointments', id, { date, time })) {
        showNotification('Updated', 'Appointment rescheduled.', 'success');
        closeModal('editApptModal');
        loadDoctorData();
    }
});

function deleteAppointment() {
    const id = document.getElementById('editApptId').value;
    let appoints = DB.getCollection('appointments');
    appoints = appoints.filter(a => a.id !== id);
    DB.saveCollection('appointments', appoints);

    showNotification('Cancelled', 'Appointment has been cancelled.', 'info');
    closeModal('editApptModal');
    loadDoctorData();
}

// ----------------------------------------
// PATIENT MANAGEMENT
// ----------------------------------------

function openAddPatientModal() {
    document.getElementById('addPatientModal').classList.add('active');
}

document.getElementById('addPatientForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();

    const name = document.getElementById('newPatientName').value;
    const email = document.getElementById('newPatientEmail').value;
    const age = document.getElementById('newPatientAge').value;
    const disease = document.getElementById('newPatientDisease').value;

    // Register the new patient in the system
    const newPatient = DB.registerUser('patient', {
        name, email, password: 'password123' // default password
    });

    // Update patient fields with the additional info
    DB.updateById('patients', newPatient.id, {
        age: parseInt(age),
        disease: disease,
        assignedDoctor: user.id
    });

    // Add to doctor's patient list
    let doctor = DB.getById('doctors', user.id);
    if (!doctor.patients) doctor.patients = [];
    doctor.patients.push(newPatient.id);
    DB.updateById('doctors', user.id, { patients: doctor.patients });

    showNotification('Patient Added', `${name} has been registered and added to your care.`, 'success');
    closeModal('addPatientModal');
    document.getElementById('addPatientForm').reset();

    // Reload the view
    loadDoctorData();
});

function dischargePatient(patientId) {
    if (!confirm('Are you sure you want to discharge this patient? They will be removed from your list.')) return;

    const user = DB.getCurrentUser();
    let doctor = DB.getById('doctors', user.id);
    let patient = DB.getById('patients', patientId);

    // Remove from doctor's list
    doctor.patients = doctor.patients.filter(id => id !== patientId);
    DB.updateById('doctors', user.id, { patients: doctor.patients });

    // Unassign doctor from patient
    DB.updateById('patients', patientId, { assignedDoctor: null });

    showNotification('Discharged', 'Patient has been removed from your care.', 'success');
    loadDoctorData();
}

// ----------------------------------------
// PRESCRIPTIONS
// ----------------------------------------
function openPrescribeModal(patientId, patientName) {
    document.getElementById('prescribePatientId').value = patientId;
    document.getElementById('prescribePatientName').textContent = patientName;

    // Populate medicine select
    const meds = DB.getCollection('medicines');
    const select = document.getElementById('prescribeMedSelect');
    select.innerHTML = '<option value="">-- Choose Medicine --</option>';
    meds.forEach(m => {
        select.innerHTML += `<option value="${m.id}">${m.name} (${m.type})</option>`;
    });

    document.getElementById('prescribeModal').classList.add('active');
}

document.getElementById('prescribeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const patientId = document.getElementById('prescribePatientId').value;
    const medId = document.getElementById('prescribeMedSelect').value;
    const instructions = document.getElementById('prescribeInstructions').value;

    const patient = DB.getById('patients', patientId);
    const med = DB.getById('medicines', medId);

    if (!patient.prescriptions) patient.prescriptions = [];
    patient.prescriptions.push({
        id: 'rx_' + Date.now(),
        medId: medId,
        medName: med.name,
        instructions: instructions,
        date: new Date().toLocaleDateString()
    });

    DB.updateById('patients', patientId, { prescriptions: patient.prescriptions });

    showNotification('Prescribed', `Added ${med.name} to patient's prescriptions.`, 'success');
    closeModal('prescribeModal');
    document.getElementById('prescribeForm').reset();
});
