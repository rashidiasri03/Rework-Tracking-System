// Firebase Configuration and Initialization
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getFirestore, collection, doc, getDocs, getDoc, addDoc, updateDoc, deleteDoc, setDoc, query, orderBy, where, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, updatePassword, sendPasswordResetEmail, createUserWithEmailAndPassword, reauthenticateWithCredential, EmailAuthProvider } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';

function canUserManageItems(user) {
    // Admin, staff, and developer can manage items
    return user && ['admin', 'staff', 'developer'].includes(user.role);
}

function canUserEditItem(user, item) {
    console.log('=== canUserEditItem Debug ===');
    console.log('user:', user);
    console.log('item:', item);
    console.log('user.uid:', user?.uid);
    console.log('item.createdBy:', item?.createdBy);
    console.log('item.assignedTo:', item?.assignedTo);
    
    if (!user) {
        console.log('No user - returning false');
        return false;
    }
    
    // Admin can edit any item
    if (user.role === 'admin') {
        console.log('User is admin - returning true');
        return true;
    }
    
    // Staff and developers can edit items assigned to them or created by them
    if (user.role === 'staff' || user.role === 'developer') {
        const canEdit = item.assignedTo === user.uid || item.createdBy === user.uid;
        console.log('Staff/Developer check:', {
            assignedMatch: item.assignedTo === user.uid,
            createdMatch: item.createdBy === user.uid,
            canEdit: canEdit
        });
        return canEdit;
    }
    
    console.log('No role match - returning false');
    return false;
}

function canUserDeleteItem(user, item) {
    console.log('=== canUserDeleteItem Debug ===');
    console.log('user:', user);
    console.log('item:', item);
    
    if (!user) {
        console.log('No user - returning false');
        return false;
    }
    
    // Admin can delete any item
    if (user.role === 'admin') {
        console.log('User is admin - returning true');
        return true;
    }
    
    // Staff and developers can only delete items they created
    if (user.role === 'staff' || user.role === 'developer') {
        const canDelete = item.createdBy === user.uid;
        console.log('Staff/Developer delete check:', {
            createdMatch: item.createdBy === user.uid,
            canDelete: canDelete
        });
        return canDelete;
    }
    
    console.log('No role match - returning false');
    return false;
}

const firebaseConfig = {
  apiKey: "AIzaSyDvJg_OD6LyrMfpOZI0faDCxEvVfarHDWM",
  authDomain: "rework-system-a7fae.firebaseapp.com",
  projectId: "rework-system-a7fae",
  storageBucket: "rework-system-a7fae.firebasestorage.app",
  messagingSenderId: "569775955137",
  appId: "1:569775955137:web:6b05fb922aa89b8cad4840",
  measurementId: "G-C9FYHEV84N"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Initialize secondary app for user creation
const secondaryApp = initializeApp(firebaseConfig, 'secondary');
const secondaryAuth = getAuth(secondaryApp);

// Make functions globally accessible for onclick handlers
window.showCreateGroupModal = showCreateGroupModal;
window.showGroupDetail = showGroupDetail;
window.deleteGroup = deleteGroup;
window.showItemDetail = showItemDetail;
window.deleteItemFromGroup = deleteItemFromGroup;
window.loadItemGroups = loadItemGroups;
window.renderItemGroups = renderItemGroups;

// Application State
let currentUser = null;
let users = [];
let items = [];
let logs = [];
let itemGroups = [];
let files = [];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    checkAuthState();
    enhanceShowDashboard();

    // Group modal close functionality
    const groupModal = document.getElementById('group-modal');
    const groupCloseBtn = groupModal?.querySelector('.close');
    const groupCancelBtn = document.getElementById('cancel-group-btn');
    
    if (groupCloseBtn) {
        groupCloseBtn.addEventListener('click', () => {
            groupModal.classList.add('hidden');
        });
    }
    
    if (groupCancelBtn) {
        groupCancelBtn.addEventListener('click', () => {
            groupModal.classList.add('hidden');
        });
    }
    
    // Close modal when clicking outside
    groupModal?.addEventListener('click', (e) => {
        if (e.target === groupModal) {
            groupModal.classList.add('hidden');
        }
    });
});

// Function to enhance dashboard functionality
function enhanceShowDashboard() {
    // Initialize dashboard tabs functionality
    // Staff dashboard tabs
    const staffTabButtons = document.querySelectorAll('#staff-dashboard .tab-btn');
    staffTabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            
            // Remove active class from all buttons and content
            staffTabButtons.forEach(btn => btn.classList.remove('active'));
            document.querySelectorAll('#staff-dashboard .tab-content').forEach(content => {
                content.classList.remove('active');
            });
            
            // Add active class to clicked button and corresponding content
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
    
    // Developer dashboard tabs
    const devTabButtons = document.querySelectorAll('#developer-dashboard .tab-btn');
    devTabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabId = this.getAttribute('data-tab');
            
            // Remove active class from all buttons and content
            devTabButtons.forEach(btn => btn.classList.remove('active'));
            document.querySelectorAll('#developer-dashboard .tab-content').forEach(content => {
                content.classList.remove('active');
            });
            
            // Add active class to clicked button and corresponding content
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
    
    // Add Item button event listeners for staff and developer dashboards
    const staffAddItemBtn = document.getElementById('staff-add-item-btn');
    if (staffAddItemBtn) {
        staffAddItemBtn.addEventListener('click', showAddItemModal);
    } else {
        console.error('Staff add item button not found');
    }
    
    const devAddItemBtn = document.getElementById('dev-add-item-btn');
    if (devAddItemBtn) {
        devAddItemBtn.addEventListener('click', showAddItemModal);
    } else {
        console.error('Developer add item button not found');
    }
    
    // Cancel button for the group modal
    const staffCreateGroupBtn = document.getElementById('staff-add-group-btn');
    if (staffCreateGroupBtn) {
        staffCreateGroupBtn.addEventListener('click', () => showCreateGroupModal('staff'));
        console.log('Staff create group button initialized');
    } else {
        console.error('Staff create group button not found');
    }
    
    const devCreateGroupBtn = document.getElementById('dev-add-group-btn');
    if (devCreateGroupBtn) {
        devCreateGroupBtn.addEventListener('click', () => showCreateGroupModal('developer'));
        console.log('Developer create group button initialized');
    } else {
        console.error('Developer create group button not found');
    }

    // Handle form submission for creating/editing an item group
    const groupForm = document.getElementById('group-form');
    if (groupForm) {
        groupForm.addEventListener('submit', handleGroupFormSubmit);
    }

    // Cancel button for the group modal
    const cancelGroupBtn = document.getElementById('cancel-group-btn');
    if (cancelGroupBtn) {
        cancelGroupBtn.addEventListener('click', () => {
            document.getElementById('group-modal').classList.add('hidden');
        });
    }

    // Close button for the group modal
    const groupModal = document.getElementById('group-modal');
    const closeGroupModalBtn = groupModal.querySelector('.close');
    if (closeGroupModalBtn) {
        closeGroupModalBtn.addEventListener('click', () => {
            groupModal.classList.add('hidden');
        });
    }
}


// Data Loading Functions
async function loadData() {
    try {
        await Promise.all([
            loadUsers(),
            loadItems(),
            loadLogs(),
            loadItemGroups(),
            loadFiles()
        ]);
    } catch (error) {
        console.error('Error loading data:', error);
        showMessage('Error loading data', 'error');
    }
}

async function loadUsers() {
    try {
        const querySnapshot = await getDocs(collection(db, 'users'));
        users = [];
        querySnapshot.forEach((doc) => {
            users.push({ uid: doc.id, ...doc.data() });
        });
    } catch (error) {
        console.error('Error loading users:', error);
        throw error;
    }
}

async function loadItems() {
    try {
        const q = query(collection(db, 'items'), orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        items = [];
        querySnapshot.forEach((doc) => {
            items.push({ id: doc.id, ...doc.data() });
        });
        
        // Update displays after loading
        updateDashboardStats();
        loadItemsTable();
        loadUserItems();
        
    } catch (error) {
        console.error('Error loading items:', error);
        showMessage('Error loading items from database', 'error');
        throw error;
    }
}

async function loadLogs() {
    try {
        const q = query(collection(db, 'logs'), orderBy('timestamp', 'desc'));
        const querySnapshot = await getDocs(q);
        logs = [];
        querySnapshot.forEach((doc) => {
            logs.push({ id: doc.id, ...doc.data() });
        });
    } catch (error) {
        console.error('Error loading logs:', error);
        throw error;
    }
}

async function loadItemGroups() {
    try {
        const querySnapshot = await getDocs(collection(db, 'itemGroups'));
        itemGroups = [];
        querySnapshot.forEach((doc) => {
            itemGroups.push({ id: doc.id, ...doc.data() });
        });
    } catch (error) {
        console.error('Error loading item groups:', error);
        throw error;
    }
}

async function loadFiles() {
    try {
        const querySnapshot = await getDocs(collection(db, 'files'));
        files = [];
        querySnapshot.forEach((doc) => {
            files.push({ id: doc.id, ...doc.data() });
        });
    } catch (error) {
        console.error('Error loading files:', error);
        throw error;
    }
}

// Initialize event listeners
function initializeEventListeners() {
    // File attachment handling
    document.getElementById('item-attachments-input').addEventListener('change', function(e) {
        const files = Array.from(e.target.files);
        displaySelectedFiles(files);
    });

    // Add Item button event listener
    document.getElementById('add-item-btn').addEventListener('click', showAddItemModal);
    
    // Add Item form submission
    document.getElementById('add-item-form').addEventListener('submit', handleAddItem);
    
    // Cancel Add Item button
document.getElementById('cancel-item-btn').addEventListener('click', function() {
    // Clear file input and selected files list
    const fileInput = document.getElementById('item-attachments-input');
    const filesList = document.getElementById('selected-files-list');
    
    if (fileInput) {
        fileInput.value = '';
    }
    
    if (filesList) {
        filesList.innerHTML = '';
    }
    
    document.getElementById('item-add-modal').classList.add('hidden');
});

// Close button for Add Item modal
document.querySelector('#item-add-modal .close').addEventListener('click', function() {
    // Clear file input and selected files list
    const fileInput = document.getElementById('item-attachments-input');
    const filesList = document.getElementById('selected-files-list');
    
    if (fileInput) {
        fileInput.value = '';
    }
    
    if (filesList) {
        filesList.innerHTML = '';
    }
    
    document.getElementById('item-add-modal').classList.add('hidden');
});

// Group modal close and cancel event listeners
const groupModalCloseBtn = document.querySelector('#group-modal .close');
if (groupModalCloseBtn) {
    groupModalCloseBtn.addEventListener('click', function() {
        document.getElementById('group-modal').classList.add('hidden');
    });
}

const cancelGroupBtn = document.getElementById('cancel-group-btn');
if (cancelGroupBtn) {
    cancelGroupBtn.addEventListener('click', function() {
        document.getElementById('group-modal').classList.add('hidden');
    });
}
    
    // Show/hide rework details based on status
    document.getElementById('item-status-input').addEventListener('change', function() {
        const reworkDetailsSection = document.getElementById('rework-details-section');
        if (this.value === 'rework_pending') {
            reworkDetailsSection.classList.remove('hidden');
            document.getElementById('rework-reason-input').setAttribute('required', 'required');
        } else {
            reworkDetailsSection.classList.add('hidden');
            document.getElementById('rework-reason-input').removeAttribute('required');
        }
    });
    
    // Profile modal close
    document.getElementById('close-profile-btn').addEventListener('click', function() {
        document.getElementById('profile-modal').classList.add('hidden');
    });
    
    // Edit password form
    document.getElementById('edit-password-form').addEventListener('submit', handlePasswordChange);
    document.getElementById('cancel-password-btn').addEventListener('click', function() {
        document.getElementById('edit-password-modal').classList.add('hidden');
    });
    
    // Modal close buttons for new modals
    document.querySelectorAll('#profile-modal .close, #edit-password-modal .close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').classList.add('hidden');
        });
    });

    // Group modal close button
    document.querySelector('#group-modal .close').addEventListener('click', function() {
        document.getElementById('group-modal').classList.add('hidden');
    });
    
    // Cancel group button
    document.getElementById('cancel-group-btn').addEventListener('click', function() {
        document.getElementById('group-modal').classList.add('hidden');
    });
    // Ensure modals are properly initialized
    // Wait for DOM to be fully loaded before checking for the modal
    setTimeout(() => {
        const editUserModal = document.getElementById('edit-user-modal');
        if (editUserModal) {
            console.log('Edit user modal found during initialization');
        } else {
            console.error('Edit user modal not found during initialization');
            // Log the entire body HTML to debug
            console.log('Current DOM structure:', document.body.innerHTML);
        }
    }, 500);

    // Update navigation handler
    updateNavigationHandler();
    
    // Initialize sections if they're active
    if (document.getElementById('activity-section').classList.contains('active')) {
        loadActivitySection();
    }
    
    if (document.getElementById('users-section').classList.contains('active')) {
        loadUsersSection();
    }

    if (document.getElementById('items-section').classList.contains('active')) {
        loadItemsSection();
    }

    // Items section sorting and refresh - use wrapper functions
    document.getElementById('items-sort-by').addEventListener('change', function() {
        if (currentUser) loadUserItems();
    });
    document.getElementById('items-sort-order').addEventListener('change', function() {
        if (currentUser) loadUserItems();
    });
    document.getElementById('items-refresh-btn').addEventListener('click', function() {
        if (currentUser) loadUserItems();
    });
    
    // Add item button in items section
    document.getElementById('add-item-btn-items').addEventListener('click', function() {
        // Reset form to ensure it's in add mode, not edit mode
        const form = document.getElementById('add-item-form');
        form.reset();
        document.getElementById('item-id-input').readOnly = false;
        document.querySelector('#item-add-modal h2').textContent = 'Add New Item';
        document.querySelector('#item-add-modal .btn-primary').textContent = 'Add Item';
        
        // Show the modal
        showAddItemModal();
    });

    // Login form
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('forgot-password').addEventListener('click', handleForgotPassword);
    
    // Navigation
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Admin functions
    document.getElementById('add-user-btn').addEventListener('click', showAddUserModal);
    document.getElementById('user-form').addEventListener('submit', handleAddUser);
    document.getElementById('cancel-user-btn').addEventListener('click', hideUserModal);
    
    // Modal close buttons
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            this.closest('.modal').classList.add('hidden');
        });
    });

    // Specific handler for edit user modal close button
    const editUserModalCloseBtn = document.querySelector('#edit-user-modal .close');
    if (editUserModalCloseBtn) {
        editUserModalCloseBtn.addEventListener('click', function() {
            hideEditUserModal();
        });
    }
    
    // Only add event listener if element exists
    const closeModalBtn = document.getElementById('close-modal-btn');
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', function() {
            document.getElementById('item-modal').classList.add('hidden');
        });
    }
    
    // Modal actions - Only add event listeners if elements exist
    const requestReworkBtn = document.getElementById('request-rework-btn');
    const completeReworkBtn = document.getElementById('complete-rework-btn');
    
    if (requestReworkBtn) {
        requestReworkBtn.addEventListener('click', handleRequestRework);
    }
    
    if (completeReworkBtn) {
        completeReworkBtn.addEventListener('click', handleCompleteRework);
    }

    // Edit user form
    const editUserForm = document.getElementById('edit-user-form');
    const cancelEditUserBtn = document.getElementById('cancel-edit-user-btn');
    
    if (editUserForm) {
        editUserForm.addEventListener('submit', handleEditUser);
    }
    
    if (cancelEditUserBtn) {
        cancelEditUserBtn.addEventListener('click', hideEditUserModal);
    }

    // Global event delegation for edit buttons
    document.addEventListener('click', function(e) {
        if (e.target && e.target.classList.contains('btn-edit')) {
            const uid = e.target.dataset.uid;
            if (uid) {
                console.log('Edit button clicked for user:', uid);
                showEditUserModal(uid);
            }
        }
    });
}

