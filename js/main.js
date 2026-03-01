/**
 * Core Application Logic & Mock Database
 * Initializes localStorage with seed data if it doesn't exist.
 */

function initMockDatabase() {
    console.log("Initializing Mock Database in localStorage...");

    // Seed Doctors
    const doctors = [
        {
            id: 'doc_1',
            name: 'Dr. Sarah Smith',
            specialty: 'Cardiologist',
            avatar: 'assets/doctor_avatar.png',
            patients: ['pat_1', 'pat_3'],
            routines: { breakStart: '13:00', breakEnd: '14:00', exerciseAlerts: true }
        },
        {
            id: 'doc_2',
            name: 'Dr. John Miller',
            specialty: 'Neurologist',
            avatar: 'assets/doctor_avatar.png',
            patients: ['pat_2'],
            routines: { breakStart: '12:30', breakEnd: '13:30', exerciseAlerts: false }
        }
    ];

    // Seed Patients
    const patients = [
        {
            id: 'pat_1',
            name: 'John Doe',
            age: 34,
            avatar: 'assets/patient_avatar.png',
            assignedDoctor: 'doc_1',
            disease: 'Hypertension',
            routines: { medicineTime: '08:00', exerciseTime: '17:00' }
        },
        {
            id: 'pat_2',
            name: 'Emma Johnson',
            age: 28,
            avatar: 'assets/patient_avatar.png',
            assignedDoctor: 'doc_2',
            disease: 'Migraine',
            routines: { medicineTime: '09:00', exerciseTime: '18:00' }
        },
        {
            id: 'pat_3',
            name: 'Michael Brown',
            age: 45,
            avatar: 'assets/patient_avatar.png',
            assignedDoctor: 'doc_1',
            disease: 'Arrhythmia',
            routines: { medicineTime: '07:30', exerciseTime: '16:00' }
        }
    ];

    // Seed Appointments
    const appointments = [
        { id: 'apt_1', doctorId: 'doc_1', patientId: 'pat_1', date: '2026-03-01', time: '10:00', status: 'upcoming' },
        { id: 'apt_2', doctorId: 'doc_1', patientId: 'pat_3', date: '2026-03-01', time: '11:00', status: 'upcoming' },
        { id: 'apt_3', doctorId: 'doc_2', patientId: 'pat_2', date: '2026-03-02', time: '14:30', status: 'upcoming' }
    ];

    // Seed Medicines Shop
    const medicines = [
        { id: 'med_1', name: 'Lisinopril', type: 'Blood Pressure', price: 15.99, image: 'fa-tablets' },
        { id: 'med_2', name: 'Amlodipine', type: 'Blood Pressure', price: 12.50, image: 'fa-capsules' },
        { id: 'med_3', name: 'Sumatriptan', type: 'Migraine Relief', price: 25.00, image: 'fa-pills' },
        { id: 'med_4', name: 'Aspirin', type: 'Pain Relief', price: 5.99, image: 'fa-tablets' }
    ];

    // Orders
    const orders = [];

    localStorage.setItem('medicare_doctors', JSON.stringify(doctors));
    localStorage.setItem('medicare_patients', JSON.stringify(patients));
    localStorage.setItem('medicare_appointments', JSON.stringify(appointments));
    localStorage.setItem('medicare_medicines', JSON.stringify(medicines));
    localStorage.setItem('medicare_orders', JSON.stringify(orders));

    // Mark as initialized
    localStorage.setItem('medicare_db_initialized', 'true');
}

// Utility class for database operations
class DB {
    static getCollection(name) {
        return JSON.parse(localStorage.getItem(`medicare_${name}`) || '[]');
    }

    static saveCollection(name, data) {
        localStorage.setItem(`medicare_${name}`, JSON.stringify(data));
    }

    static getById(collection, id) {
        const data = this.getCollection(collection);
        return data.find(item => item.id === id);
    }

