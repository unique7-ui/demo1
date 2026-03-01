document.addEventListener('DOMContentLoaded', () => {
    // Auth Check
    const user = DB.getCurrentUser();
    if (!user || user.role !== 'patient') {
        window.location.href = 'index.html';
        return;
    }

    // Initialize UI
    document.getElementById('patName').textContent = user.name;
    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', dateOptions);

    loadPatientData();
});

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    document.getElementById(`tab-${tabId}`).classList.add('active');
    event.currentTarget.classList.add('active');

    const titles = {
        'overview': 'Patient Overview',
        'appointments': 'My Appointments',
        'pharmacy': 'Pharmacy Shop',
        'routines': 'Health Reminders'
    };
    document.getElementById('pageTitle').textContent = titles[tabId];
}

function loadPatientData() {
    const user = DB.getCurrentUser();
    const patientObj = DB.getById('patients', user.id);
    const docObj = DB.getById('doctors', patientObj.assignedDoctor);
    const allAppointments = DB.getCollection('appointments');
    const medicines = DB.getCollection('medicines');

    // Set Diagnosis Info
    document.getElementById('currentDisease').textContent = patientObj.disease || 'General Health';
    document.getElementById('assignedDocName').textContent = docObj ? docObj.name : 'Not Assigned';
    document.getElementById('bookDocName').value = docObj ? docObj.name : '';

    // Set Appointments
    const myAppointments = allAppointments.filter(a => a.patientId === user.id);
    renderAppointments(myAppointments, docObj);

    // Set Routines
    if (patientObj.routines) {
        document.getElementById('medTime').value = patientObj.routines.medicineTime || '';
        document.getElementById('exerciseTime').value = patientObj.routines.exerciseTime || '';
        document.getElementById('medTimeDisplay').textContent = `Medicine: ${patientObj.routines.medicineTime || '--:--'}`;
        document.getElementById('exerciseTimeDisplay').textContent = `Exercise: ${patientObj.routines.exerciseTime || '--:--'}`;
    }

    // Load Pharmacy
    renderPharmacy(medicines);
}

function renderAppointments(appointments, doctor) {
    const dashTbody = document.querySelector('#upcomingTable tbody');
    const allTbody = document.querySelector('#allAppointmentsTable tbody');

    dashTbody.innerHTML = '';
    allTbody.innerHTML = '';

    if (appointments.length === 0) {
        const emptyRow = '<tr><td colspan="3">No upcoming appointments.</td></tr>';
        dashTbody.innerHTML = emptyRow;
        allTbody.innerHTML = '<tr><td colspan="4">No appointments found.</td></tr>';
        return;
    }

    appointments.forEach(a => {
        const statusBadgeStyle = a.status === 'upcoming' ? 'bg-blue-light text-primary' : 'bg-green-light text-secondary';
        const docName = doctor ? doctor.name : 'Unknown';

        const rowHtml = `
            <td><strong>${docName}</strong></td>
            <td>${a.date} at ${a.time}</td>
            <td><span class="badge ${statusBadgeStyle}" style="margin:0; text-transform: capitalize;">${a.status}</span></td>
        `;

        const trDash = document.createElement('tr');
        trDash.innerHTML = rowHtml;
        dashTbody.appendChild(trDash);

        const trAll = document.createElement('tr');
        trAll.innerHTML = `
            <td><strong>${docName}</strong></td>
            <td>${a.date}</td>
            <td>${a.time}</td>
            <td><span class="badge ${statusBadgeStyle}" style="margin:0; text-transform: capitalize;">${a.status}</span></td>
        `;
        allTbody.appendChild(trAll);
    });
}