// Firebase Auth State Observer
function checkAuthState() {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            // User is signed in
            try {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists()) {
                    currentUser = { uid: user.uid, ...userDoc.data() };
                    
                    // Add debugging
                    console.log('Logged in user UID:', currentUser.uid);
                    console.log('User data:', currentUser);
                    
                    await loadData();
                    showDashboard();
                } else {
                    showMessage('User profile not found', 'error');
                    handleLogout();
                }
            } catch (error) {
                console.error('Error loading user data:', error);
                showMessage('Error loading user data', 'error');
                handleLogout();
            }
        } else {
            // User is signed out
            currentUser = null;
            showLoginPage();
        }
    });
}

// Firebase Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    // Get the login button and show loading state
    const loginBtn = document.getElementById('login-btn');
    const originalText = loginBtn.textContent;
    loginBtn.textContent = 'LOGIN YOU IN...';
    loginBtn.disabled = true;
    
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        // Update last login
        await updateDoc(doc(db, 'users', user.uid), {
            lastLogin: new Date().toISOString()
        });
        
        hideMessage();
    } catch (error) {
        console.error('Login error:', error);
        showMessage('Invalid email or password', 'error');
        
        // Reset button state on error
        loginBtn.textContent = originalText;
        loginBtn.disabled = false;
    }
}

async function handleForgotPassword(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value;
    
    if (!email) {
        showMessage('Please enter your email address first', 'error');
        return;
    }
    
    try {
        await sendPasswordResetEmail(auth, email);
        showMessage('Password reset email sent! Check your inbox.', 'success');
    } catch (error) {
        console.error('Password reset error:', error);
        let errorMessage = 'Error sending password reset email';
        
        switch (error.code) {
            case 'auth/user-not-found':
                errorMessage = 'No account found with this email address';
                break;
            case 'auth/invalid-email':
                errorMessage = 'Invalid email address';
                break;
            case 'auth/too-many-requests':
                errorMessage = 'Too many requests. Please try again later';
                break;
        }
        
        showMessage(errorMessage, 'error');
    }
}

async function handleLogout() {
    try {
        await signOut(auth);
        currentUser = null;
        users = [];
        items = [];
        logs = [];
        itemGroups = [];
        files = [];
        showLoginPage();
    } catch (error) {
        console.error('Logout error:', error);
        showMessage('Error logging out', 'error');
    }
}

// Page navigation
function showLoginPage() {
    hideAllPages();
    document.getElementById('login-page').classList.add('active');
    document.getElementById('navbar').classList.add('hidden');
}

function showDashboard() {
    // Add a small delay to ensure DOM is fully ready
    setTimeout(() => {
        hideAllPages();
        // Explicitly hide login page
        document.getElementById('login-page').classList.remove('active');
        document.getElementById('navbar').classList.remove('hidden');
        document.getElementById('user-name').textContent = currentUser.name;
        
        // Initialize sidebar only after authentication
        initializeSidebar();
        
        // Initialize search functionality
        initializeSearch();
        
        if (currentUser.role === 'admin') {
            const adminDashboard = document.getElementById('admin-dashboard');
            if (adminDashboard) {
                adminDashboard.classList.add('active');
                loadAdminDashboard();
            } else {
                console.error('Admin dashboard element not found');
            }
        } else if (currentUser.role === 'staff') {
            const staffDashboard = document.getElementById('staff-dashboard');
            if (staffDashboard) {
                staffDashboard.classList.add('active');
                loadStaffDashboard();
            } else {
                console.error('Staff dashboard element not found');
            }
        } else if (currentUser.role === 'developer') {
            const developerDashboard = document.getElementById('developer-dashboard');
            if (developerDashboard) {
                developerDashboard.classList.add('active');
                loadDeveloperDashboard();
            } else {
                console.error('Developer dashboard element not found');
            }
        }
    }, 0);
}

// Move hideAllPages outside of showDashboard
function hideAllPages() {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // Explicitly ensure login page is hidden
    document.getElementById('login-page').classList.remove('active');
}

// Dashboard functions
function loadAdminDashboard() {
    updateDashboardStats();
    loadActivityLogs();
    loadUsersTable();
    loadItemsTable(); 
    loadUserItems();
}

// New function to show the Add Item modal
function showAddItemModal() {
    // Clear the form
    document.getElementById('add-item-form').reset();
    
    // Clear file input and selected files list
    const fileInput = document.getElementById('item-attachments-input');
    const filesList = document.getElementById('selected-files-list');
    
    if (fileInput) {
        fileInput.value = ''; // Clear file input
    }
    
    if (filesList) {
        filesList.innerHTML = ''; // Clear selected files display
    }
    
    // Hide rework details section initially
    document.getElementById('rework-details-section').classList.add('hidden');
    
    // Populate the assigned to dropdown with all users
    populateAssignedToDropdown();
    
    // Show the modal
    document.getElementById('item-add-modal').classList.remove('hidden');
}