    // Auth & Registration
    static registerUser(role, userData) {
        const collection = role === 'doctor' ? 'doctors' : 'patients';
        const data = this.getCollection(collection);

        const newUser = {
            id: role === 'doctor' ? `doc_${Date.now()}` : `pat_${Date.now()}`,
            name: userData.name,
            email: userData.email,
            password: userData.password, // In real app, hash this!
            avatar: role === 'doctor' ? 'assets/doctor_avatar.png' : 'assets/patient_avatar.png',
            ...userData.extras
        };

        if (role === 'doctor') {
            newUser.patients = [];
            newUser.routines = { breakStart: '12:00', breakEnd: '13:00', exerciseAlerts: false };
        } else {
            newUser.age = userData.age || 30;
            newUser.routines = { medicineTime: '09:00', exerciseTime: '17:00' };
            newUser.prescriptions = [];
            newUser.medicinesOwned = [];
        }

        data.push(newUser);
        this.saveCollection(collection, data);

        // Auto login
        localStorage.setItem('currentUser', JSON.stringify({ id: newUser.id, name: newUser.name, role: role }));
        return newUser;
    }

    static loginUser(email, password, role) {
        const collection = role === 'doctor' ? 'doctors' : 'patients';
        const data = this.getCollection(collection);

        // For our mock, we check if user exists by email, OR just fallback to the demo standard
        const user = data.find(u => u.email === email && u.password === password);

        if (user) {
            localStorage.setItem('currentUser', JSON.stringify({ id: user.id, name: user.name, role: role }));
            return user;
        }

        // Demo fallback for pre-seeded users without emails/passwords explicitly set
        if (email === 'dr.smith@medicare.com' && role === 'doctor') {
            localStorage.setItem('currentUser', JSON.stringify({ id: 'doc_1', name: 'Dr. Sarah Smith', role: 'doctor' }));
            return { id: 'doc_1', role: 'doctor' };
        }
        if (email === 'john.doe@email.com' && role === 'patient') {
            localStorage.setItem('currentUser', JSON.stringify({ id: 'pat_1', name: 'John Doe', role: 'patient' }));
            return { id: 'pat_1', role: 'patient' };
        }

        return null;
    }

    static updateById(collection, id, updates) {
        const data = this.getCollection(collection);
        const index = data.findIndex(item => item.id === id);
        if (index !== -1) {
            data[index] = { ...data[index], ...updates };
            this.saveCollection(collection, data);
            return true;
        }
        return false;
    }

    static getCurrentUser() {
        return JSON.parse(localStorage.getItem('currentUser'));
    }

    static logout() {
        localStorage.removeItem('currentUser');
        window.location.href = 'index.html';
    }
}

// Notification System Functionality (UI overlay)
function showNotification(title, message, type = 'info') {
    // Create notification container if not exists
    let container = document.getElementById('notification-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notification-container';
        container.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `glass-card fade-in-up`;
    toast.style.cssText = `
        min-width: 300px;
        padding: 15px;
        border-left: 4px solid ${type === 'success' ? 'var(--clr-secondary)' : (type === 'error' ? 'var(--clr-danger)' : 'var(--clr-primary)')};
        display: flex;
        gap: 15px;
        align-items: center;
    `;

    const iconClass = type === 'success' ? 'fa-check-circle text-secondary' :
        (type === 'error' ? 'fa-exclamation-circle text-danger' :
            'fa-bell text-primary');

    toast.innerHTML = `
        <div style="font-size: 1.5rem;"><i class="fa-solid ${iconClass}"></i></div>
        <div>
            <h4 style="margin: 0; font-size: 1rem;">${title}</h4>
            <p style="margin: 0; font-size: 0.85rem; color: var(--clr-gray);">${message}</p>
        </div>
    `;

    container.appendChild(toast);

    // Remove after 4 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => {
            if (container.contains(toast)) {
                container.removeChild(toast);
            }
        }, 300);
    }, 4000);
}