function renderPharmacy(medicines) {
    const grid = document.getElementById('medShopGrid');
    const myMedsGrid = document.getElementById('myMedsGrid');
    grid.innerHTML = '';
    myMedsGrid.innerHTML = '';

    const user = DB.getCurrentUser();
    const patientObj = DB.getById('patients', user.id);

    // Render My Actives (Prescriptions + Bought)
    let myMedsCount = 0;

    // 1. Prescriptions
    if (patientObj.prescriptions && patientObj.prescriptions.length > 0) {
        patientObj.prescriptions.forEach(rx => {
            myMedsCount++;
            myMedsGrid.innerHTML += `
                <div class="med-card" style="border-color: var(--clr-primary); background: var(--clr-primary-light);">
                    <h4 class="text-primary">${rx.medName}</h4>
                    <p class="text-bold" style="font-size: 0.85rem; margin-top: 5px;">Rx Instructions:</p>
                    <p style="font-size: 0.85rem; color: var(--clr-gray);">${rx.instructions}</p>
                    <span class="badge bg-blue-light mt-4" style="font-size: 0.7rem;">Prescribed on ${rx.date}</span>
                </div>
            `;
        });
    }

    // 2. Bought Medicines
    if (patientObj.medicinesOwned && patientObj.medicinesOwned.length > 0) {
        patientObj.medicinesOwned.forEach(med => {
            myMedsCount++;
            myMedsGrid.innerHTML += `
                <div class="med-card">
                    <h4>${med.name}</h4>
                    <span class="badge bg-green-light mt-4" style="font-size: 0.7rem;">Purchased OTC</span>
                </div>
            `;
        });
    }

    if (myMedsCount === 0) {
        myMedsGrid.innerHTML = '<p class="text-gray" style="padding: 1rem;">No active prescriptions or purchased medicines.</p>';
    }

    // Render Shop
    medicines.forEach(m => {
        const div = document.createElement('div');
        div.className = 'med-card';
        div.innerHTML = `
            <i class="fa-solid ${m.image}"></i>
            <h4>${m.name}</h4>
            <p class="text-gray" style="font-size: 0.85rem; margin-bottom: 1rem;">${m.type}</p>
            <h3 class="text-secondary" style="margin-bottom: 1rem;">$${m.price.toFixed(2)}</h3>
            <button class="btn btn-outline btn-full" onclick="buyMedicine('${m.id}', '${m.name}')">Buy Now</button>
        `;
        grid.appendChild(div);
    });
}

function buyMedicine(medId, medName) {
    const user = DB.getCurrentUser();
    let patient = DB.getById('patients', user.id);

    if (!patient.medicinesOwned) patient.medicinesOwned = [];
    patient.medicinesOwned.push({ id: medId, name: medName });

    DB.updateById('patients', user.id, { medicinesOwned: patient.medicinesOwned });

    showNotification('Purchase Successful', `You have ordered ${medName}. Home delivery initiated.`, 'success');
    loadPatientData(); // reload UI
}

// ------------------------------------
// DOCTOR SELECTION
// ------------------------------------
function showSelectDoctorModal() {
    const doctors = DB.getCollection('doctors');
    const list = document.getElementById('doctorsList');
    list.innerHTML = '';

    doctors.forEach(d => {
        list.innerHTML += `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 1rem; border: 1px solid #e2e8f0; border-radius: var(--border-radius); margin-bottom: 1rem;">
                <div style="display: flex; align-items: center; gap: 1rem;">
                    <img src="${d.avatar}" style="width: 50px; height: 50px; border-radius: 50%; object-fit: cover;">
                    <div>
                        <h4 style="margin: 0;">${d.name}</h4>
                        <p style="margin: 0; font-size: 0.85rem; color: var(--clr-gray);">${d.specialty || 'General'}</p>
                    </div>
                </div>
                <button class="btn btn-primary" style="padding: 0.4rem 1rem;" onclick="assignDoctor('${d.id}')">Select</button>
            </div>
        `;
    });

    document.getElementById('selectDocModal').classList.add('active');
}