// New function to handle adding an item
async function handleAddItem(e) {
    e.preventDefault();
    
    const itemId = document.getElementById('item-id-input').value;
    const itemName = document.getElementById('item-name-input').value;
    const itemStatus = document.getElementById('item-status-input').value;
    const assignedTo = document.getElementById('item-assigned-to-input').value;
    
    // Check if item ID already exists in Firestore
    try {
        const existingItemQuery = query(collection(db, 'items'), where('itemId', '==', itemId));
        const existingItemSnapshot = await getDocs(existingItemQuery);
        
        if (!existingItemSnapshot.empty) {
            showMessage('Item ID already exists. Please use a unique ID.', 'error');
            return;
        }
    } catch (error) {
        console.error('Error checking item ID:', error);
        showMessage('Error checking item ID. Please try again.', 'error');
        return;
    }
    
    // Get attached files
    const fileInput = document.getElementById('item-attachments-input');
    const attachedFiles = [];
    
    if (fileInput.files.length > 0) {
        // Process files asynchronously
        const filePromises = Array.from(fileInput.files).map(file => {
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = function(e) {
                    resolve({
                        name: file.name,
                        size: file.size,
                        type: file.type,
                        lastModified: file.lastModified,
                        uploadedAt: new Date().toISOString(),
                        uploadedBy: currentUser.uid,
                        data: e.target.result // Base64 data
                    });
                };
                reader.readAsDataURL(file);
            });
        });
        
        // Wait for all files to be processed
        try {
            const processedFiles = await Promise.all(filePromises);
            attachedFiles.push(...processedFiles);
        } catch (error) {
            console.error('Error processing files:', error);
            showMessage('Error processing files. Please try again.', 'error');
            return;
        }
    }
    
    // Create the new item object
    const newItem = {
        itemId: itemId,
        name: itemName,
        status: itemStatus,
        createdAt: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        assignedTo: assignedTo,
        createdBy: currentUser.uid,
        reworkRequired: itemStatus === 'rework_pending',
        reworkDetails: null,
        attachments: attachedFiles
    };

    // Add debugging
    console.log('Creating item with createdBy:', currentUser.uid);
    console.log('Current user:', currentUser);
    
    // Add rework details if status is rework_pending
    if (itemStatus === 'rework_pending') {
        const reworkReason = document.getElementById('rework-reason-input').value;
        newItem.reworkDetails = {
            reason: reworkReason,
            requestedBy: currentUser.uid,
            requestedAt: new Date().toISOString(),
            completedAt: null,
            remarks: '',
            attachments: []
        };
    }
    
    try {
        // Add item to Firestore
        const docRef = await addDoc(collection(db, 'items'), newItem);
        
        // Add log entry to Firestore
        await addDoc(collection(db, 'logs'), {
            itemId: itemId,
            action: 'item_created',
            description: `Item created: ${itemName}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
        
        // Reset form and hide modal
        document.getElementById('add-item-form').reset();
        document.getElementById('item-add-modal').classList.add('hidden');
        
        // IMPORTANT: Reload data from Firestore instead of manual updates
        await loadItems(); // This will automatically call updateDashboardStats, loadItemsTable, and loadUserItems
        await loadLogs(); // Reload logs to include the new log entry
        
        // Update displays
        showDashboard();
        
        showMessage('Item added successfully', 'success');
        
    } catch (error) {
        console.error('Error adding item:', error);
        showMessage('Error adding item. Please try again.', 'error');
    }
}

// New function to load the items table
function loadItemsTable() {
    const container = document.getElementById('items-table');
    if (!container) {
        console.error('Items table container not found');
        return;
    }
    
    container.innerHTML = `
        <table class="table">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Assigned To</th>
                    <th>Last Updated</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${items.map(item => {
                    const assignedUser = users.find(u => u.uid === item.assignedTo);
                    return `
                        <tr>
                            <td>${item.itemId}</td>
                            <td>${item.name}</td>
                            <td><span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span></td>
                            <td>${assignedUser ? assignedUser.name : 'Unassigned'}</td>
                            <td>${new Date(item.lastUpdated).toLocaleString()}</td>
                            <td>
                                <button class="btn-edit view-item-btn" data-item-id="${item.itemId}">View</button>
                            </td>
                        </tr>
                    `;
                }).join('')}
            </tbody>
        </table>
    `;
    
    // Add event listeners to view buttons
    container.querySelectorAll('.view-item-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const itemId = this.dataset.itemId;
            showItemDetail(itemId);
        });
    });
}

function updateDashboardStats() {
    const totalItems = items.length;
    const inProgress = items.filter(item => item.status === 'in_progress').length;
    const reworkPending = items.filter(item => item.status === 'rework_pending').length;
    const reworkDone = items.filter(item => item.status === 'rework_done').length;
    const completed = items.filter(item => item.status === 'completed').length;
    
    document.getElementById('total-items').textContent = totalItems;
    document.getElementById('in-progress').textContent = inProgress;
    document.getElementById('rework-pending').textContent = reworkPending;
    document.getElementById('rework-done').textContent = reworkDone;
    document.getElementById('completed').textContent = completed;
    
    // Add click event listeners to stat cards
    const statCards = document.querySelectorAll('#dashboard-stats .stat-card');
    statCards.forEach((card, index) => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function() {
            const statValue = this.querySelector('.stat-value');
            const statId = statValue.id;
            
            switch(statId) {
                case 'total-items':
                    showItemsByStatus('all');
                    break;
                case 'in-progress':
                    showItemsByStatus('in_progress');
                    break;
                case 'rework-pending':
                    showItemsByStatus('rework_pending');
                    break;
                case 'rework-done':
                    showItemsByStatus('rework_done');
                    break;
                case 'completed':
                    showItemsByStatus('completed');
                    break;
            }
        });
    });
}

function updateStaffDashboardStats() {
    const totalItems = items.length;
    const inProgress = items.filter(item => item.status === 'in_progress').length;
    const reworkPending = items.filter(item => item.status === 'rework_pending').length;
    const reworkDone = items.filter(item => item.status === 'rework_done').length;
    
    document.getElementById('staff-total-items').textContent = totalItems;
    document.getElementById('staff-in-progress').textContent = inProgress;
    document.getElementById('staff-rework-pending').textContent = reworkPending;
    document.getElementById('staff-rework-done').textContent = reworkDone;
    
    // Add click event listeners to stat cards
    const statCards = document.querySelectorAll('#staff-overview .stat-card');
    statCards.forEach((card) => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function() {
            const statValue = this.querySelector('.stat-value');
            const statId = statValue.id;
            
            // Get the tab button for "All Items"
            const allItemsTabBtn = document.querySelector('#staff-dashboard .tab-btn[data-tab="staff-all-items"]');
            if (allItemsTabBtn) {
                allItemsTabBtn.click();
            }
            
            // Apply filter based on which stat card was clicked
            if (statId === 'staff-total-items') {
                // Show all items (no filter)
            } else if (statId === 'staff-in-progress') {
                // Filter to show only in-progress items
                // This would require additional implementation
            } else if (statId === 'staff-rework-pending') {
                // Filter to show only rework-pending items
                // This would require additional implementation
            } else if (statId === 'staff-rework-done') {
                // Filter to show only rework-done items
                // This would require additional implementation
            }
        });
    });
}

function updateDevDashboardStats() {
    const totalItems = items.length;
    const inProgress = items.filter(item => item.status === 'in_progress').length;
    const reworkPending = items.filter(item => item.status === 'rework_pending').length;
    const reworkDone = items.filter(item => item.status === 'rework_done').length;
    
    document.getElementById('dev-total-items').textContent = totalItems;
    document.getElementById('dev-in-progress').textContent = inProgress;
    document.getElementById('dev-rework-pending').textContent = reworkPending;
    document.getElementById('dev-rework-done').textContent = reworkDone;
    
    // Add click event listeners to stat cards
    const statCards = document.querySelectorAll('#dev-overview .stat-card');
    statCards.forEach((card) => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function() {
            const statValue = this.querySelector('.stat-value');
            const statId = statValue.id;
            
            // Get the tab button for "All Items"
            const allItemsTabBtn = document.querySelector('#developer-dashboard .tab-btn[data-tab="dev-all-items"]');
            if (allItemsTabBtn) {
                allItemsTabBtn.click();
            }
            
            // Apply filter based on which stat card was clicked
            if (statId === 'dev-total-items') {
                // Show all items (no filter)
            } else if (statId === 'dev-in-progress') {
                // Filter to show only in-progress items
                // This would require additional implementation
            } else if (statId === 'dev-rework-pending') {
                // Filter to show only rework-pending items
                // This would require additional implementation
            } else if (statId === 'dev-rework-done') {
                // Filter to show only rework-done items
                // This would require additional implementation
            }
        });
    });
}

function showItemsByStatus(status) {
    let filteredItems;
    let modalTitle;
    
    switch(status) {
        case 'all':
            filteredItems = items;
            modalTitle = 'All Items';
            break;
        case 'in_progress':
            filteredItems = items.filter(item => item.status === 'in_progress');
            modalTitle = 'Items In Progress';
            break;
        case 'rework_pending':
            filteredItems = items.filter(item => item.status === 'rework_pending');
            modalTitle = 'Items Pending Rework';
            break;
        case 'rework_done':
            filteredItems = items.filter(item => item.status === 'rework_done');
            modalTitle = 'Items with Rework Done';
            break;
        case 'completed':
            filteredItems = items.filter(item => item.status === 'completed');
            modalTitle = 'Completed Items';
            break;
        default:
            filteredItems = items;
            modalTitle = 'All Items';
    }
    
    // Create modal content
    let modalBody = `
        <div class="items-list">
            <h3>${modalTitle} (${filteredItems.length})</h3>
    `;
    
    if (filteredItems.length === 0) {
        modalBody += '<p>No items found for this status.</p>';
    } else {
        modalBody += '<div class="items-grid-modal">';
        filteredItems.forEach(item => {
            const assignedUser = users.find(u => u.uid === item.assignedTo);
            modalBody += `
                <div class="item-card-modal" data-item-id="${item.itemId}">
                    <div class="item-header">
                        <div class="item-id">${item.itemId}</div>
                        <span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span>
                    </div>
                    <div class="item-name">${item.name}</div>
                    <div class="item-meta">
                        Assigned to: ${assignedUser ? assignedUser.name : 'Unassigned'}<br>
                        Last updated: ${new Date(item.lastUpdated).toLocaleDateString()}
                    </div>
                </div>
            `;
        });
        modalBody += '</div>';
    }
    
    modalBody += '</div>';
    
    // Show in the existing item modal
    document.getElementById('modal-title').textContent = modalTitle;
    document.getElementById('modal-body').innerHTML = modalBody;
    
    // Add event listeners for download buttons
    const downloadButtons = document.querySelectorAll('.download-btn[data-file-index]');
    downloadButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const fileIndex = parseInt(this.dataset.fileIndex);
            const itemId = this.dataset.itemId;
            const currentItem = items.find(i => i.itemId === itemId);
            
            if (currentItem && currentItem.attachments && currentItem.attachments[fileIndex]) {
                const file = currentItem.attachments[fileIndex];
                downloadFile(file.name, file.data, file.type);
            }
        });
    });
    
    // Hide action buttons for this view
    document.getElementById('request-rework-btn').classList.add('hidden');
    document.getElementById('complete-rework-btn').classList.add('hidden');
    
    // Show modal
    document.getElementById('item-modal').classList.remove('hidden');
    
    // Add click listeners to item cards in modal
    document.querySelectorAll('.item-card-modal').forEach(card => {
        card.addEventListener('click', function() {
            const itemId = this.dataset.itemId;
            showItemDetail(itemId);
        });
    });
}

function loadActivityLogs() {
    const container = document.getElementById('activity-logs');
    const recentLogs = logs.slice(-10).reverse();
    
    container.innerHTML = recentLogs.map(log => {
        const user = users.find(u => u.uid === log.performedBy);
        // Add error handling for invalid dates
        let formattedDate;
        try {
            formattedDate = new Date(log.timestamp).toLocaleString();
            // Check if date is invalid
            if (formattedDate === 'Invalid Date') {
                formattedDate = 'Unknown date';
            }
        } catch (error) {
            formattedDate = 'Unknown date';
        }
        
        return `
            <div class="activity-item">
                <div class="activity-description">${log.description || log.action || 'Unknown action'}</div>
                <div class="activity-meta">
                    Item: ${log.itemId || 'N/A'} | By: ${user ? user.name : 'Unknown'} | 
                    ${formattedDate}
                </div>
            </div>
        `;
    }).join('');
}

function loadUsersTable() {
    const container = document.getElementById('users-table');
    if (!container) {
        console.error('Users table container not found');
        return;
    }
    
    container.innerHTML = `
        <table class="table">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Contact</th>
                    <th>Last Login</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${users.map(user => `
                    <tr>
                        <td>${user.name}</td>
                        <td>${user.email}</td>
                        <td><span class="status-badge status-${user.role}">${user.role}</span></td>
                        <td>${user.department}</td>
                        <td>${user.contactNumber}</td>
                        <td>${new Date(user.lastLogin).toLocaleString()}</td>
                        <td>
                            <button class="btn-edit" data-uid="${user.uid}">Edit</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    
    // Add event listeners to edit buttons with retry mechanism
    const attachEditListeners = function() { 
        const editButtons = container.querySelectorAll('.btn-edit'); 
        if (editButtons.length === 0) { 
            // If buttons aren't found, try again after a delay 
            setTimeout(attachEditListeners, 100); 
            return; 
        } 
        
        editButtons.forEach(button => { 
            button.addEventListener('click', function() { 
                const uid = this.dataset.uid; 
                showEditUserModal(uid); 
            }); 
        }); 
    }; 

    // Start attaching listeners 
    attachEditListeners();
}

function loadStaffDashboard() {
    console.log('Loading staff dashboard...');
    updateStaffDashboardStats(); // Add this line to update the dashboard stats
    loadStaffAllItems();
    loadStaffAssignedItems();
    renderItemGroups('staff');
    
    // Make sure the "Items for Inspection" section in the overview tab shows items
    const staffItemsContainer = document.getElementById('staff-items');
    if (staffItemsContainer) {
        staffItemsContainer.innerHTML = '';
        
        // Get items that need inspection (you can customize this filter)
        const itemsForInspection = items.filter(item => true); // Show all items for now
        
        if (itemsForInspection.length === 0) {
            staffItemsContainer.innerHTML = '<p class="no-items">No items for inspection</p>';
        } else {
            itemsForInspection.forEach(item => {
                const itemCard = createItemCard(item);
                staffItemsContainer.innerHTML += itemCard;
            });
            
            // Add event listeners to item cards
            document.querySelectorAll('#staff-items .item-card').forEach(card => {
                const itemId = card.getAttribute('data-item-id');
                card.addEventListener('click', () => showItemDetail(itemId));
            });
        }
    }
}

function loadStaffAllItems() {
    const container = document.getElementById('staff-all-items-container');
    if (!container) {
        console.error('Staff all items container not found');
        return;
    }
    
    // Clear container
    container.innerHTML = '';
    
    // Get all items
    const allItems = items.filter(item => true); // No filter, show all items
    
    // Sort items based on current sort settings
    const sortBy = document.getElementById('staff-items-sort-by').value;
    const sortOrder = document.getElementById('staff-items-sort-order').value;
    
    const sortedItems = sortItems(allItems, sortBy, sortOrder);
    
    // Create item cards
    if (sortedItems.length === 0) {
        container.innerHTML = '<p class="no-items">No items found</p>';
    } else {
        sortedItems.forEach(item => {
            const itemCard = createItemCard(item);
            container.innerHTML += itemCard;
        });
        
        // Add event listeners to item cards
        document.querySelectorAll('#staff-all-items-container .item-card').forEach(card => {
            const itemId = card.getAttribute('data-item-id');
            card.addEventListener('click', () => showItemDetail(itemId));
        });
    }
    
    // Add event listeners for sorting and refresh
    document.getElementById('staff-items-sort-by').addEventListener('change', loadStaffAllItems);
    document.getElementById('staff-items-sort-order').addEventListener('change', loadStaffAllItems);
    document.getElementById('staff-items-refresh-btn').addEventListener('click', loadStaffAllItems);
    document.getElementById('staff-add-item-btn').addEventListener('click', showAddItemModal);
}

function loadStaffAssignedItems() {
    const container = document.getElementById('staff-assigned-items-container');
    if (!container) {
        console.error('Staff assigned items container not found');
        return;
    }
    
    // Clear container
    container.innerHTML = '';
    
    // Get items assigned to current user
    const assignedItems = items.filter(item => item.assignedTo === currentUser.uid);
    
    // Sort items based on current sort settings
    const sortBy = document.getElementById('staff-assigned-sort-by').value;
    const sortOrder = document.getElementById('staff-assigned-sort-order').value;
    
    const sortedItems = sortItems(assignedItems, sortBy, sortOrder);
    
    // Create item cards
    if (sortedItems.length === 0) {
        container.innerHTML = '<p class="no-items">No items assigned to you</p>';
    } else {
        sortedItems.forEach(item => {
            const itemCard = createItemCard(item);
            container.innerHTML += itemCard;
        });
        
        // Add event listeners to item cards
        document.querySelectorAll('#staff-assigned-items-container .item-card').forEach(card => {
            const itemId = card.getAttribute('data-item-id');
            card.addEventListener('click', () => showItemDetail(itemId));
        });
    }
    
    // Add event listeners for sorting and refresh
    document.getElementById('staff-assigned-sort-by').addEventListener('change', loadStaffAssignedItems);
    document.getElementById('staff-assigned-sort-order').addEventListener('change', loadStaffAssignedItems);
    document.getElementById('staff-assigned-refresh-btn').addEventListener('click', loadStaffAssignedItems);
}

function loadStaffItemGroups() {
    const container = document.getElementById('staff-item-groups');
    if (!container) {
        console.error('Staff item groups container not found');
        return;
    }
    
    // Get the groups container
    const groupsContainer = container.querySelector('.groups-container') || 
                           container.appendChild(document.createElement('div'));
    groupsContainer.className = 'groups-container';
    groupsContainer.innerHTML = '';
    
    // Filter groups for current user
    const userGroups = itemGroups.filter(group => group.createdBy === currentUser.uid);
    
    if (userGroups.length === 0) {
        groupsContainer.innerHTML = '<p class="no-items">No item groups created yet</p>';
    } else {
        userGroups.forEach(group => {
            const groupCard = createGroupCard(group);
            groupsContainer.innerHTML += groupCard;
        });
        
        // Add event listeners to group cards
        document.querySelectorAll('#staff-item-groups .group-card').forEach(card => {
            const groupId = card.getAttribute('data-group-id');
            card.addEventListener('click', () => showGroupDetail(groupId));
        });
    }
}

function loadDeveloperDashboard() {
    console.log('Loading developer dashboard...');
    updateDevDashboardStats(); // Add this line to update the dashboard stats
    loadDevAllItems();
    loadDevAssignedItems();
    renderItemGroups('developer');
    
    // Make sure the "Assigned Rework Items" section in the overview tab shows items
    const devItemsContainer = document.getElementById('developer-items');
    if (devItemsContainer) {
        devItemsContainer.innerHTML = '';
        
        // Get items assigned to the current developer
        const assignedItems = items.filter(item => item.assignedTo === currentUser.uid);
        
        if (assignedItems.length === 0) {
            devItemsContainer.innerHTML = '<p class="no-items">No rework items assigned to you</p>';
        } else {
            assignedItems.forEach(item => {
                const itemCard = createItemCard(item);
                devItemsContainer.innerHTML += itemCard;
            });
            
            // Add event listeners to item cards
            document.querySelectorAll('#developer-items .item-card').forEach(card => {
                const itemId = card.getAttribute('data-item-id');
                card.addEventListener('click', () => showItemDetail(itemId));
            });
        }
    }
}

function loadDevAllItems() {
    const container = document.getElementById('dev-all-items-container');
    if (!container) {
        console.error('Developer all items container not found');
        return;
    }
    
    // Clear container
    container.innerHTML = '';
    
    // Get all items
    const allItems = items.filter(item => true); // No filter, show all items
    
    // Sort items based on current sort settings
    const sortBy = document.getElementById('dev-items-sort-by').value;
    const sortOrder = document.getElementById('dev-items-sort-order').value;
    
    const sortedItems = sortItems(allItems, sortBy, sortOrder);
    
    // Create item cards
    if (sortedItems.length === 0) {
        container.innerHTML = '<p class="no-items">No items found</p>';
    } else {
        sortedItems.forEach(item => {
            const itemCard = createItemCard(item);
            container.innerHTML += itemCard;
        });
        
        // Add event listeners to item cards
        document.querySelectorAll('#dev-all-items-container .item-card').forEach(card => {
            const itemId = card.getAttribute('data-item-id');
            card.addEventListener('click', () => showItemDetail(itemId));
        });
    }
    
    // Add event listeners for sorting and refresh
    document.getElementById('dev-items-sort-by').addEventListener('change', loadDevAllItems);
    document.getElementById('dev-items-sort-order').addEventListener('change', loadDevAllItems);
    document.getElementById('dev-items-refresh-btn').addEventListener('click', loadDevAllItems);
    document.getElementById('dev-add-item-btn').addEventListener('click', showAddItemModal);
}

function loadDevAssignedItems() {
    const container = document.getElementById('dev-assigned-items-container');
    if (!container) {
        console.error('Developer assigned items container not found');
        return;
    }
    
    // Clear container
    container.innerHTML = '';
    
    // Get items assigned to current user
    const assignedItems = items.filter(item => item.assignedTo === currentUser.uid);
    
    // Sort items based on current sort settings
    const sortBy = document.getElementById('dev-assigned-sort-by').value;
    const sortOrder = document.getElementById('dev-assigned-sort-order').value;
    
    const sortedItems = sortItems(assignedItems, sortBy, sortOrder);
    
    // Create item cards
    if (sortedItems.length === 0) {
        container.innerHTML = '<p class="no-items">No items assigned to you</p>';
    } else {
        sortedItems.forEach(item => {
            const itemCard = createItemCard(item);
            container.innerHTML += itemCard;
        });
        
        // Add event listeners to item cards
        document.querySelectorAll('#dev-assigned-items-container .item-card').forEach(card => {
            const itemId = card.getAttribute('data-item-id');
            card.addEventListener('click', () => showItemDetail(itemId));
        });
    }
    
    // Add event listeners for sorting and refresh
    document.getElementById('dev-assigned-sort-by').addEventListener('change', loadDevAssignedItems);
    document.getElementById('dev-assigned-sort-order').addEventListener('change', loadDevAssignedItems);
    document.getElementById('dev-assigned-refresh-btn').addEventListener('click', loadDevAssignedItems);
}

function loadDevItemGroups() {
    const container = document.getElementById('dev-item-groups');
    if (!container) {
        console.error('Developer item groups container not found');
        return;
    }
    
    // Get the groups container
    const groupsContainer = container.querySelector('.groups-container') || 
                           container.appendChild(document.createElement('div'));
    groupsContainer.className = 'groups-container';
    groupsContainer.innerHTML = '';
    
    // Filter groups for current user
    const userGroups = itemGroups.filter(group => group.createdBy === currentUser.uid);
    
    if (userGroups.length === 0) {
        groupsContainer.innerHTML = '<p class="no-items">No item groups created yet</p>';
    } else {
        userGroups.forEach(group => {
            const groupCard = createGroupCard(group);
            groupsContainer.innerHTML += groupCard;
        });
        
        // Add event listeners to group cards
        document.querySelectorAll('#dev-item-groups .group-card').forEach(card => {
            const groupId = card.getAttribute('data-group-id');
            card.addEventListener('click', () => showGroupDetail(groupId));
        });
    }
}

function createItemCard(item) {
    return `
        <div class="item-card" data-item-id="${item.itemId}">
            <div class="item-header">
                <div class="item-id">${item.itemId}</div>
                <span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span>
            </div>
            <div class="item-name">${item.name}</div>
            <div class="item-meta">
                Last updated: ${new Date(item.lastUpdated).toLocaleDateString()}
            </div>
        </div>
    `;
}

// Item detail modal
function showItemDetail(itemId) {
    const item = items.find(i => i.itemId === itemId);
    if (!item) return;
    
    const assignedUser = users.find(u => u.uid === item.assignedTo);
    
    document.getElementById('modal-title').textContent = `Item ${item.itemId} - ${item.name}`;
    
    let modalBody = `
        <div class="form-group">
            <label>Status:</label>
            <span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span>
        </div>
        <div class="form-group">
            <label>Assigned To:</label>
            <span>${assignedUser ? assignedUser.name : 'Unassigned'}</span>
        </div>
        <div class="form-group">
            <label>Created:</label>
            <span>${new Date(item.createdAt).toLocaleString()}</span>
        </div>
        <div class="form-group">
            <label>Last Updated:</label>
            <span>${new Date(item.lastUpdated).toLocaleString()}</span>
        </div>
    `;
    
    // Add attachments section with download functionality
    if (item.attachments && item.attachments.length > 0) {
        modalBody += `
            <div class="form-group">
                <label>Attached Files:</label>
                <div class="attachments-list">
        `;
        
        item.attachments.forEach((file, index) => {
            const uploadedByUser = users.find(u => u.uid === file.uploadedBy);
            const fileSize = (file.size / 1024).toFixed(2); // Convert to KB
            
            modalBody += `
                <div class="attachment-item">
                    <div class="attachment-info">
                        <span class="attachment-name">${file.name}</span>
                        <span class="attachment-meta">${fileSize} KB • Uploaded by ${uploadedByUser ? uploadedByUser.name : 'Unknown'} • ${new Date(file.uploadedAt).toLocaleString()}</span>
                    </div>
                    <button class="download-btn" data-file-index="${index}" data-item-id="${item.itemId}" title="Download file">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="7,10 12,15 17,10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                    </button>
                </div>
            `;
        });
        
        modalBody += `
                </div>
            </div>
        `;
    }
    
    if (item.reworkDetails) {
        const requestedByUser = users.find(u => u.uid === item.reworkDetails.requestedBy);
        modalBody += `
            <div class="form-group">
                <label>Rework Reason:</label>
                <span>${item.reworkDetails.reason}</span>
            </div>
            <div class="form-group">
                <label>Requested By:</label>
                <span>${requestedByUser ? requestedByUser.name : 'Unknown'}</span>
            </div>
            <div class="form-group">
                <label>Requested At:</label>
                <span>${new Date(item.reworkDetails.requestedAt).toLocaleString()}</span>
            </div>
        `;
    }
    
    document.getElementById('modal-body').innerHTML = modalBody;

    // Add event listeners for download buttons
    const downloadButtons = document.querySelectorAll('.download-btn[data-file-index]');
    downloadButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const fileIndex = parseInt(this.dataset.fileIndex);
            const itemId = this.dataset.itemId;
            const currentItem = items.find(i => i.itemId === itemId);
            
            if (currentItem && currentItem.attachments && currentItem.attachments[fileIndex]) {
                const file = currentItem.attachments[fileIndex];
                downloadFile(file.name, file.data, file.type);
            }
        });
    });
    
    // Show appropriate action buttons based on user role and item status
    const requestReworkBtn = document.getElementById('request-rework-btn');
    const completeReworkBtn = document.getElementById('complete-rework-btn');
    
    requestReworkBtn.classList.add('hidden');
    completeReworkBtn.classList.add('hidden');
    
    if (currentUser.role === 'staff' && (item.status === 'in_progress' || item.status === 'rework_done')) {
        requestReworkBtn.classList.remove('hidden');
        requestReworkBtn.dataset.itemId = itemId;
    }
    
    if ((currentUser.role === 'developer' || currentUser.role === 'staff') && item.status === 'rework_pending' && item.assignedTo === currentUser.uid) {
        completeReworkBtn.classList.remove('hidden');
        completeReworkBtn.dataset.itemId = itemId;
    }
    
    document.getElementById('item-modal').classList.remove('hidden');
}

// Rework functions
async function handleRequestRework() {
    const itemId = document.getElementById('request-rework-btn').dataset.itemId;
    const reason = prompt('Enter rework reason:');
    
    if (reason) {
        const item = items.find(i => i.itemId === itemId);
        
        // Prepare update data
        const updateData = {
            status: 'rework_pending',
            reworkRequired: true,
            reworkDetails: {
                reason: reason,
                requestedBy: currentUser.uid,
                requestedAt: new Date().toISOString(),
                completedAt: null,
                remarks: '',
                attachments: []
            },
            lastUpdated: new Date().toISOString()
        };
        
        try {
            // Update item in Firestore
            await updateDoc(doc(db, 'items', item.id), updateData);
            
            // Add log entry to Firestore
            await addDoc(collection(db, 'logs'), {
                itemId: itemId,
                action: 'rework_requested',
                description: `Rework requested: ${reason}`,
                performedBy: currentUser.uid,
                timestamp: new Date().toISOString()
            });
            
            // Update local array
            item.status = 'rework_pending';
            item.reworkRequired = true;
            item.reworkDetails = updateData.reworkDetails;
            item.lastUpdated = updateData.lastUpdated;
            
            document.getElementById('item-modal').classList.add('hidden');
            showDashboard(); // Refresh dashboard
            showMessage('Rework request submitted successfully', 'success');
            
        } catch (error) {
            console.error('Error updating rework request:', error);
            showMessage('Error submitting rework request. Please try again.', 'error');
        }
    }
}

async function handleCompleteRework() {
    const itemId = document.getElementById('complete-rework-btn').dataset.itemId;
    const remarks = prompt('Enter completion remarks (optional):') || '';
    
    const item = items.find(i => i.itemId === itemId);
    
    // Prepare update data
    const updateData = {
        status: 'rework_done',
        reworkDetails: {
            ...item.reworkDetails,
            completedAt: new Date().toISOString(),
            remarks: remarks
        },
        lastUpdated: new Date().toISOString()
    };
    
    try {
        // Update item in Firestore
        await updateDoc(doc(db, 'items', item.id), updateData);
        
        // Add log entry to Firestore
        await addDoc(collection(db, 'logs'), {
            itemId: itemId,
            action: 'rework_completed',
            description: `Rework completed${remarks ? ': ' + remarks : ''}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
        
        // Update local array
        item.status = 'rework_done';
        item.reworkDetails.completedAt = updateData.reworkDetails.completedAt;
        item.reworkDetails.remarks = remarks;
        item.lastUpdated = updateData.lastUpdated;
        
        document.getElementById('item-modal').classList.add('hidden');
        showDashboard(); // Refresh dashboard
        showMessage('Rework completed successfully', 'success');
        
    } catch (error) {
        console.error('Error completing rework:', error);
        showMessage('Error completing rework. Please try again.', 'error');
    }
}

// User management
function showAddUserModal() {
    document.getElementById('user-modal').classList.remove('hidden');
}

function hideUserModal() {
    document.getElementById('user-modal').classList.add('hidden');
    document.getElementById('user-form').reset();
}

async function handleAddUser(e) {
    e.preventDefault();
    
    const email = document.getElementById('user-email-input').value;
    const password = document.getElementById('user-password-input').value;
    const name = document.getElementById('user-name-input').value;
    const role = document.getElementById('user-role-input').value;
    const department = document.getElementById('user-department-input').value;
    const contactNumber = document.getElementById('user-contact-input').value;
    
    try {
        // Show loading state
        const submitBtn = e.target.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Creating User...';
        submitBtn.disabled = true;
        
        console.log('Starting user creation process...');
        
        // Create user in Firebase Auth using secondary instance (won't affect current admin session)
        console.log('Creating user in Firebase Auth...');
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        const newUser = userCredential.user;
        console.log('User created in Firebase Auth:', newUser.uid);
        
        // Sign out from secondary auth to clean up
        await signOut(secondaryAuth);
        console.log('Signed out from secondary auth');
        
        // Create user document in Firestore
        const userData = {
            uid: newUser.uid,
            name: name,
            email: email,
            role: role,
            department: department,
            contactNumber: contactNumber,
            createdAt: new Date().toISOString(),
            lastLogin: null
        };
        
        console.log('Creating Firestore document with data:', userData);
        await setDoc(doc(db, 'users', newUser.uid), userData);
        console.log('Firestore document created with UID as document ID:', newUser.uid);
        
        // Log the user creation activity
        await addDoc(collection(db, 'logs'), {
            action: 'user_created',
            performedBy: currentUser.uid,
            performedByName: currentUser.name,
            targetUserId: newUser.uid,
            targetUserName: name,
            timestamp: new Date().toISOString(),
            details: `New user created: ${name} (${role})`
        });
        console.log('Activity log created');
        
        // Reset form and hide modal
        hideUserModal();
        
        // Show success message
        showMessage('User created successfully in both Authentication and Firestore', 'success');
        
        // Reset button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        
        // Automatically refresh the page to show latest data
        setTimeout(() => {
            location.reload();
        }, 1500); // Small delay to show success message
        
    } catch (error) {
        console.error('Error creating user:', error);
        
        // Reset button state
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Add User';
        submitBtn.disabled = false;
        
        // Show error message
        if (error.code === 'auth/email-already-in-use') {
            showMessage('Email address is already in use', 'error');
        } else if (error.code === 'auth/weak-password') {
            showMessage('Password should be at least 6 characters', 'error');
        } else if (error.code === 'auth/invalid-email') {
            showMessage('Invalid email address', 'error');
        } else {
            showMessage('Error creating user: ' + error.message, 'error');
        }
    }
}

// User editing functions
function showEditUserModal(uid) {
    const user = users.find(u => u.uid === uid);
    if (!user) return;
    
    // Use a more robust approach with multiple attempts to find the modal
    let modalAttempts = 0;
    const maxModalAttempts = 20; // Increase max attempts
    
    const findAndShowModal = function() {
        // Try to find the modal
        const modal = document.getElementById('edit-user-modal');
        
        if (!modal) {
            console.error('Edit user modal not found');
            modalAttempts++;
            if (modalAttempts < maxModalAttempts) {
                // Try again after a delay
                setTimeout(findAndShowModal, 300); // Increase delay
            } else {
                // Last resort: try to recreate the modal if it doesn't exist
                console.log('Attempting to recreate modal as last resort');
                createEditUserModal(uid);
            }
            return;
        }
        
        // Modal found, make it visible
        modal.classList.remove('hidden');
        
        // Now try to access the form elements
        let formAttempts = 0;
        const maxFormAttempts = 10; // Increase max attempts
        
        const fillModalForm = function() {
            // Try to access the form elements
            const uidField = document.getElementById('edit-user-uid');
            const nameField = document.getElementById('edit-user-name-input');
            const emailField = document.getElementById('edit-user-email-input');
            const passwordField = document.getElementById('edit-user-password-input');
            const roleField = document.getElementById('edit-user-role-input');
            const departmentField = document.getElementById('edit-user-department-input');
            const contactField = document.getElementById('edit-user-contact-input');
            
            // Check if all required elements exist
            if (!uidField || !nameField || !emailField || !passwordField || 
                !roleField || !departmentField || !contactField) {
                formAttempts++;
                if (formAttempts < maxFormAttempts) {
                    // Try again after a delay
                    setTimeout(fillModalForm, 200); // Increase delay
                    return;
                } else {
                    console.error('One or more edit form elements not found after multiple attempts');
                    modal.classList.add('hidden'); // Hide modal again if elements not found
                    return;
                }
            }
            
            // Set values
            uidField.value = user.uid;
            nameField.value = user.name;
            emailField.value = user.email;
            passwordField.value = ''; // Don't show current password
            roleField.value = user.role;
            departmentField.value = user.department;
            contactField.value = user.contactNumber;
        };
        
        // Start filling the form
        fillModalForm();
    };
    
    // Start the process
    findAndShowModal();
}

// Add this new function to create the modal if it doesn't exist
function createEditUserModal(uid) {
    // Check if the modal already exists
    if (document.getElementById('edit-user-modal')) return;
    
    // Create the modal structure
    const modalHTML = `
    <div id="edit-user-modal" class="modal hidden">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2>Edit User</h2>
            <form id="edit-user-form">
                <input type="hidden" id="edit-user-uid">
                <div class="form-group">
                    <label for="edit-user-name">Name:</label>
                    <input type="text" id="edit-user-name-input" required>
                </div>
                <div class="form-group">
                    <label for="edit-user-email">Email:</label>
                    <input type="email" id="edit-user-email-input" required>
                </div>
                <div class="form-group">
                    <label for="edit-user-password">Password:</label>
                    <input type="password" id="edit-user-password-input" placeholder="Leave blank to keep current password">
                </div>
                <div class="form-group">
                    <label for="edit-user-role">Role:</label>
                    <select id="edit-user-role-input" required>
                        <option value="">Select Role</option>
                        <option value="admin">Admin</option>
                        <option value="staff">Staff</option>
                        <option value="developer">Developer</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="edit-user-department">Department:</label>
                    <input type="text" id="edit-user-department-input" required>
                </div>
                <div class="form-group">
                    <label for="edit-user-contact">Contact Number:</label>
                    <input type="tel" id="edit-user-contact-input" required>
                </div>
                <div class="modal-actions">
                    <button type="submit" class="btn-primary">Save Changes</button>
                    <button type="button" id="cancel-edit-user-btn" class="btn-secondary">Cancel</button>
                </div>
            </form>
        </div>
    </div>`;
    
    // Append to body
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Add event listeners
    const modal = document.getElementById('edit-user-modal');
    const closeBtn = modal.querySelector('.close');
    const cancelBtn = document.getElementById('cancel-edit-user-btn');
    const form = document.getElementById('edit-user-form');
    
    closeBtn.addEventListener('click', hideEditUserModal);
    cancelBtn.addEventListener('click', hideEditUserModal);
    form.addEventListener('submit', handleEditUser);
    
    // Show the modal and populate it
    showEditUserModal(uid);
}

function hideEditUserModal() {
    document.getElementById('edit-user-modal').classList.add('hidden');
    document.getElementById('edit-user-form').reset();
}

async function handleEditUser(e) {
    e.preventDefault();
    
    const uid = document.getElementById('edit-user-uid').value;
    const user = users.find(u => u.uid === uid);
    if (!user) {
        showMessage('User not found', 'error');
        return;
    }
    
    const newEmail = document.getElementById('edit-user-email-input').value;
    const newPassword = document.getElementById('edit-user-password-input').value;
    const newName = document.getElementById('edit-user-name-input').value;
    const newRole = document.getElementById('edit-user-role-input').value;
    const newDepartment = document.getElementById('edit-user-department-input').value;
    const newContactNumber = document.getElementById('edit-user-contact-input').value;
    
    // Check if email already exists (but ignore the current user's email)
    if (newEmail !== user.email && users.find(u => u.email === newEmail)) {
        showMessage('Email already exists', 'error');
        return;
    }
    
    // Declare variables outside try block to fix scope issue
    let submitBtn = null;
    let originalText = '';
    
    try {
        // Show loading state
        submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            originalText = submitBtn.textContent;
            submitBtn.textContent = 'Updating...';
            submitBtn.disabled = true;
        }
        
        // Find the correct document ID for this user
        // Since users were created with addDoc(), we need to find by uid field
        const usersQuery = query(collection(db, 'users'), where('uid', '==', uid));
        const querySnapshot = await getDocs(usersQuery);
        
        if (querySnapshot.empty) {
            throw new Error('User document not found in Firestore');
        }
        
        // Get the actual document ID
        const userDocId = querySnapshot.docs[0].id;
        const userDocRef = doc(db, 'users', userDocId);
        
        // Update Firestore document
        const updateData = {
            name: newName,
            email: newEmail,
            role: newRole,
            department: newDepartment,
            contactNumber: newContactNumber,
            lastUpdated: new Date().toISOString()
        };
        
        await updateDoc(userDocRef, updateData);
        
        // Update Firebase Auth email and password if changed
        if (newEmail !== user.email || newPassword) {
            try {
                // Sign in with secondary auth to update the user
                const userCredential = await signInWithEmailAndPassword(secondaryAuth, user.email, user.password || 'defaultPassword');
                const authUser = userCredential.user;
                
                // Update email if changed
                if (newEmail !== user.email) {
                    await updateEmail(authUser, newEmail);
                }
                
                // Update password if provided
                if (newPassword) {
                    await updatePassword(authUser, newPassword);
                    // Update the stored password in Firestore for future operations
                    await updateDoc(userDocRef, { password: newPassword });
                }
                
                // Sign out from secondary auth
                await signOut(secondaryAuth);
            } catch (authError) {
                console.warn('Auth update failed, but Firestore update succeeded:', authError);
                // Continue with the process even if auth update fails
            }
        }
        
        // Update local user object
        user.name = newName;
        user.email = newEmail;
        if (newPassword) {
            user.password = newPassword;
        }
        user.role = newRole;
        user.department = newDepartment;
        user.contactNumber = newContactNumber;
        
        // Log the activity
        await addDoc(collection(db, 'logs'), {
                    action: 'User Updated',
                    itemId: null,
                    performedBy: currentUser.uid,
                    timestamp: new Date().toISOString(),
                    details: `Updated user: ${newName} (${newEmail})`
                });
        
        hideEditUserModal();
        loadUsersTable();
        showMessage('User updated successfully', 'success');
        
        // Auto-refresh page after 1.5 seconds
        setTimeout(() => {
            location.reload();
        }, 1500);
        
    } catch (error) {
        console.error('Error updating user:', error);
        showMessage('Error updating user: ' + error.message, 'error');
    } finally {
        // Reset button state
        if (submitBtn) {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    }
}

function displaySelectedFiles(files) {
    const filesList = document.getElementById('selected-files-list');
    filesList.innerHTML = '';
    
    files.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <div class="file-info">
                <svg class="file-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                </svg>
                <div>
                    <div class="file-name">${file.name}</div>
                    <div class="file-size">${formatFileSize(file.size)}</div>
                </div>
            </div>
            <button type="button" class="file-remove" onclick="removeFile(${index})">
                <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 18L18 6M6 6l12 12"></path>
                </svg>
            </button>
        `;
        filesList.appendChild(fileItem);
    });
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function removeFile(index) {
    const fileInput = document.getElementById('item-attachments-input');
    const dt = new DataTransfer();
    const files = Array.from(fileInput.files);
    
    files.forEach((file, i) => {
        if (i !== index) {
            dt.items.add(file);
        }
    });
    
    fileInput.files = dt.files;
    displaySelectedFiles(Array.from(dt.files));
}

// Utility functions
function showMessage(message, type) {
    const errorDiv = document.getElementById('error-message');
    const successDiv = document.getElementById('success-message');
    
    // Hide both messages first
    errorDiv.classList.add('hidden');
    successDiv.classList.add('hidden');
    
    if (type === 'error') {
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
    } else {
        successDiv.textContent = message;
        successDiv.classList.remove('hidden');
    }
    
    // Auto-hide after 5 seconds
    setTimeout(hideMessage, 5000);
}

function hideMessage() {
    document.getElementById('error-message').classList.add('hidden');
    document.getElementById('success-message').classList.add('hidden');
}

// Load user's items
function loadUserItems() {
    console.log('Loading user items...');
    // Add this check at the beginning of the function
    if (!currentUser) {
        console.log('Cannot load items: No user is logged in');
        return;
    }
    
    const container = document.getElementById('user-items-container');
    if (!container) {
        console.error('User items container not found');
        return;
    }
    console.log('User items container found:', container);
    
    // Filter items based on the current user
    let userItems;
    if (currentUser.role === 'admin') {
        // For admin, show ALL items (admins can manage all items)
        userItems = items;
    } else {
        // For staff and developers, show items assigned to them
        userItems = items.filter(item => item.assignedTo === currentUser.uid);
    }
    
    // Apply sorting
    const sortBy = document.getElementById('items-sort-by')?.value || 'lastUpdated';
    const sortOrder = document.getElementById('items-sort-order')?.value || 'desc';
    
    userItems.sort((a, b) => {
        let valueA, valueB;
        
        if (sortBy === 'lastUpdated') {
            valueA = new Date(a.lastUpdated).getTime();
            valueB = new Date(b.lastUpdated).getTime();
        } else {
            valueA = a[sortBy];
            valueB = b[sortBy];
        }
        
        if (valueA < valueB) return sortOrder === 'asc' ? -1 : 1;
        if (valueA > valueB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
    });
    
    // Display items
    if (userItems.length === 0) {
        container.innerHTML = '<p>No items found.</p>';
    } else {
        console.log('=== loadUserItems Debug ===');
console.log('currentUser:', currentUser);
console.log('userItems:', userItems);
console.log('Total items to display:', userItems.length);

container.innerHTML = userItems.map(item => {
    const assignedUser = users.find(u => u.uid === item.assignedTo);
    const canEdit = canUserEditItem(currentUser, item);
    const canDelete = canUserDeleteItem(currentUser, item);
    
    console.log(`Item ${item.itemId}:`, {
        canEdit: canEdit,
        canDelete: canDelete,
        createdBy: item.createdBy,
        assignedTo: item.assignedTo
    });
    
    return `
        <div class="item-card" data-item-id="${item.itemId}">
            <div class="item-header">
                <div class="item-id">${item.itemId}</div>
                <span class="status-badge status-${item.status}">${item.status.replace('_', ' ')}</span>
            </div>
            <div class="item-name">${item.name}</div>
            <div class="item-meta">
                Assigned to: ${assignedUser ? assignedUser.name : 'Unassigned'}<br>
                Last updated: ${new Date(item.lastUpdated).toLocaleDateString()}
            </div>
            <div class="item-actions">
            ${canEdit ? `<button class="btn-edit edit-item-btn" data-item-id="${item.itemId}">Edit</button>` : ''}
            ${canDelete ? `<button class="btn-delete delete-item-btn" data-item-id="${item.itemId}">Delete</button>` : ''}
        </div>
        </div>
    `;
}).join('');
        
        // Add event listeners to item cards
        container.querySelectorAll('.item-card').forEach(card => {
            card.addEventListener('click', function(e) {
                // Only trigger if not clicking on a button
                if (!e.target.classList.contains('btn-edit') && 
                    !e.target.classList.contains('btn-delete')) {
                    const itemId = this.dataset.itemId;
                    showItemDetail(itemId);
                }
            });
        });
        
        // Add event listeners to edit buttons
        container.querySelectorAll('.edit-item-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation(); // Prevent item card click
                const itemId = this.dataset.itemId;
                const item = items.find(i => i.itemId === itemId);
                
                // Check permissions before allowing edit
                if (!canUserEditItem(currentUser, item)) {
                    showMessage('You do not have permission to edit this item', 'error');
                    return;
                }
                
                showEditItemModal(itemId);
            });
        });
        
        // Add event listeners to delete buttons
        container.querySelectorAll('.delete-item-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.stopPropagation(); // Prevent item card click
                const itemId = this.dataset.itemId;
                const item = items.find(i => i.itemId === itemId);
                
                // Check permissions before allowing delete
                if (!canUserDeleteItem(currentUser, item)) {
                    showMessage('You do not have permission to delete this item', 'error');
                    return;
                }
                
                if (confirm(`Are you sure you want to delete item ${itemId}?`)) {
                    deleteItem(itemId);
                }
            });
        });
    }
}

// Function to populate assigned to dropdown
function populateAssignedToDropdown() {
    const assignedToSelect = document.getElementById('item-assigned-to-input');
    assignedToSelect.innerHTML = '<option value="">Select User</option>';
    
    // Group users by role for better organization
    const usersByRole = {
        admin: users.filter(user => user.role === 'admin'),
        staff: users.filter(user => user.role === 'staff'),
        developer: users.filter(user => user.role === 'developer')
    };
    
    // Add optgroup for each role
    const roles = ['admin', 'staff', 'developer'];
    roles.forEach(role => {
        if (usersByRole[role].length > 0) {
            const optgroup = document.createElement('optgroup');
            optgroup.label = role.charAt(0).toUpperCase() + role.slice(1) + 's';
            
            usersByRole[role].forEach(user => {
                const option = document.createElement('option');
                option.value = user.uid;
                option.textContent = `${user.name} (${user.department})`;
                optgroup.appendChild(option);
            });
            
            assignedToSelect.appendChild(optgroup);
        }
    });
}

// Function to show edit item modal
function showEditItemModal(itemId) {
    const item = items.find(i => i.itemId === itemId);
    if (!item) return;
    
    // Check permissions
    if (!canUserEditItem(currentUser, item)) {
        showMessage('You do not have permission to edit this item', 'error');
        return;
    }
    
    // Populate the assigned to dropdown with all users
    populateAssignedToDropdown();
    
    // Populate the form with item details
    document.getElementById('item-id-input').value = item.itemId;
    document.getElementById('item-id-input').readOnly = true; // Don't allow changing ID
    document.getElementById('item-name-input').value = item.name;
    document.getElementById('item-status-input').value = item.status;
    document.getElementById('item-assigned-to-input').value = item.assignedTo;
    
    // Show/hide rework details
    const reworkDetailsSection = document.getElementById('rework-details-section');
    if (item.status === 'rework_pending' && item.reworkDetails) {
        reworkDetailsSection.classList.remove('hidden');
        document.getElementById('rework-reason-input').value = item.reworkDetails.reason;
    } else {
        reworkDetailsSection.classList.add('hidden');
    }
    
    // Change form submission handler
    const form = document.getElementById('add-item-form');
    form.removeEventListener('submit', handleAddItem);
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        handleEditItem(itemId);
    });
    
    // Change modal title
    document.querySelector('#item-add-modal h2').textContent = 'Edit Item';
    document.querySelector('#item-add-modal .btn-primary').textContent = 'Save Changes';
    
    // Show the modal
    document.getElementById('item-add-modal').classList.remove('hidden');
}

// Function to handle editing an item
async function handleEditItem(itemId) {
    const item = items.find(i => i.itemId === itemId);
    if (!item) {
        showMessage('Item not found', 'error');
        return;
    }
    
    // Get form values
    const itemName = document.getElementById('item-name-input').value;
    const itemStatus = document.getElementById('item-status-input').value;
    const assignedTo = document.getElementById('item-assigned-to-input').value;
    
    // Prepare update data
    const updateData = {
        name: itemName,
        status: itemStatus,
        assignedTo: assignedTo,
        lastUpdated: new Date().toISOString()
    };
    
    // Update rework details if needed
    if (itemStatus === 'rework_pending') {
        const reworkReason = document.getElementById('rework-reason-input').value;
        if (!item.reworkDetails) {
            updateData.reworkDetails = {
                reason: reworkReason,
                requestedBy: currentUser.uid,
                requestedAt: new Date().toISOString(),
                completedAt: null,
                remarks: '',
                attachments: []
            };
        } else {
            updateData.reworkDetails = {
                ...item.reworkDetails,
                reason: reworkReason
            };
        }
        updateData.reworkRequired = true;
    } else if (item.status !== 'rework_pending' && item.reworkRequired) {
        // If status changed from rework_pending, keep rework details but update flag
        updateData.reworkRequired = false;
    }
    
    try {
        // Update item in Firestore
        await updateDoc(doc(db, 'items', item.id), updateData);
        
        // Add log entry to Firestore
        await addDoc(collection(db, 'logs'), {
            itemId: itemId,
            action: 'item_updated',
            description: `Item updated: ${itemName}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
        
        // Reset form and event listener
        const form = document.getElementById('add-item-form');
        form.removeEventListener('submit', function(e) {
            e.preventDefault();
            handleEditItem(itemId);
        });
        form.addEventListener('submit', handleAddItem);
        form.reset();
        
        // Reset modal title and button text
        document.querySelector('#item-add-modal h2').textContent = 'Add New Item';
        document.querySelector('#item-add-modal .btn-primary').textContent = 'Add Item';
        
        // Hide the modal
        document.getElementById('item-add-modal').classList.add('hidden');
        
        // IMPORTANT: Reload data from Firestore instead of manual updates
        await loadItems(); // This will automatically call updateDashboardStats, loadItemsTable, and loadUserItems
        await loadLogs(); // Reload logs to include the new log entry
        
        showMessage('Item updated successfully', 'success');
        
    } catch (error) {
        console.error('Error updating item:', error);
        showMessage('Error updating item. Please try again.', 'error');
    }
}

async function deleteItem(itemId) {
    // Find the item
    const itemIndex = items.findIndex(i => i.itemId === itemId);
    if (itemIndex === -1) {
        showMessage('Item not found', 'error');
        return;
    }
    
    const item = items[itemIndex];
    
    // Check permissions
    if (!canUserDeleteItem(currentUser, item)) {
        showMessage('You do not have permission to delete this item', 'error');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this item? This action cannot be undone.')) {
        return;
    }
    
    const itemName = item.name;
    
    try {
        // Delete item from Firestore
        await deleteDoc(doc(db, 'items', item.id));
        
        // Add log entry to Firestore
        await addDoc(collection(db, 'logs'), {
            itemId: itemId,
            action: 'item_deleted',
            description: `Item deleted: ${itemName}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
        
        // Remove from local array
        items.splice(itemIndex, 1);
        
        // Refresh displays
        loadUserItems();
        loadItemsTable();
        updateDashboardStats();
        
        showMessage('Item deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting item:', error);
        showMessage('Error deleting item. Please try again.', 'error');
    }
}

// Close modals when clicking outside
window.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.add('hidden');
    }
});

// Enhanced Activity and Users Management
function loadActivitySection() {
    loadActivityLogsFull();
    initializeActivitySorting();
}

function loadUsersSection() {
    loadUsersTableFull();
    initializeUsersSorting();
}

function loadActivityLogsFull() {
    const container = document.getElementById('activity-logs-full');
    if (!container) return;
    
    const sortBy = document.getElementById('activity-sort-by')?.value || 'timestamp';
    const sortOrder = document.getElementById('activity-sort-order')?.value || 'desc';
    
    let sortedLogs = [...logs].sort((a, b) => {
        let aVal = a[sortBy];
        let bVal = b[sortBy];
        
        if (sortBy === 'timestamp') {
            aVal = new Date(aVal);
            bVal = new Date(bVal);
        } else if (sortBy === 'performedBy') {
            const userA = users.find(u => u.uid === aVal);
            const userB = users.find(u => u.uid === bVal);
            aVal = userA ? userA.name : 'Unknown';
            bVal = userB ? userB.name : 'Unknown';
        }
        
        if (sortOrder === 'asc') {
            return aVal > bVal ? 1 : -1;
        } else {
            return aVal < bVal ? 1 : -1;
        }
    });
    
    // Display activities in card format
    container.innerHTML = sortedLogs.map(log => {
        const user = users.find(u => u.uid === log.performedBy);
        // Add error handling for invalid dates
        let formattedDate;
        try {
            formattedDate = new Date(log.timestamp).toLocaleString();
            if (formattedDate === 'Invalid Date') {
                formattedDate = 'Invalid Date';
            }
        } catch (error) {
            formattedDate = 'Invalid Date';
        }
        
        return `
            <div class="activity-item-enhanced">
                <div class="activity-content">
                    <div class="activity-description">${log.description || log.action || 'Unknown action'}</div>
                    <div class="activity-meta">
                        <span>Item: <strong>${log.itemId || 'N/A'}</strong></span>
                        <span>By: <strong>${user ? user.name : 'Unknown'}</strong></span>
                        <span>${getActionBadge(log.action)}</span>
                    </div>
                </div>
                <div class="activity-actions">
                    <div class="activity-timestamp">${formattedDate}</div>
                </div>
            </div>
        `;
    }).join('');

}

//Load users table full
function loadUsersTableFull() {
    const container = document.getElementById('users-table-full');
    if (!container) return;
    
    const sortBy = document.getElementById('users-sort-by')?.value || 'name';
    const sortOrder = document.getElementById('users-sort-order')?.value || 'asc';
    
    let sortedUsers = [...users].sort((a, b) => {
        let aVal = a[sortBy];
        let bVal = b[sortBy];
        
        if (sortBy === 'lastLogin') {
            aVal = new Date(aVal);
            bVal = new Date(bVal);
        }
        
        if (sortOrder === 'asc') {
            return aVal > bVal ? 1 : -1;
        } else {
            return aVal < bVal ? 1 : -1;
        }
    });
    
    container.innerHTML = `
        <table class="table-enhanced">
            <thead>
                <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Contact</th>
                    <th>Last Login</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${sortedUsers.map(user => `
                    <tr>
                        <td>
                            <div class="user-info">
                                <div class="user-avatar">${user.name.charAt(0).toUpperCase()}</div>
                                <div class="user-details">
                                    <div class="user-name">${user.name}</div>
                                    <div class="user-email">${user.email}</div>
                                </div>
                            </div>
                        </td>
                        <td><span class="status-badge status-${user.role}">${user.role}</span></td>
                        <td>${user.department}</td>
                        <td>${user.contactNumber}</td>
                        <td>${new Date(user.lastLogin).toLocaleString()}</td>
                        <td>
                            <button class="btn-edit" data-uid="${user.uid}">Edit</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function initializeActivitySorting() {
    const sortBySelect = document.getElementById('activity-sort-by');
    const sortOrderSelect = document.getElementById('activity-sort-order');
    const refreshBtn = document.getElementById('activity-refresh-btn');
    
    if (sortBySelect) {
        sortBySelect.addEventListener('change', loadActivityLogsFull);
    }
    
    if (sortOrderSelect) {
        sortOrderSelect.addEventListener('change', loadActivityLogsFull);
    }
    
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadActivityLogsFull);
    }
}

function initializeUsersSorting() {
    const sortBySelect = document.getElementById('users-sort-by');
    const sortOrderSelect = document.getElementById('users-sort-order');
    const refreshBtn = document.getElementById('users-refresh-btn');
    const addUserBtn = document.getElementById('add-user-btn-users');
    
    if (sortBySelect) {
        sortBySelect.addEventListener('change', loadUsersTableFull);
    }
    
    if (sortOrderSelect) {
        sortOrderSelect.addEventListener('change', loadUsersTableFull);
    }
    
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadUsersTableFull);
    }
    
    if (addUserBtn) {
        addUserBtn.addEventListener('click', showAddUserModal);
    }
}

function getActionBadge(action) {
    const badges = {
        'rework_requested': { text: 'Rework Requested', class: 'action-rework-requested' },
        'rework_completed': { text: 'Rework Completed', class: 'action-rework-completed' },
        'item_created': { text: 'Item Created', class: 'action-item-created' },
        'item_updated': { text: 'Item Updated', class: 'action-item-updated' },
        'item_deleted': { text: 'Item Deleted', class: 'action-item-deleted' },
        'status_updated': { text: 'Status Updated', class: 'action-status-updated' },
        'user_login': { text: 'User Login', class: 'action-user-login' },
        'user_created': { text: 'User Created', class: 'action-user-created' },
        'group_created': { text: 'Group Created', class: 'action-group-created' },
        'group_updated': { text: 'Group Updated', class: 'action-group-updated' },
        'group_deleted': { text: 'Group Deleted', class: 'action-group-deleted' }
    };
    
    const badge = badges[action];
    if (badge) {
        return `<span class="activity-badge ${badge.class}">${badge.text}</span>`;
    }
    
    // Fallback for unknown actions
    const fallbackText = action ? action.replace('_', ' ').toUpperCase() : 'UNKNOWN';
    return `<span class="activity-badge action-default">${fallbackText}</span>`;
}

// Initialize sidebar functionality
function initializeSidebar() {
    const hamburgerMenu = document.getElementById('hamburger-menu');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    const sidebarClose = document.getElementById('sidebar-close');
    const profileMenu = document.getElementById('profile-menu');
    const editPasswordMenu = document.getElementById('edit-password-menu');
    const logoutMenu = document.getElementById('logout-menu');
    
    // New elements for dropdown within sidebar
    const sidebarMenuToggle = document.getElementById('sidebar-menu-toggle');
    const sidebarDropdown = document.getElementById('sidebar-dropdown');
    
    // Toggle sidebar
    hamburgerMenu.addEventListener('click', function() {
        hamburgerMenu.classList.toggle('active');
        sidebar.classList.toggle('active');
        sidebarOverlay.classList.toggle('active');
        document.body.style.overflow = sidebar.classList.contains('active') ? 'hidden' : 'auto';
    });
    
    // Close sidebar
    function closeSidebar() {
        hamburgerMenu.classList.remove('active');
        sidebar.classList.remove('active');
        sidebarOverlay.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
    
    sidebarClose.addEventListener('click', closeSidebar);
    sidebarOverlay.addEventListener('click', closeSidebar);
    
    // Toggle dropdown menu within sidebar
    if (sidebarMenuToggle && sidebarDropdown) {
        sidebarMenuToggle.addEventListener('click', function(e) {
            e.stopPropagation();
            sidebarDropdown.classList.toggle('show');
            sidebarMenuToggle.classList.toggle('active');
        });
    }
    
    // Handle navigation items in sidebar dropdown
    const sidebarNavItems = document.querySelectorAll('.sidebar-dropdown-item[data-section]');
    if (sidebarNavItems.length > 0) {
        sidebarNavItems.forEach(item => {
            item.addEventListener('click', function(e) {
                e.preventDefault();
                
                // Remove active class from all items
                sidebarNavItems.forEach(navItem => navItem.classList.remove('active'));
                
                // Add active class to clicked item
                this.classList.add('active');
                
                // Get the section to show
                const section = this.dataset.section;
                
                // Hide all dashboard sections
                const dashboardSections = document.querySelectorAll('.dashboard-section');
                dashboardSections.forEach(sec => sec.classList.remove('active'));
                
                // Show the selected section
                const targetSection = document.getElementById(section + '-section');
                if (targetSection) {
                    targetSection.classList.add('active');
                    
                    // Load section-specific content
                    if (section === 'activity') {
                        loadActivitySection();
                    } else if (section === 'users') {
                        loadUsersSection();
                    } else if (section === 'items') {
                        loadItemsSection();
                    }
                }
                
                // Close sidebar
                closeSidebar();
            });
        });
    }
    
    // Profile menu click
    profileMenu.addEventListener('click', function(e) {
        e.preventDefault();
        closeSidebar();
        showProfileModal();
    });
    
    // Edit password menu click
    editPasswordMenu.addEventListener('click', function(e) {
        e.preventDefault();
        closeSidebar();
        showEditPasswordModal();
    });
    
    // Logout menu click
    if (logoutMenu) {
        logoutMenu.addEventListener('click', function(e) {
            e.preventDefault();
            closeSidebar(); // Close the sidebar first
            handleLogout(); // Then handle the logout process
        });
    }
}

// Show profile modal
function showProfileModal() {
    if (!currentUser) return;
    
    document.getElementById('profile-name').textContent = currentUser.name;
    document.getElementById('profile-display-name').textContent = currentUser.name;
    document.getElementById('profile-display-email').textContent = currentUser.email;
    document.getElementById('profile-display-role').textContent = currentUser.role;
    document.getElementById('profile-display-department').textContent = currentUser.department;
    document.getElementById('profile-display-contact').textContent = currentUser.contactNumber;
    document.getElementById('profile-display-lastlogin').textContent = new Date(currentUser.lastLogin).toLocaleString();
    
    document.getElementById('profile-modal').classList.remove('hidden');
}

// Show edit password modal
function showEditPasswordModal() {
    document.getElementById('edit-password-modal').classList.remove('hidden');
    document.getElementById('edit-password-form').reset();
}

// Handle password change
async function handlePasswordChange(event) {
    event.preventDefault();
    
    const currentPassword = document.getElementById('current-password').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    
    // Validate new password
    if (newPassword.length < 6) {
        showMessage('New password must be at least 6 characters long', 'error');
        return;
    }
    
    // Validate password confirmation
    if (newPassword !== confirmPassword) {
        showMessage('New passwords do not match', 'error');
        return;
    }
    
    try {
        // Show loading state
        const submitBtn = event.target.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Changing Password...';
        submitBtn.disabled = true;
        
        // Get current user from Firebase Auth
        const user = auth.currentUser;
        if (!user) {
            throw new Error('No authenticated user found');
        }
        
        // Create credential for reauthentication
        const credential = EmailAuthProvider.credential(user.email, currentPassword);
        
        // Reauthenticate user with current password
        await reauthenticateWithCredential(user, credential);
        
        // Update password in Firebase Auth
        await updatePassword(user, newPassword);
        
        // Reset form and hide modal
        document.getElementById('edit-password-form').reset();
        document.getElementById('edit-password-modal').classList.add('hidden');
        
        // Reset button state
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        
        showMessage('Password changed successfully', 'success');
        
    } catch (error) {
        console.error('Password change error:', error);
        
        // Reset button state
        const submitBtn = event.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.textContent = 'Change Password';
            submitBtn.disabled = false;
        }
        
        let errorMessage = 'Error changing password';
        
        switch (error.code) {
            case 'auth/wrong-password':
                errorMessage = 'Current password is incorrect';
                break;
            case 'auth/weak-password':
                errorMessage = 'New password is too weak';
                break;
            case 'auth/requires-recent-login':
                errorMessage = 'Please log out and log back in, then try changing your password';
                break;
            case 'auth/too-many-requests':
                errorMessage = 'Too many failed attempts. Please try again later';
                break;
        }
        
        showMessage(errorMessage, 'error');
    }
}

// Update the navigation handler to load sections properly
function initializeItemsSorting() {
    const sortBySelect = document.getElementById('items-sort-by');
    const sortOrderSelect = document.getElementById('items-sort-order');
    const refreshBtn = document.getElementById('items-refresh-btn');
    const addItemBtn = document.getElementById('add-item-btn-items');
    
    if (sortBySelect) {
        sortBySelect.addEventListener('change', function() {
            if (currentUser) loadUserItems();
        });
    }
    
    if (sortOrderSelect) {
        sortOrderSelect.addEventListener('change', function() {
            if (currentUser) loadUserItems();
        });
    }
    
    if (refreshBtn) {
        refreshBtn.addEventListener('click', function() {
            if (currentUser) loadUserItems();
        });
    }
    
    if (addItemBtn) {
        addItemBtn.addEventListener('click', showAddItemModal);
    }
}

function loadItemsSection() {
    console.log('Loading items section...');
    loadUserItems();
    initializeItemsSorting();
    console.log('Items section loaded successfully');
}

// Helper function for sorting items
function sortItems(itemsArray, sortBy, sortOrder) {
    return [...itemsArray].sort((a, b) => {
        let valueA, valueB;
        
        if (sortBy === 'lastUpdated') {
            valueA = new Date(a[sortBy]).getTime();
            valueB = new Date(b[sortBy]).getTime();
        } else {
            valueA = a[sortBy];
            valueB = b[sortBy];
        }
        
        if (typeof valueA === 'string') {
            valueA = valueA.toLowerCase();
        }
        if (typeof valueB === 'string') {
            valueB = valueB.toLowerCase();
        }
        
        if (sortOrder === 'asc') {
            return valueA > valueB ? 1 : -1;
        } else {
            return valueA < valueB ? 1 : -1;
        }
    });
}

// Function to render item groups
async function deleteGroup(groupId) {
    if (!confirm('Are you sure you want to delete this group?')) return;
    
    const group = itemGroups.find(g => g.groupId === groupId);
    if (!group) {
        showMessage('Group not found', 'error');
        return;
    }
    
    try {
        // Delete group from Firestore
        await deleteDoc(doc(db, 'itemGroups', group.id));
        
        // Add log entry
        await addDoc(collection(db, 'logs'), {
            groupId: groupId,
            action: 'group_deleted',
            description: `Group deleted: ${group.name}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
        
        // Remove from local array
        const groupIndex = itemGroups.findIndex(g => g.groupId === groupId);
        if (groupIndex !== -1) {
            itemGroups.splice(groupIndex, 1);
        }
        
        // Refresh the display
        renderItemGroups(currentUser.role);
        
        showMessage('Group deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting group:', error);
        showMessage('Error deleting group. Please try again.', 'error');
    }
}

function renderItemGroups(role) {
    const containerId = role === 'staff' ? 'staff-item-groups' : 'dev-item-groups';
    const container = document.getElementById(containerId);
    if (!container) return;

    // Create header section with refresh button
    const headerSection = document.createElement('div');
    headerSection.className = 'section-header';
    headerSection.innerHTML = `
        <div class="header-content">
            <h2>Item Groups</h2>
            <div class="header-actions">
                <button class="btn-refresh" onclick="loadItemGroups().then(() => renderItemGroups('${role}'))">🔄 Refresh</button>
                <button class="btn-primary" onclick="showCreateGroupModal('${role}')">Create New Group</button>
            </div>
        </div>
    `;

    // Create groups container
    const groupsContainer = document.createElement('div');
    groupsContainer.className = 'groups-grid';

    // Clear and update container
    container.innerHTML = '';
    container.appendChild(headerSection);
    container.appendChild(groupsContainer);

    // Filter groups for current user
    const userGroups = itemGroups.filter(group => group.createdBy === currentUser.uid);

    if (userGroups.length === 0) {
        groupsContainer.innerHTML = '<p class="no-items">No item groups created yet</p>';
    } else {
        userGroups.forEach(group => {
            const groupCard = document.createElement('div');
            groupCard.className = 'group-card';
            groupCard.innerHTML = `
                <div class="group-content">
                    <div class="group-header">
                        <h3 class="group-name">${group.name}</h3>
                    </div>
                    <p class="group-description">${group.description}</p>
                    <div class="group-items">
                        ${group.itemIds.slice(0, 3).map(itemId => {
                            const item = items.find(i => i.itemId === itemId);
                            return item ? `<span class="group-item-tag">${item.itemId}</span>` : '';
                        }).join('')}
                        ${group.itemIds.length > 3 ? `<span class="group-item-tag">+${group.itemIds.length - 3} more</span>` : ''}
                    </div>
                    <div class="group-actions">
                        <button class="btn-view" onclick="showGroupDetail('${group.groupId}')">View Details</button>
                        <button class="btn-edit" onclick="showCreateGroupModal('${role}', '${group.groupId}')">Edit</button>
                        <button class="btn-delete" onclick="deleteGroup('${group.groupId}')">Delete</button>
                    </div>
                </div>
            `;
            groupsContainer.appendChild(groupCard);
        });
    }
}

// Function to download files
function downloadFile(fileName, fileData, fileType) {
    try {
        // Convert base64 to blob
        const byteCharacters = atob(fileData.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: fileType });
        
        // Create download link
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        showMessage(`File "${fileName}" downloaded successfully`, 'success');
    } catch (error) {
        console.error('Download error:', error);
        showMessage('Error downloading file', 'error');
    }
}

// Function to show group details
function deleteItemFromGroup(groupId, itemId) {
    const group = itemGroups.find(g => g.groupId === groupId);
    if (!group) return;

    // Remove the item from the group's itemIds array
    group.itemIds = group.itemIds.filter(id => id !== itemId);

    // Log the action - Replace the undefined logAction with proper addDoc
    try {
        addDoc(collection(db, 'logs'), {
            itemId: itemId,
            groupId: groupId,
            action: 'item_removed_from_group',
            description: `Item ${itemId} removed from group: ${group.name}`,
            performedBy: currentUser.uid,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error logging action:', error);
    }

    // Refresh the group detail display
    const modal = document.getElementById('group-detail-modal');
    if (modal) {
        document.body.removeChild(modal);
        showGroupDetail(group);
    }

    // Refresh the groups display
    renderItemGroups(currentUser.role);
}

function showGroupDetail(groupId) {
    const group = itemGroups.find(g => g.groupId === groupId);
    if (!group) return;

    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'group-detail-modal';
    
    const modalContent = `
        <div class="modal-content group-detail-content">
            <span class="close">&times;</span>
            <div class="group-detail-header">
                <h2>${group.name}</h2>
                <div class="group-meta">
                    <span>Created: ${new Date(group.createdAt).toLocaleString()}</span>
                </div>
            </div>
            <div class="group-detail-body">
                <p class="group-description">${group.description}</p>
                <h3>Items in this group:</h3>
                <div class="group-items-grid"></div>
            </div>
        </div>
    `;
    
    modal.innerHTML = modalContent;
    document.body.appendChild(modal);
    
    // Add items to the container
    const itemsContainer = modal.querySelector('.group-items-grid');
    group.itemIds.forEach(itemId => {
        const item = items.find(i => i.itemId === itemId);
        if (item) {
            const itemCard = document.createElement('div');
            itemCard.className = 'group-item-card';
            itemCard.innerHTML = `
                <div class="item-header">
                    <h4>${item.itemId} - ${item.name}</h4>
                    <span class="status-badge status-${item.status}">${item.status}</span>
                </div>
                <div class="item-actions">
                    <button class="btn-view" onclick="showItemDetail('${item.itemId}')">View Details</button>
                    <button class="btn-delete" onclick="deleteItemFromGroup('${group.groupId}', '${item.itemId}')">Delete</button>
                </div>
            `;
            itemsContainer.appendChild(itemCard);
        }
    });
    
    modal.classList.remove('hidden');
    
    const closeBtn = modal.querySelector('.close');
    closeBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        setTimeout(() => document.body.removeChild(modal), 300);
    });
}

// Function to show the modal for creating or editing an item group
function showCreateGroupModal(role, groupId = null) {
    const modal = document.getElementById('group-modal');
    const title = modal.querySelector('#group-modal-title');
    const form = modal.querySelector('#group-form');
    const saveBtn = modal.querySelector('#save-group-btn');
    const itemsSelection = modal.querySelector('#group-items-selection');

    // Add form submit event listener
    form.removeEventListener('submit', handleGroupFormSubmit); // Remove any existing listener
    form.addEventListener('submit', handleGroupFormSubmit); // Add fresh listener

    form.reset();
    document.getElementById('group-id-input').value = '';
    itemsSelection.innerHTML = ''; // Clear previous items

    // Populate items
    items.forEach(item => {
        const switchContainer = document.createElement('div');
        switchContainer.className = 'switch-container';

        const label = document.createElement('span');
        label.textContent = `${item.itemId} - ${item.name}`;

        const switchLabel = document.createElement('label');
        switchLabel.className = 'switch';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = item.itemId;

        const slider = document.createElement('span');
        slider.className = 'slider';

        switchLabel.appendChild(checkbox);
        switchLabel.appendChild(slider);

        switchContainer.appendChild(label);
        switchContainer.appendChild(switchLabel);
        itemsSelection.appendChild(switchContainer);
    });

    if (groupId) {
        // Editing existing group
        const group = itemGroups.find(g => g.groupId === groupId);
        if (group) {
            title.textContent = 'Edit Item Group';
            saveBtn.textContent = 'Save Changes';
            document.getElementById('group-id-input').value = group.groupId;
            document.getElementById('group-name-input').value = group.name;
            document.getElementById('group-description-input').value = group.description;

            // Check selected items
            group.itemIds.forEach(itemId => {
                const checkbox = itemsSelection.querySelector(`input[value="${itemId}"]`);
                if (checkbox) {
                    checkbox.checked = true;
                }
            });
        }
    } else {
        // Creating new group
        title.textContent = 'Create Item Group';
        saveBtn.textContent = 'Create Group';
    }

    // Make sure the save button is properly set up
    saveBtn.removeAttribute('disabled');
    saveBtn.type = 'submit'; // Ensure it's a submit button

    modal.classList.remove('hidden');
}

// Handle item group form submission
async function handleGroupFormSubmit(event) {
    event.preventDefault();

    const groupId = document.getElementById('group-id-input').value;
    const name = document.getElementById('group-name-input').value;
    const description = document.getElementById('group-description-input').value;
    const selectedItems = Array.from(document.querySelectorAll('#group-items-selection input:checked')).map(cb => cb.value);

    try {
        if (groupId) {
            // Update existing group in Firestore
            const group = itemGroups.find(g => g.groupId === groupId);
            if (group) {
                const updateData = {
                    name,
                    description,
                    itemIds: selectedItems,
                    lastUpdated: new Date().toISOString()
                };
                
                await updateDoc(doc(db, 'itemGroups', group.id), updateData);
                
                // Add log entry
                await addDoc(collection(db, 'logs'), {
                    groupId: groupId,
                    action: 'group_updated',
                    description: `Group updated: ${name}`,
                    performedBy: currentUser.uid,
                    timestamp: new Date().toISOString()
                });
                
                // Update local array
                const groupIndex = itemGroups.findIndex(g => g.groupId === groupId);
                if (groupIndex !== -1) {
                    itemGroups[groupIndex] = { ...itemGroups[groupIndex], ...updateData };
                }
                
                showMessage('Group updated successfully', 'success');
            }
        } else {
            // Create new group in Firestore
            const newGroup = {
                groupId: `group-${Date.now()}`,
                name,
                description,
                itemIds: selectedItems,
                createdAt: new Date().toISOString(),
                createdBy: currentUser.uid
            };
            
            const docRef = await addDoc(collection(db, 'itemGroups'), newGroup);
            
            // Add log entry
            await addDoc(collection(db, 'logs'), {
                groupId: newGroup.groupId,
                action: 'group_created',
                description: `Group created: ${name}`,
                performedBy: currentUser.uid,
                timestamp: new Date().toISOString()
            });
            
            // Add to local array with Firestore document ID
            itemGroups.push({ id: docRef.id, ...newGroup });
            
            showMessage('Group created successfully', 'success');
        }

        // Close the modal
        document.getElementById('group-modal').classList.add('hidden');
        
        // Refresh the groups display
        renderItemGroups(currentUser.role);
        
    } catch (error) {
        console.error('Error saving group:', error);
        showMessage('Error saving group. Please try again.', 'error');
    }
}

// Function to show user profile from search
function showUserProfile(uid) {
    const user = users.find(u => u.uid === uid);
    if (!user) return;
    
    // Navigate to users section
    const section = 'users';
    const dashboardSections = document.querySelectorAll('.dashboard-section');
    dashboardSections.forEach(sec => sec.classList.remove('active'));
    const targetSection = document.getElementById(section + '-section');
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Update navigation items to reflect current section
    document.querySelectorAll('.nav-item, .sidebar-dropdown-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-section') === section) {
            item.classList.add('active');
        }
    });
    
    // Scroll to top of the section for better visibility
    if (targetSection) {
        targetSection.scrollTop = 0;
    }
    
    // Close any open mobile navigation
    const sidebar = document.getElementById('sidebar');
    if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
    }
    
    // Highlight this user in the users table if possible
    const userRows = document.querySelectorAll('#users-table-full tr');
    userRows.forEach(row => {
        const editBtn = row.querySelector('.btn-edit');
        if (editBtn && editBtn.getAttribute('data-uid') === uid) {
            // Temporarily highlight the row
            row.style.backgroundColor = '#f0f7ff';
            setTimeout(() => {
                row.style.backgroundColor = '';
            }, 2000);
            
            // Scroll to the row
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    });
}

// Search functionality
function initializeSearch() {
    console.log('Initializing search...');
    const searchInput = document.getElementById('search-input');
    const searchButton = document.getElementById('search-button');
    
    if (!searchInput || !searchButton) {
        console.error('Search elements not found:', { searchInput, searchButton });
        return;
    }
    
    console.log('Search elements found, creating results container');
    // Create search results container
    const searchResults = document.createElement('div');
    searchResults.className = 'search-results';
    document.querySelector('.search-container').appendChild(searchResults);
    
    // Search function
    function performSearch(query) {
        if (!query || query.trim() === '') {
            searchResults.classList.remove('show');
            return;
        }
        
        query = query.toLowerCase().trim();
        searchResults.innerHTML = '';
        let resultsFound = 0;
        
        // Search in items
        const itemResults = items.filter(item => 
            item.itemId.toLowerCase().includes(query) || 
            item.name.toLowerCase().includes(query)
        ).slice(0, 5); // Limit to 5 results
        
        itemResults.forEach(item => {
            const resultItem = document.createElement('div');
            resultItem.className = 'search-result-item';
            resultItem.innerHTML = `
                <span class="result-type">Item</span>
                <span class="result-title">${item.itemId}: ${item.name}</span>
                <div class="result-info">Status: ${formatStatus(item.status)}</div>
            `;
            resultItem.addEventListener('click', () => {
                searchResults.classList.remove('show');
                searchInput.value = '';
                showItemDetails(item.itemId);
            });
            searchResults.appendChild(resultItem);
            resultsFound++;
        });
        
        // Search in users
        const userResults = users.filter(user => 
            user.name.toLowerCase().includes(query) || 
            user.email.toLowerCase().includes(query) ||
            user.department.toLowerCase().includes(query)
        ).slice(0, 3); // Limit to 3 results
        
        userResults.forEach(user => {
            const resultItem = document.createElement('div');
            resultItem.className = 'search-result-item';
            resultItem.innerHTML = `
                <span class="result-type">User</span>
                <span class="result-title">${user.name}</span>
                <div class="result-info">${user.email} - ${user.department}</div>
            `;
            resultItem.addEventListener('click', () => {
                searchResults.classList.remove('show');
                searchInput.value = '';
                showUserProfile(user.uid);
            });
            searchResults.appendChild(resultItem);
            resultsFound++;
        });
        
        // Search in activity logs
        const logResults = logs.filter(log => 
            log.action.toLowerCase().includes(query) || 
            log.details.toLowerCase().includes(query)
        ).slice(0, 3); // Limit to 3 results
        
        logResults.forEach(log => {
            const user = users.find(u => u.uid === log.performedBy) || { name: 'Unknown' };
            const resultItem = document.createElement('div');
            resultItem.className = 'search-result-item';
            resultItem.innerHTML = `
                <span class="result-type">Activity</span>
                <span class="result-title">${log.action}</span>
                <div class="result-info">By ${user.name} on ${new Date(log.timestamp).toLocaleString()}</div>
            `;
            resultItem.addEventListener('click', () => {
                searchResults.classList.remove('show');
                searchInput.value = '';
                // Navigate to activity section and highlight this log
                const section = 'activity';
                const dashboardSections = document.querySelectorAll('.dashboard-section');
                dashboardSections.forEach(sec => sec.classList.remove('active'));
                const targetSection = document.getElementById(section + '-section');
                if (targetSection) {
                    targetSection.classList.add('active');
                }
            });
            searchResults.appendChild(resultItem);
            resultsFound++;
        });
        
        // Show no results message if needed
        if (resultsFound === 0) {
            const noResults = document.createElement('div');
            noResults.className = 'search-result-item';
            noResults.textContent = 'No results found';
            searchResults.appendChild(noResults);
        }
        
        searchResults.classList.add('show');
    }
    
    // Format status for display
    function formatStatus(status) {
        return status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
    
    // Event listeners
    searchInput.addEventListener('input', () => {
        console.log('Search input event:', searchInput.value);
        performSearch(searchInput.value);
    });
    
    searchButton.addEventListener('click', () => {
        performSearch(searchInput.value);
    });
    
    // Close search results when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            searchResults.classList.remove('show');
        }
    });
    
    // Handle Enter key
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            performSearch(searchInput.value);
        }
    });
}

function updateNavigationHandler() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Remove active class from all items
            navItems.forEach(navItem => navItem.classList.remove('active'));
            
            // Add active class to clicked item
            this.classList.add('active');
            
            // Get the section to show
            const section = this.dataset.section;
            
            // Hide all dashboard sections in ALL dashboards
            document.querySelectorAll('.dashboard-section').forEach(sec => {
                sec.classList.remove('active');
            });
            
            // Show the selected section
            const targetSection = document.getElementById(section + '-section');
            if (targetSection) {
                targetSection.classList.add('active');
                
                // Load section-specific content with currentUser check
                if (section === 'activity') {
                    loadActivitySection();
                } else if (section === 'users') {
                    loadUsersSection();
                } else if (section === 'items') {
                    loadItemsSection();
                }
            }
            
            // Removed the code for closing the dropdown since it no longer exists
        });
    });
}