function assignDoctor(docId) {
    const user = DB.getCurrentUser();
    let patient = DB.getById('patients', user.id);

    // Remove from old doctor
    if (patient.assignedDoctor) {
        let oldDoc = DB.getById('doctors', patient.assignedDoctor);
        if (oldDoc && oldDoc.patients) {
            oldDoc.patients = oldDoc.patients.filter(id => id !== user.id);
            DB.updateById('doctors', oldDoc.id, { patients: oldDoc.patients });
        }
    }

    // Assign to new doctor
    let newDoc = DB.getById('doctors', docId);
    if (newDoc) {
        if (!newDoc.patients) newDoc.patients = [];
        if (!newDoc.patients.includes(user.id)) {
            newDoc.patients.push(user.id);
            DB.updateById('doctors', docId, { patients: newDoc.patients });
        }
    }

    // Update patient
    DB.updateById('patients', user.id, { assignedDoctor: docId });

    showNotification('Doctor Updated', `Your primary care physician is now ${newDoc.name}.`, 'success');
    closeModal('selectDocModal');
    loadPatientData();
}

// ------------------------------------
// MODAL LOGIC
// ------------------------------------
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function showBookModal() {
    const user = DB.getCurrentUser();
    let patient = DB.getById('patients', user.id);

    if (!patient.assignedDoctor) {
        showNotification('Attention', 'Please select a Primary Care Doctor first.', 'info');
        showSelectDoctorModal();
        return;
    }

    document.getElementById('bookModal').classList.add('active');
}

document.getElementById('bookForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();
    const patientObj = DB.getById('patients', user.id);

    const newApt = {
        id: 'apt_' + Date.now(),
        doctorId: patientObj.assignedDoctor,
        patientId: user.id,
        date: document.getElementById('bookDate').value,
        time: document.getElementById('bookTime').value,
        status: 'upcoming'
    };

    const appoints = DB.getCollection('appointments');
    appoints.push(newApt);
    DB.saveCollection('appointments', appoints);

    closeBookModal();
    showNotification('Success', 'Appointment booked successfully.', 'success');
    loadPatientData(); // Reload UI
});

// Handling Routines Form
document.getElementById('patRoutineForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();

    const routines = {
        medicineTime: document.getElementById('medTime').value,
        exerciseTime: document.getElementById('exerciseTime').value
    };

    if (DB.updateById('patients', user.id, { routines })) {
        showNotification('Success', 'Health reminders updated successfully.', 'success');
        document.getElementById('medTimeDisplay').textContent = `Medicine: ${routines.medicineTime}`;
        document.getElementById('exerciseTimeDisplay').textContent = `Exercise: ${routines.exerciseTime}`;
    } else {
        showNotification('Error', 'Failed to update reminders.', 'error');
    }
});

// ------------------------------------
// CUSTOM PATIENT ENTRIES
// ------------------------------------

function openAddCustomDoctorModal() {
    document.getElementById('addCustomDoctorModal').classList.add('active');
}

document.getElementById('addCustomDoctorForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();

    const name = document.getElementById('customDocName').value;
    const specialty = document.getElementById('customDocSpecialty').value;
    const email = document.getElementById('customDocEmail').value;

    // Register the new custom doctor
    const newDoc = DB.registerUser('doctor', {
        name,
        email,
        password: 'password123',
        extras: { specialty }
    });

    // Assign to patient
    assignDoctor(newDoc.id);

    showNotification('Doctor Added', `${name} has been added and set as your primary care physician.`, 'success');
    closeModal('addCustomDoctorModal');
    document.getElementById('addCustomDoctorForm').reset();
});

function openAddCustomMedModal() {
    document.getElementById('addCustomMedModal').classList.add('active');
}

document.getElementById('addCustomMedForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = DB.getCurrentUser();
    let patientObj = DB.getById('patients', user.id);

    const medName = document.getElementById('customMedName').value;
    const instructions = document.getElementById('customMedInstructions').value;

    if (!patientObj.medicinesOwned) patientObj.medicinesOwned = [];
    patientObj.medicinesOwned.push({
        id: 'cmed_' + Date.now(),
        name: medName + (instructions ? ` (${instructions})` : '')
    });

    DB.updateById('patients', user.id, { medicinesOwned: patientObj.medicinesOwned });

    showNotification('Medicine Tracking Started', `${medName} added to your active medications.`, 'success');
    closeModal('addCustomMedModal');
    document.getElementById('addCustomMedForm').reset();
    loadPatientData();
});
