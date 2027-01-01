// Data Suppliers
const suppliers = [
    {
        id: 1, name: "PT Sari Rasa Bahari", type: "Supplier Bahan Baku Makanan",
        rating: 4.8, reviews: 120, distance: 5, verified: true, delivery: "1–2 hari",
        product: "Tepung Terigu Premium", category: "Bahan Baku", unit: "kg",
        price: 11000, moq: 50, shipping: 0, image: "🌾",
        description: "Tepung terigu untuk kebutuhan produksi roti dan makanan.",
        lat: -5.42917, lng: 105.26139 // Bandar Lampung
    },
    {
        id: 2, name: "CV Makmur Jaya", type: "Supplier Kemasan & Bahan Baku",
        rating: 4.7, reviews: 95, distance: 8, verified: true, delivery: "2–2 hari",
        product: "Cup Plastik 16 oz", category: "Kemasan", unit: "pack",
        price: 85000, moq: 100, shipping: 235000, image: "🥤",
        description: "Kemasan minuman untuk usaha kuliner dan UMKM.",
        lat: -5.43500, lng: 105.27000
    },
    {
        id: 3, name: "Prima Kemasan", type: "Distributor Kemasan",
        rating: 4.6, reviews: 78, distance: 12, verified: true, delivery: "2–4 hari",
        product: "Box Makanan Kraft", category: "Kemasan", unit: "pack",
        price: 150000, moq: 50, shipping: 200000, image: "📦",
        description: "Kotak makanan kraft untuk takeaway dan katering.",
        lat: -5.42000, lng: 105.25000
    },
    {
        id: 4, name: "Berkah Pangan", type: "Grosir Bahan Makanan",
        rating: 4.5, reviews: 64, distance: 3, verified: false, delivery: "1–2 hari",
        product: "Gula Pasir", category: "Bahan Baku", unit: "kg",
        price: 14500, moq: 25, shipping: 50000, image: "🧂",
        description: "Gula pasir untuk kebutuhan produksi harian.",
        lat: -5.43100, lng: 105.26300
    },
    {
        id: 5, name: "Sentosa Packaging", type: "Distributor Kemasan",
        rating: 4.8, reviews: 110, distance: 18, verified: true, delivery: "3–4 hari",
        product: "Cup Plastik 16 oz", category: "Kemasan", unit: "pack",
        price: 79000, moq: 100, shipping: 120000, image: "🥤",
        description: "Pilihan cup plastik untuk minuman dingin.",
        lat: -5.44000, lng: 105.28000
    }
];

// Current User
const currentUser = {
    id: null,
    email: "",
    role: "buyer",
    name: "Pengunjung",
    avatar: "👤",
    online: true
};

let supabaseClient = null;
let authMode = "sign-in";
let activeMessageChannel = null;
let marketplaceChannel = null;
let marketplaceRefreshTimer = null;
let supabaseInitError = null;

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function inlineId(value) {
    return typeof value === "number" ? String(value) : `'${String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function getAuthRedirectUrl() {
    return new URL("./", window.location.href).href;
}

function supabaseConfigured() {
    const config = window.SUPABASE_CONFIG;
    const key = config?.publishableKey;
    return Boolean(
        window.supabase?.createClient &&
        config?.url?.startsWith("https://") &&
        (key?.startsWith("sb_publishable_") || key?.startsWith("eyJ"))
    );
}

async function initSupabase() {
    if (!supabaseConfigured()) {
        console.error("Supabase config or client library is missing.");
        return;
    }

    supabaseClient = window.supabase.createClient(
        window.SUPABASE_CONFIG.url,
        window.SUPABASE_CONFIG.publishableKey,
        { auth: { flowType: "implicit", detectSessionInUrl: true } }
    );

    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    await applyAuthSession(session);
    supabaseClient.auth.onAuthStateChange((_event, nextSession) => {
        window.setTimeout(() => {
            applyAuthSession(nextSession).catch(error => {
                console.error("Unable to apply Supabase auth state:", error);
            });
        }, 0);
    });

    await loadApprovedProducts();
    subscribeToMarketplace();
}

async function applyAuthSession(session) {
    currentUser.id = session?.user?.id || null;
    currentUser.email = session?.user?.email || "";
    currentUser.role = session?.user?.app_metadata?.role || session?.user?.user_metadata?.role || "buyer";

    if (session?.user) {
        const { data: profile, error } = await supabaseClient
            .from("profiles")
            .select("display_name,business_name,role")
            .eq("id", session.user.id)
            .maybeSingle();
        if (error) throw error;

        currentUser.role = profile?.role || currentUser.role;
        currentUser.name = profile?.display_name || session.user.email;
        state.userProfile.name = currentUser.name;
        state.userProfile.businessName = profile?.business_name || "";
        state.userProfile.email = session.user.email || "";
        if (state.activePage === "chat") {
            try {
                await loadSupabaseConversations();
            } catch (error) {
                state.chatLoadError = getSupabaseErrorMessage(error);
                renderChat();
                throw error;
            }
        }
    } else {
        currentUser.name = "Pengunjung";
        state.conversations = [];
        state.activeConversation = null;
        state.chatLoadError = "";
        if (activeMessageChannel) {
            await supabaseClient.removeChannel(activeMessageChannel);
            activeMessageChannel = null;
        }
    }

    updateAuthUI();
}

function updateAuthUI() {
    const button = document.getElementById("authButton");
    const avatar = document.querySelector(".topbar .avatar");
    if (button) {
        button.textContent = currentUser.id
            ? "Keluar"
            : "Masuk / Daftar";
        button.classList.toggle("is-signed-in", Boolean(currentUser.id));
        button.onclick = currentUser.id ? signOutUser : openAuthModal;
        button.setAttribute("aria-label", currentUser.id ? "Keluar dari akun" : "Masuk atau daftar");
    }
    if (avatar) {
        avatar.textContent = currentUser.id
            ? (currentUser.name || "U").trim().charAt(0).toUpperCase()
            : "V";
    }
}

async function loadApprovedProducts() {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient
        .from("products")
        .select("id,supplier_id,name,category,price,unit,minimum_order,shipping_cost,description,location,image_path,profiles!products_supplier_id_fkey(display_name,business_name,supplier_verified)")
        .eq("status", "approved")
        .order("created_at", { ascending: false });
    if (error) throw error;

    const liveSuppliers = await Promise.all((data || []).map(async product => {
        const { data: image, error: imageError } = await supabaseClient.storage
            .from("supplylink-product-images")
            .createSignedUrl(product.image_path, 3600);
        if (imageError) {
            console.error("Could not create product image URL:", imageError);
        }
        const profile = product.profiles || {};
        return {
            id: product.id,
            supplierId: product.supplier_id,
            isMarketplaceListing: true,
            name: profile.business_name || profile.display_name || "Supplier SupplyLink",
            type: "Supplier SupplyLink",
            rating: 0,
            reviews: 0,
            distance: 0,
            verified: Boolean(profile.supplier_verified),
            delivery: "Hubungi supplier",
            product: product.name,
            category: product.category,
            unit: product.unit,
            price: Number(product.price),
            moq: Number(product.minimum_order),
            shipping: Number(product.shipping_cost),
            image: "📦",
            imageUrl: image?.signedUrl || "",
            description: product.description,
            location: product.location
        };
    }));

    suppliers.splice(0, suppliers.length, ...liveSuppliers);
    if (state.activePage === "recommendations") renderSuppliers();
    if (state.activePage === "catalog") renderCatalog();
}

function subscribeToMarketplace() {
    if (!supabaseClient || marketplaceChannel) return;
    marketplaceChannel = supabaseClient
        .channel("supplylink-marketplace")
        .on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "products"
        }, () => {
            window.clearTimeout(marketplaceRefreshTimer);
            marketplaceRefreshTimer = window.setTimeout(() => {
                loadApprovedProducts().catch(error => {
                    console.error("Could not refresh approved products:", error);
                    showToast("Katalog gagal diperbarui. Muat ulang halaman untuk mencoba lagi.", "error");
                });
            }, 250);
        })
        .subscribe();
}

function openAuthModal(mode = "sign-in") {
    if (currentUser.id) {
        signOutUser();
        return;
    }
    authMode = mode;
    const modal = document.getElementById("authModal");
    const isSignUp = authMode === "sign-up";
    setAuthStatus("");
    document.getElementById("authResend").hidden = true;
    document.getElementById("authTitle").textContent = isSignUp ? "Buat akun SupplyLink" : "Masuk ke SupplyLink";
    document.getElementById("authDescription").textContent = isSignUp
        ? "Daftar sebagai pembeli atau supplier untuk mulai menggunakan SupplyLink."
        : "Gunakan akun Anda untuk menghubungi supplier dan mengelola produk.";
    document.getElementById("authSubmit").textContent = isSignUp ? "Daftar" : "Masuk";
    document.getElementById("authSwitch").textContent = isSignUp
        ? "Sudah punya akun? Masuk"
        : "Belum punya akun? Daftar";
    document.getElementById("authNameGroup").hidden = !isSignUp;
    document.getElementById("authBusinessGroup").hidden = !isSignUp;
    document.getElementById("authRoleGroup").hidden = !isSignUp;
    document.getElementById("authPassword").autocomplete = isSignUp ? "new-password" : "current-password";
    modal.style.display = "grid";
    if (!supabaseConfigured()) {
        setAuthStatus("Layanan autentikasi gagal dimuat. Periksa koneksi internet dan muat ulang halaman.", "error");
    } else if (supabaseInitError) {
        setAuthStatus(getSupabaseErrorMessage(supabaseInitError), "error");
    }
    document.getElementById("authEmail").focus();
}

function getSupabaseErrorMessage(error) {
    const message = error?.message || "";
    if (/otp_expired|email link is invalid or has expired|token has expired/i.test(message)) {
        return "Tautan verifikasi sudah kedaluwarsa atau sudah dipakai. Minta email verifikasi baru lalu buka tautan terbaru.";
    }
    if (/redirect.*(not allowed|allowlist)|invalid redirect url/i.test(message)) {
        return "Alamat tujuan verifikasi belum diizinkan. Tambahkan URL SupplyLink di Supabase Authentication → URL Configuration.";
    }
    if (/fetch|network|failed to fetch/i.test(message)) {
        return "Tidak dapat menghubungi Supabase. Periksa koneksi internet dan Project URL.";
    }
    if (/relation .* does not exist|schema cache/i.test(message)) {
        return "Tabel SupplyLink belum tersedia. Jalankan schema.sql di Supabase SQL Editor.";
    }
    if (/permission denied|row-level security|violates row-level/i.test(message)) {
        return "Supabase menolak akses. Periksa kebijakan Row Level Security pada schema.sql.";
    }
    return message || "Supabase belum siap. Periksa konfigurasi proyek dan schema.sql.";
}

function setAuthStatus(message, type = "info") {
    const status = document.getElementById("authStatus");
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle("is-error", type === "error");
    status.classList.toggle("is-success", type === "success");
}

function closeAuthModal() {
    document.getElementById("authModal").style.display = "none";
}

function toggleAuthMode() {
    openAuthModal(authMode === "sign-in" ? "sign-up" : "sign-in");
}

async function submitAuthForm(event) {
    event.preventDefault();
    if (!supabaseClient) {
        setAuthStatus(getSupabaseErrorMessage(supabaseInitError));
        return;
    }

    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    const submitButton = document.getElementById("authSubmit");
    submitButton.disabled = true;
    try {
        if (authMode === "sign-up") {
            const displayName = document.getElementById("authName").value.trim();
            const businessName = document.getElementById("authBusiness").value.trim();
            const role = document.getElementById("authRole").value;
            if (!displayName || !businessName) {
                setAuthStatus("Isi nama dan nama usaha sebelum membuat akun.", "error");
                return;
            }
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: getAuthRedirectUrl(),
                    data: { display_name: displayName, business_name: businessName, role }
                }
            });
            if (error) throw error;
            if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
                setAuthStatus("Email ini sudah terdaftar. Ganti ke mode Masuk untuk melanjutkan.", "error");
                return;
            }
            if (!data.session) {
                document.getElementById("authForm").reset();
                document.getElementById("authEmail").value = email;
                setAuthStatus("Akun sudah dibuat. Buka tautan verifikasi yang dikirim ke email Anda, lalu masuk dengan kata sandi yang sama.", "success");
                document.getElementById("authResend").hidden = false;
            } else {
                showToast("Akun berhasil dibuat.", "success");
                closeAuthModal();
                document.getElementById("authForm").reset();
            }
        } else {
            const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) throw error;
            showToast("Berhasil masuk.", "success");
            closeAuthModal();
            document.getElementById("authForm").reset();
        }
    } catch (error) {
        console.error("Supabase authentication failed:", error);
        const message = error.message || "";
        let explanation = getSupabaseErrorMessage(error);
        if (/email not confirmed/i.test(message)) {
            explanation = "Email belum diverifikasi. Buka tautan verifikasi yang dikirim Supabase, lalu coba masuk lagi.";
        } else if (/invalid login credentials/i.test(message)) {
            explanation = "Email atau kata sandi salah. Jika baru mendaftar, verifikasi email terlebih dahulu.";
        } else if (/already registered|already been registered/i.test(message)) {
            explanation = "Email ini sudah terdaftar. Ganti ke mode Masuk atau gunakan fitur lupa kata sandi di Supabase.";
        } else if (/database error saving new user|error creating new user/i.test(message)) {
            explanation = "Supabase menolak pendaftaran akun. Pastikan schema.sql sudah berhasil dijalankan di SQL Editor.";
        }
        setAuthStatus(explanation, "error");
    } finally {
        submitButton.disabled = false;
    }
}

async function resendSignupVerification() {
    const email = document.getElementById("authEmail").value.trim();
    if (!email || !supabaseClient) {
        setAuthStatus("Masukkan email akun Anda terlebih dahulu.", "error");
        return;
    }
    const button = document.getElementById("authResend");
    button.disabled = true;
    try {
        const { error } = await supabaseClient.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: getAuthRedirectUrl() }
        });
        if (error) throw error;
        setAuthStatus("Email verifikasi baru sudah diminta. Periksa juga folder spam.", "success");
    } catch (error) {
        console.error("Could not resend signup verification:", error);
        setAuthStatus(getSupabaseErrorMessage(error), "error");
    } finally {
        button.disabled = false;
    }
}

async function signOutUser() {
    if (!supabaseClient) return;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
        console.error("Supabase sign out failed:", error);
        showToast(error.message || "Gagal keluar dari akun.", "error");
        return;
    }
    showToast("Anda sudah keluar.", "success");
}

// State
let state = {
    activePage: "home",
    location: "Bandar Lampung",
    search: "",
    category: "Semua",
    quantity: 100,
    selectedSupplier: null,
    mobileMenu: false,
    conversations: [],
    activeConversation: null,
    chatLoadError: "",
    chatSearchQuery: "",
    notifications: [],
    showChatList: true,
    favorites: [],
    filters: {
        minPrice: 0,
        maxPrice: Infinity,
        minRating: 0,
        maxDistance: Infinity,
        verifiedOnly: false
    },
    sortBy: "recommendation",
    currentPage: 1,
    itemsPerPage: 5,
    darkMode: false,
    loading: false,
    // New features
    userProfile: {
        name: "Viola",
        businessName: "UMKM Viola",
        email: "viola@example.com",
        phone: "08123456789",
        address: "Bandar Lampung",
        businessType: "Kuliner",
        avatar: "👤",
        bio: "Pemilik usaha kuliner di Bandar Lampung"
    },
    reviews: [],
    compareSuppliers: [],
    orders: [],
    settings: {
        notifications: true,
        emailNotifications: true,
        language: "id",
        currency: "IDR",
        theme: "light"
    },
    showProfileModal: false,
    showReviewModal: false,
    showCompareModal: false,
    selectedReviewSupplier: null
};

// Initialize conversations
function initConversations() {
    state.conversations = [];
}

// Initialize notifications
function initNotifications() {
    state.notifications = [
        {
            id: "notif-2",
            type: "system",
            title: "Selamat datang di SupplyLink!",
            message: "Jelajahi supplier dan temukan kebutuhan bahan baku Anda.",
            timestamp: new Date(Date.now() - 86400000),
            read: true,
            action: () => {}
        }
    ];
}

// Utility functions
function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(value);
}

function getRecommendationScore(item, maxTotal, maxDistance) {
    const costScore = maxTotal ? item.total / maxTotal : 0;
    const distanceScore = maxDistance ? item.distance / maxDistance : 0;
    return (costScore * 0.7) + (distanceScore * 0.3);
}

function showToast(message, type = "info") {
    try {
        const toast = document.getElementById("toast");
        if (!toast) {
            console.warn("Toast element not found");
            return;
        }
        
        toast.textContent = message;
        toast.style.display = "block";
        toast.style.background = type === "error" ? "#e34c4c" : type === "success" ? "#087a45" : "#142b49";
        
        setTimeout(() => {
            if (toast) {
                toast.style.display = "none";
            }
        }, 2800);
    } catch (error) {
        console.error("Error showing toast:", error);
    }
}

// Loading state
function showLoading() {
    state.loading = true;
    const supplierList = document.getElementById("supplierList");
    if (supplierList) {
        supplierList.innerHTML = `
            <div class="loading-skeleton">
                ${Array(3).fill(0).map(() => `
                    <div class="skeleton-card">
                        <div class="skeleton-line skeleton-title"></div>
                        <div class="skeleton-line skeleton-text"></div>
                        <div class="skeleton-line skeleton-text short"></div>
                        <div class="skeleton-line skeleton-button"></div>
                    </div>
                `).join("")}
            </div>
        `;
    }
}

function hideLoading() {
    state.loading = false;
}

// Favorites functions
function toggleFavorite(supplierId) {
    const index = state.favorites.indexOf(supplierId);
    if (index > -1) {
        state.favorites.splice(index, 1);
        showToast("Supplier dihapus dari favorit", "info");
    } else {
        state.favorites.push(supplierId);
        showToast("Supplier ditambahkan ke favorit", "success");
    }
    
    // Save to localStorage
    localStorage.setItem("favorites", JSON.stringify(state.favorites));
    
    renderSuppliers();
}

function isFavorite(supplierId) {
    return state.favorites.includes(supplierId);
}

// Filter functions
function applyFilters(suppliers) {
    return suppliers.filter(s => {
        const price = s.price;
        const rating = s.rating;
        const distance = s.distance;
        
        if (price < state.filters.minPrice || price > state.filters.maxPrice) return false;
        if (rating < state.filters.minRating) return false;
        if (distance > state.filters.maxDistance) return false;
        if (state.filters.verifiedOnly && !s.verified) return false;
        
        return true;
    });
}

// Sort functions
function sortSuppliers(suppliers) {
    const sorted = [...suppliers];
    
    switch (state.sortBy) {
        case "price-asc":
            return sorted.sort((a, b) => a.price - b.price);
        case "price-desc":
            return sorted.sort((a, b) => b.price - a.price);
        case "rating":
            return sorted.sort((a, b) => b.rating - a.rating);
        case "distance":
            return sorted.sort((a, b) => a.distance - b.distance);
        case "total":
            return sorted.sort((a, b) => a.total - b.total);
        default:
            return sorted.sort((a, b) => a.score - b.score);
    }
}

// Pagination functions
function getPaginatedItems(items, page, itemsPerPage) {
    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return items.slice(startIndex, endIndex);
}

function renderPagination(totalItems, currentPage, itemsPerPage) {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (totalPages <= 1) return "";
    
    let pagination = '<div class="pagination">';
    
    // Previous button
    pagination += `<button class="pagination-btn" onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? "disabled" : ""}>←</button>`;
    
    // Page numbers
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
            pagination += `<button class="pagination-btn ${i === currentPage ? "active" : ""}" onclick="changePage(${i})">${i}</button>`;
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            pagination += '<span class="pagination-ellipsis">...</span>';
        }
    }
    
    // Next button
    pagination += `<button class="pagination-btn" onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? "disabled" : ""}>→</button>`;
    pagination += '</div>';
    
    return pagination;
}

function changePage(page) {
    try {
        // Get current filtered suppliers count
        const search = validateSearch(document.getElementById("globalSearch")?.value || "");
        const category = document.getElementById("categorySelect")?.value || "Semua";
        const quantity = validateQuantity(document.getElementById("quantityInput")?.value || 100);
        
        let filtered = suppliers.filter(s => {
            const matchesSearch = `${s.name} ${s.product} ${s.type}`.toLowerCase().includes(search);
            const matchesCategory = category === "Semua" || s.category === category;
            const meetsMoq = quantity >= s.moq;
            return matchesSearch && matchesCategory && meetsMoq;
        });
        
        filtered = applyFilters(filtered);
        const totalPages = Math.ceil(filtered.length / state.itemsPerPage);
        
        if (page >= 1 && page <= totalPages) {
            state.currentPage = page;
            renderSuppliers();
            // Scroll to top of supplier list
            const supplierList = document.getElementById("supplierList");
            if (supplierList) {
                supplierList.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        }
    } catch (error) {
        console.error("Error changing page:", error);
    }
}

// Dark mode functions
function toggleDarkMode() {
    state.darkMode = !state.darkMode;
    document.body.classList.toggle("dark-mode", state.darkMode);
    localStorage.setItem("darkMode", state.darkMode);
    showToast(state.darkMode ? "Mode gelap diaktifkan" : "Mode terang diaktifkan", "info");
}

function initDarkMode() {
    const saved = localStorage.getItem("darkMode");
    if (saved === "true") {
        state.darkMode = true;
        document.body.classList.add("dark-mode");
    }
}

// Export functions
function exportToCSV() {
    try {
        const globalSearch = document.getElementById("globalSearch");
        const categorySelect = document.getElementById("categorySelect");
        const quantityInput = document.getElementById("quantityInput");
        
        const search = (globalSearch?.value || "").toLowerCase();
        const category = categorySelect?.value || "Semua";
        const quantity = parseInt(quantityInput?.value) || 100;
        
        let filtered = suppliers.filter(s => {
            const matchesSearch = `${s.name} ${s.product} ${s.type}`.toLowerCase().includes(search);
            const matchesCategory = category === "Semua" || s.category === category;
            const meetsMoq = quantity >= s.moq;
            return matchesSearch && matchesCategory && meetsMoq;
        });
    
        filtered = filtered.map(s => ({
            ...s,
            subtotal: s.price * quantity,
            total: (s.price * quantity) + s.shipping
        }));
        
        const headers = ["Nama Supplier", "Tipe", "Produk", "Kategori", "Harga", "MOQ", "Ongkir", "Total", "Rating", "Jarak", "Terverifikasi"];
        const rows = filtered.map(s => [
            s.name,
            s.type,
            s.product,
            s.category,
            s.price,
            s.moq,
            s.shipping,
            s.total,
            s.rating,
            s.distance,
            s.verified ? "Ya" : "Tidak"
        ]);
        
        let csv = headers.join(",") + "\n";
        rows.forEach(row => {
            csv += row.map(cell => `"${cell}"`).join(",") + "\n";
        });
        
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `supplylink_suppliers_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        
        showToast("Data berhasil diekspor ke CSV", "success");
        
    } catch (error) {
        console.error("Error exporting to CSV:", error);
        showToast("Gagal mengekspor data", "error");
    }
}

// Error handling
function handleError(error, context = "") {
    console.error(`Error in ${context}:`, error);
    showToast(`Terjadi kesalahan: ${error.message}`, "error");
}

// Validation functions
function validateQuantity(value) {
    const num = parseInt(value);
    return !isNaN(num) && num > 0 ? num : 100;
}

function validateSearch(search) {
    return search.trim().toLowerCase();
}

// Utility functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Profile functions
function openProfileModal() {
    state.showProfileModal = true;
    renderProfileModal();
}

function closeProfileModal() {
    state.showProfileModal = false;
    const modal = document.getElementById("profileModal");
    if (modal) {
        modal.style.display = "none";
        modal.innerHTML = "";
    }
}

function renderProfileModal() {
    const modal = document.getElementById("profileModal");
    if (!modal) {
        console.error("Profile modal not found");
        return;
    }
    
    modal.style.display = "grid";
    modal.innerHTML = `
        <div class="modal-backdrop" onclick="closeProfileModal()">
            <div class="profile-modal" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2>Edit Profil</h2>
                    <button class="modal-close" onclick="closeProfileModal()">✕</button>
                </div>
                <div class="profile-form">
                    <div class="form-group">
                        <label>Nama Lengkap</label>
                        <input type="text" id="profileName" value="${state.userProfile.name}" placeholder="Masukkan nama lengkap">
                    </div>
                    <div class="form-group">
                        <label>Nama Usaha</label>
                        <input type="text" id="profileBusinessName" value="${state.userProfile.businessName}" placeholder="Masukkan nama usaha">
                    </div>
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" id="profileEmail" value="${state.userProfile.email}" placeholder="Masukkan email">
                    </div>
                    <div class="form-group">
                        <label>Nomor Telepon</label>
                        <input type="tel" id="profilePhone" value="${state.userProfile.phone}" placeholder="Masukkan nomor telepon">
                    </div>
                    <div class="form-group">
                        <label>Alamat</label>
                        <input type="text" id="profileAddress" value="${state.userProfile.address}" placeholder="Masukkan alamat">
                    </div>
                    <div class="form-group">
                        <label>Tipe Usaha</label>
                        <select id="profileBusinessType">
                            <option value="Kuliner" ${state.userProfile.businessType === "Kuliner" ? "selected" : ""}>Kuliner</option>
                            <option value="Retail" ${state.userProfile.businessType === "Retail" ? "selected" : ""}>Retail</option>
                            <option value="Manufaktur" ${state.userProfile.businessType === "Manufaktur" ? "selected" : ""}>Manufaktur</option>
                            <option value="Jasa" ${state.userProfile.businessType === "Jasa" ? "selected" : ""}>Jasa</option>
                            <option value="Lainnya" ${state.userProfile.businessType === "Lainnya" ? "selected" : ""}>Lainnya</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Bio</label>
                        <textarea id="profileBio" rows="3" placeholder="Ceritakan tentang usaha Anda">${state.userProfile.bio}</textarea>
                    </div>
                    <div class="form-group">
                        <label>Foto Profil</label>
                        <div class="avatar-upload">
                            <div class="avatar-preview" id="avatarPreview">
                                ${state.userProfile.avatar && state.userProfile.avatar.startsWith('data:image') 
                                    ? `<img src="${state.userProfile.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`
                                    : state.userProfile.avatar}
                            </div>
                            <input type="file" id="profileAvatar" accept="image/*" style="display:none">
                            <button type="button" class="outline-button" onclick="document.getElementById('profileAvatar').click()">Pilih Foto</button>
                        </div>
                    </div>
                    <div class="form-actions">
                        <button class="outline-button" onclick="closeProfileModal()">Batal</button>
                        <button class="primary-button" onclick="saveProfile()">Simpan Perubahan</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add event listener for avatar upload
    const avatarInput = document.getElementById("profileAvatar");
    if (avatarInput) {
        avatarInput.addEventListener("change", handleAvatarUpload);
    }
}

function handleAvatarUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            state.userProfile.avatar = e.target.result;
            const avatarPreview = document.getElementById("avatarPreview");
            if (avatarPreview) {
                avatarPreview.innerHTML = `<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
            }
        };
        reader.readAsDataURL(file);
    }
}

function saveProfile() {
    try {
        const name = document.getElementById("profileName").value.trim();
        const businessName = document.getElementById("profileBusinessName").value.trim();
        const email = document.getElementById("profileEmail").value.trim();
        const phone = document.getElementById("profilePhone").value.trim();
        const address = document.getElementById("profileAddress").value.trim();
        const businessType = document.getElementById("profileBusinessType").value;
        const bio = document.getElementById("profileBio").value.trim();
        
        if (!name || !email) {
            showToast("Nama dan email wajib diisi", "error");
            return;
        }
        
        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            showToast("Format email tidak valid", "error");
            return;
        }
        
        state.userProfile = {
            ...state.userProfile,
            name,
            businessName,
            email,
            phone,
            address,
            businessType,
            bio
        };
        
        // Update current user name
        currentUser.name = `${name} / ${businessName}`;
        
        // Save to localStorage
        localStorage.setItem("userProfile", JSON.stringify(state.userProfile));
        
        closeProfileModal();
        showToast("Profil berhasil diperbarui", "success");
        
        // Re-render profile page if it's active
        if (state.activePage === "profile") {
            renderProfile();
        }
        
        // Update sidebar user info if exists
        const userNameElement = document.querySelector(".user-info h3");
        if (userNameElement) {
            userNameElement.textContent = state.userProfile.name;
        }
        
    } catch (error) {
        console.error("Error saving profile:", error);
        showToast("Gagal menyimpan profil", "error");
    }
}

function renderProfile() {
    const profilePage = document.getElementById("page-profile");
    if (!profilePage) return;
    
    // Handle avatar - if it's a base64 image, display as img, otherwise as emoji/text
    const avatarDisplay = state.userProfile.avatar && state.userProfile.avatar.startsWith('data:image') 
        ? `<img src="${state.userProfile.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`
        : state.userProfile.avatar;
    
    profilePage.innerHTML = `
        <section class="simple-panel profile-panel">
            <div class="profile-header">
                <div class="profile-avatar-large">${avatarDisplay}</div>
                <div class="profile-info">
                    <h2>${state.userProfile.name}</h2>
                    <p>${state.userProfile.businessName}</p>
                    <span class="profile-badge">${state.userProfile.businessType}</span>
                </div>
                <button class="primary-button" onclick="openProfileModal()">Edit Profil</button>
            </div>
            
            <div class="profile-details">
                <div class="detail-item">
                    <span class="detail-icon">📧</span>
                    <div>
                        <small>Email</small>
                        <p>${state.userProfile.email}</p>
                    </div>
                </div>
                <div class="detail-item">
                    <span class="detail-icon">📱</span>
                    <div>
                        <small>Telepon</small>
                        <p>${state.userProfile.phone || "Belum diisi"}</p>
                    </div>
                </div>
                <div class="detail-item">
                    <span class="detail-icon">📍</span>
                    <div>
                        <small>Alamat</small>
                        <p>${state.userProfile.address}</p>
                    </div>
                </div>
                <div class="detail-item">
                    <span class="detail-icon">💼</span>
                    <div>
                        <small>Tipe Usaha</small>
                        <p>${state.userProfile.businessType}</p>
                    </div>
                </div>
            </div>
            
            ${state.userProfile.bio ? `
                <div class="profile-bio">
                    <h3>Tentang Saya</h3>
                    <p>${state.userProfile.bio}</p>
                </div>
            ` : ''}
            
            <div class="profile-stats">
                <div class="stat-item">
                    <span class="stat-number">${state.favorites.length}</span>
                    <span class="stat-label">Favorit</span>
                </div>
                <div class="stat-item">
                    <span class="stat-number">${state.reviews.length}</span>
                    <span class="stat-label">Review</span>
                </div>
                <div class="stat-item">
                    <span class="stat-number">${state.orders.length}</span>
                    <span class="stat-label">Pesanan</span>
                </div>
            </div>
            
            <div class="profile-actions">
                <button class="outline-button" onclick="openSettingsModal()">⚙️ Pengaturan</button>
                <button class="outline-button" onclick="showToast('Fitur logout akan dikembangkan')">🚪 Logout</button>
            </div>
        </section>
    `;
}

// Review functions
function openReviewModal(supplierId) {
    state.selectedReviewSupplier = supplierId;
    state.showReviewModal = true;
    renderReviewModal();
}

function closeReviewModal() {
    state.showReviewModal = false;
    state.selectedReviewSupplier = null;
    const modal = document.getElementById("reviewModal");
    if (modal) modal.style.display = "none";
}

function renderReviewModal() {
    const supplier = suppliers.find(s => s.id === state.selectedReviewSupplier);
    if (!supplier) return;
    
    const modal = document.getElementById("reviewModal");
    if (!modal) return;
    
    modal.style.display = "grid";
    modal.innerHTML = `
        <div class="modal-backdrop" onclick="closeReviewModal()">
            <div class="review-modal" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2>Tulis Review</h2>
                    <button class="modal-close" onclick="closeReviewModal()">✕</button>
                </div>
                <div class="review-form">
                    <div class="supplier-info-mini">
                        <span>${supplier.image}</span>
                        <div>
                            <h3>${supplier.name}</h3>
                            <p>${supplier.product}</p>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label>Rating</label>
                        <div class="rating-input">
                            ${[1, 2, 3, 4, 5].map(i => `
                                <button type="button" class="rating-star" data-rating="${i}" onclick="setRating(${i})">⭐</button>
                            `).join("")}
                        </div>
                        <input type="hidden" id="reviewRating" value="5">
                    </div>
                    
                    <div class="form-group">
                        <label>Judul Review</label>
                        <input type="text" id="reviewTitle" placeholder="Ringkasan pengalaman Anda" maxlength="100">
                    </div>
                    
                    <div class="form-group">
                        <label>Review</label>
                        <textarea id="reviewContent" rows="4" placeholder="Ceritakan pengalaman Anda dengan supplier ini..." maxlength="500"></textarea>
                        <small class="char-count"><span id="reviewCharCount">0</span>/500</small>
                    </div>
                    
                    <div class="form-group">
                        <label class="checkbox-label">
                            <input type="checkbox" id="reviewVerified">
                            Saya telah bertransaksi dengan supplier ini
                        </label>
                    </div>
                    
                    <div class="form-actions">
                        <button class="outline-button" onclick="closeReviewModal()">Batal</button>
                        <button class="primary-button" onclick="submitReview()">Kirim Review</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Add character counter
    const textarea = document.getElementById("reviewContent");
    const charCount = document.getElementById("reviewCharCount");
    textarea.addEventListener("input", () => {
        charCount.textContent = textarea.value.length;
    });
}

function setRating(rating) {
    document.getElementById("reviewRating").value = rating;
    document.querySelectorAll(".rating-star").forEach((star, index) => {
        star.classList.toggle("active", index < rating);
    });
}

function submitReview() {
    try {
        const rating = parseInt(document.getElementById("reviewRating").value);
        const title = document.getElementById("reviewTitle").value.trim();
        const content = document.getElementById("reviewContent").value.trim();
        const verified = document.getElementById("reviewVerified").checked;
        
        if (!title || !content) {
            showToast("Judul dan review wajib diisi", "error");
            return;
        }
        
        const review = {
            id: `review-${Date.now()}`,
            supplierId: state.selectedReviewSupplier,
            userId: currentUser.id,
            userName: state.userProfile.name,
            rating,
            title,
            content,
            verified,
            timestamp: new Date().toISOString(),
            helpful: 0
        };
        
        state.reviews.push(review);
        
        // Save to localStorage
        localStorage.setItem("reviews", JSON.stringify(state.reviews));
        
        // Update supplier rating
        const supplier = suppliers.find(s => s.id === state.selectedReviewSupplier);
        if (supplier) {
            const supplierReviews = state.reviews.filter(r => r.supplierId === supplier.id);
            const avgRating = supplierReviews.reduce((sum, r) => sum + r.rating, 0) / supplierReviews.length;
            supplier.rating = Math.round(avgRating * 10) / 10;
            supplier.reviews = supplierReviews.length;
        }
        
        closeReviewModal();
        showToast("Review berhasil dikirim", "success");
        renderSuppliers();
        
    } catch (error) {
        console.error("Error submitting review:", error);
        showToast("Gagal mengirim review", "error");
    }
}

function renderReviews(supplierId) {
    const supplierReviews = state.reviews.filter(r => r.supplierId === supplierId);
    
    if (supplierReviews.length === 0) {
        return '<div class="no-reviews"><p>Belum ada review untuk supplier ini</p></div>';
    }
    
    return supplierReviews.map(review => `
        <div class="review-item">
            <div class="review-header">
                <div class="review-user">
                    <span class="review-avatar">👤</span>
                    <div>
                        <h4>${review.userName}</h4>
                        <span class="review-date">${new Date(review.timestamp).toLocaleDateString("id-ID")}</span>
                    </div>
                </div>
                <div class="review-rating">
                    ${"⭐".repeat(review.rating)}${"☆".repeat(5 - review.rating)}
                </div>
            </div>
            <h5>${review.title}</h5>
            <p>${review.content}</p>
            ${review.verified ? '<span class="verified-badge">✓ Transaksi terverifikasi</span>' : ''}
            <div class="review-actions">
                <button class="helpful-btn" onclick="markHelpful('${review.id}')">
                    👍 Berguna (${review.helpful})
                </button>
            </div>
        </div>
    `).join("");
}

function markHelpful(reviewId) {
    try {
        const review = state.reviews.find(r => r.id === reviewId);
        if (review) {
            review.helpful++;
            
            // Save to localStorage
            localStorage.setItem("reviews", JSON.stringify(state.reviews));
            
            showToast("Terima kasih atas feedback Anda", "success");
            
            // Re-render reviews if modal is open
            if (state.showReviewModal) {
                renderReviewModal();
            }
        }
    } catch (error) {
        console.error("Error marking helpful:", error);
        showToast("Gagal memperbarui review", "error");
    }
}

// Compare functions
function toggleCompare(supplierId) {
    try {
        // Ensure compareSuppliers is initialized
        if (!state.compareSuppliers) {
            state.compareSuppliers = [];
        }
        
        const index = state.compareSuppliers.indexOf(supplierId);
        if (index > -1) {
            state.compareSuppliers.splice(index, 1);
            showToast("Supplier dihapus dari perbandingan", "info");
        } else {
            if (state.compareSuppliers.length >= 3) {
                showToast("Maksimal 3 supplier untuk dibandingkan", "error");
                return;
            }
            state.compareSuppliers.push(supplierId);
            showToast("Supplier ditambahkan ke perbandingan", "success");
        }
        
        // Save to localStorage
        localStorage.setItem("compareSuppliers", JSON.stringify(state.compareSuppliers));
        
        renderSuppliers();
        updateCompareButton();
        
    } catch (error) {
        console.error("Error toggling compare:", error);
        showToast("Gagal memperbarui perbandingan", "error");
    }
}

function isInCompare(supplierId) {
    try {
        if (!state.compareSuppliers) {
            state.compareSuppliers = [];
        }
        return state.compareSuppliers.includes(supplierId);
    } catch (error) {
        console.error("Error checking compare status:", error);
        return false;
    }
}

function updateCompareButton() {
    try {
        const compareBtn = document.getElementById("compareToggleBtn");
        const compareCount = document.getElementById("compareCount");
        
        if (compareBtn && compareCount) {
            const count = state.compareSuppliers ? state.compareSuppliers.length : 0;
            compareCount.textContent = count;
            compareBtn.style.display = count > 0 ? "inline-flex" : "none";
        }
    } catch (error) {
        console.error("Error updating compare button:", error);
    }
}

function openCompareModal() {
    try {
        // Ensure compareSuppliers is initialized
        if (!state.compareSuppliers) {
            state.compareSuppliers = [];
        }
        
        if (state.compareSuppliers.length < 2) {
            showToast("Pilih minimal 2 supplier untuk dibandingkan", "error");
            return;
        }
        
        state.showCompareModal = true;
        renderCompareModal();
    } catch (error) {
        console.error("Error opening compare modal:", error);
        showToast("Gagal membuka perbandingan", "error");
    }
}

function closeCompareModal() {
    try {
        state.showCompareModal = false;
        const modal = document.getElementById("compareModal");
        if (modal) {
            modal.style.display = "none";
            modal.innerHTML = "";
        }
    } catch (error) {
        console.error("Error closing compare modal:", error);
    }
}

function renderCompareModal() {
    try {
        // Ensure compareSuppliers is initialized
        if (!state.compareSuppliers) {
            state.compareSuppliers = [];
        }
        
        const compareSuppliers = state.compareSuppliers.map(id => suppliers.find(s => s.id === id)).filter(Boolean);
        
        if (compareSuppliers.length < 2) {
            showToast("Pilih minimal 2 supplier untuk dibandingkan", "error");
            return;
        }
        
        const modal = document.getElementById("compareModal");
        if (!modal) {
            console.error("Compare modal element not found");
            return;
        }
        
        modal.style.display = "grid";
        modal.innerHTML = `
            <div class="modal-backdrop" onclick="closeCompareModal()">
                <div class="compare-modal" onclick="event.stopPropagation()">
                    <div class="modal-header">
                        <h2>Bandingkan Supplier</h2>
                        <button class="modal-close" onclick="closeCompareModal()">✕</button>
                    </div>
                    <div class="compare-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>Fitur</th>
                                    ${compareSuppliers.map(s => `<th>${s.name}</th>`).join("")}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>Produk</td>
                                    ${compareSuppliers.map(s => `<td>${s.product}</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Harga</td>
                                    ${compareSuppliers.map(s => `<td>${rupiah(s.price)}/${s.unit}</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>MOQ</td>
                                    ${compareSuppliers.map(s => `<td>${s.moq} ${s.unit}</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Ongkir</td>
                                    ${compareSuppliers.map(s => `<td>${rupiah(s.shipping)}</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Rating</td>
                                    ${compareSuppliers.map(s => `<td>⭐ ${s.rating} (${s.reviews})</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Jarak</td>
                                    ${compareSuppliers.map(s => `<td>📍 ${s.distance} km</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Pengiriman</td>
                                    ${compareSuppliers.map(s => `<td>🚚 ${s.delivery}</td>`).join("")}
                                </tr>
                                <tr>
                                    <td>Terverifikasi</td>
                                    ${compareSuppliers.map(s => `<td>${s.verified ? "✓ Ya" : "✗ Tidak"}</td>`).join("")}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="form-actions">
                        <button class="outline-button" onclick="closeCompareModal()">Tutup</button>
                        <button class="primary-button" onclick="selectBestSupplier()">Pilih Terbaik</button>
                    </div>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error("Error rendering compare modal:", error);
        showToast("Gagal menampilkan perbandingan", "error");
    }
}

function selectBestSupplier() {
    try {
        // Ensure compareSuppliers is initialized
        if (!state.compareSuppliers) {
            state.compareSuppliers = [];
        }
        
        // Simple logic: select supplier with lowest total cost
        const quantity = state.quantity;
        const compareSuppliers = state.compareSuppliers.map(id => suppliers.find(s => s.id === id)).filter(Boolean);
        
        if (compareSuppliers.length === 0) {
            showToast("Tidak ada supplier untuk dibandingkan", "error");
            return;
        }
        
        const bestSupplier = compareSuppliers.reduce((best, current) => {
            const bestTotal = (best.price * quantity) + best.shipping;
            const currentTotal = (current.price * quantity) + current.shipping;
            return currentTotal < bestTotal ? current : best;
        });
        
        closeCompareModal();
        showSupplierDetail(bestSupplier.id);
        showToast(`${bestSupplier.name} dipilih sebagai supplier terbaik berdasarkan total biaya`, "success");
        
    } catch (error) {
        console.error("Error selecting best supplier:", error);
        showToast("Gagal memilih supplier terbaik", "error");
    }
}

// Share functions
function shareSupplier(supplierId) {
    const supplier = suppliers.find(s => s.id === supplierId);
    if (!supplier) return;
    
    const shareText = `Lihat supplier ${supplier.name} di SupplyLink! Produk: ${supplier.product}, Harga: ${rupiah(supplier.price)}/${supplier.unit}`;
    const shareUrl = window.location.href;
    
    if (navigator.share) {
        navigator.share({
            title: `Supplier ${supplier.name}`,
            text: shareText,
            url: shareUrl
        }).then(() => {
            showToast("Berhasil dibagikan", "success");
        }).catch(() => {
            // Fallback
            copyToClipboard(shareText);
        });
    } else {
        copyToClipboard(shareText);
    }
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast("Teks disalin ke clipboard", "success");
    }).catch(() => {
        showToast("Gagal menyalin teks", "error");
    });
}

// Settings functions
function openSettingsModal() {
    renderSettingsModal();
}

function closeSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (modal) modal.style.display = "none";
}

function renderSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (!modal) return;
    
    modal.style.display = "grid";
    modal.innerHTML = `
        <div class="modal-backdrop" onclick="closeSettingsModal()">
            <div class="settings-modal" onclick="event.stopPropagation()">
                <div class="modal-header">
                    <h2>Pengaturan</h2>
                    <button class="modal-close" onclick="closeSettingsModal()">✕</button>
                </div>
                <div class="settings-content">
                    <div class="settings-section">
                        <h3>Notifikasi</h3>
                        <div class="setting-item">
                            <label class="checkbox-label">
                                <input type="checkbox" id="settingNotifications" ${state.settings.notifications ? "checked" : ""} onchange="updateSetting('notifications', this.checked)">
                                Notifikasi dalam aplikasi
                            </label>
                        </div>
                        <div class="setting-item">
                            <label class="checkbox-label">
                                <input type="checkbox" id="settingEmailNotifications" ${state.settings.emailNotifications ? "checked" : ""} onchange="updateSetting('emailNotifications', this.checked)">
                                Notifikasi email
                            </label>
                        </div>
                    </div>
                    
                    <div class="settings-section">
                        <h3>Preferensi</h3>
                        <div class="setting-item">
                            <label>Bahasa</label>
                            <select id="settingLanguage" onchange="updateSetting('language', this.value)">
                                <option value="id" ${state.settings.language === "id" ? "selected" : ""}>Indonesia</option>
                                <option value="en" ${state.settings.language === "en" ? "selected" : ""}>English</option>
                            </select>
                        </div>
                        <div class="setting-item">
                            <label>Mata Uang</label>
                            <select id="settingCurrency" onchange="updateSetting('currency', this.value)">
                                <option value="IDR" ${state.settings.currency === "IDR" ? "selected" : ""}>IDR (Rp)</option>
                                <option value="USD" ${state.settings.currency === "USD" ? "selected" : ""}>USD ($)</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="settings-section">
                        <h3>Tampilan</h3>
                        <div class="setting-item">
                            <label class="checkbox-label">
                                <input type="checkbox" id="settingDarkMode" ${state.darkMode ? "checked" : ""} onchange="toggleDarkMode()">
                                Mode Gelap
                            </label>
                        </div>
                    </div>
                    
                    <div class="settings-section">
                        <h3>Data</h3>
                        <div class="setting-item">
                            <button class="outline-button" onclick="exportUserData()">📥 Export Data Saya</button>
                        </div>
                        <div class="setting-item">
                            <button class="outline-button" onclick="clearUserData()">🗑️ Hapus Data Saya</button>
                        </div>
                    </div>
                </div>
                <div class="form-actions">
                    <button class="primary-button" onclick="closeSettingsModal()">Tutup</button>
                </div>
            </div>
        </div>
    `;
}

function updateSetting(key, value) {
    try {
        state.settings[key] = value;
        localStorage.setItem("settings", JSON.stringify(state.settings));
        showToast("Pengaturan disimpan", "success");
    } catch (error) {
        console.error("Error updating setting:", error);
        showToast("Gagal menyimpan pengaturan", "error");
    }
}

function exportUserData() {
    try {
        const userData = {
            profile: state.userProfile,
            favorites: state.favorites,
            reviews: state.reviews,
            orders: state.orders,
            compareSuppliers: state.compareSuppliers,
            settings: state.settings,
            exportDate: new Date().toISOString()
        };
        
        const blob = new Blob([JSON.stringify(userData, null, 2)], { type: "application/json" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `supplylink_data_${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        showToast("Data berhasil diekspor", "success");
    } catch (error) {
        console.error("Error exporting user data:", error);
        showToast("Gagal mengekspor data", "error");
    }
}

function clearUserData() {
    if (confirm("Apakah Anda yakin ingin menghapus semua data? Tindakan ini tidak dapat dibatalkan.")) {
        try {
            // Clear specific keys instead of all localStorage
            localStorage.removeItem("userProfile");
            localStorage.removeItem("favorites");
            localStorage.removeItem("reviews");
            localStorage.removeItem("orders");
            localStorage.removeItem("settings");
            localStorage.removeItem("darkMode");
            localStorage.removeItem("compareSuppliers");
            
            // Reset state
            state.favorites = [];
            state.reviews = [];
            state.orders = [];
            state.compareSuppliers = [];
            state.userProfile = {
                name: "Viola",
                businessName: "UMKM Viola",
                email: "viola@example.com",
                phone: "08123456789",
                address: "Bandar Lampung",
                businessType: "Kuliner",
                avatar: "👤",
                bio: "Pemilik usaha kuliner di Bandar Lampung"
            };
            state.settings = {
                notifications: true,
                emailNotifications: true,
                language: "id",
                currency: "IDR",
                theme: "light"
            };
            
            showToast("Data berhasil dihapus", "success");
            closeSettingsModal();
            
            // Re-render profile if active
            if (state.activePage === "profile") {
                renderProfile();
            }
            
        } catch (error) {
            console.error("Error clearing data:", error);
            showToast("Gagal menghapus data", "error");
        }
    }
}

// Order functions
function createOrder(supplierId) {
    try {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (!supplier) return;
        
        const order = {
            id: `order-${Date.now()}`,
            supplierId: supplier.id,
            supplierName: supplier.name,
            product: supplier.product,
            quantity: state.quantity,
            unit: supplier.unit,
            price: supplier.price,
            shipping: supplier.shipping,
            total: (supplier.price * state.quantity) + supplier.shipping,
            status: "pending",
            timestamp: new Date().toISOString(),
            estimatedDelivery: supplier.delivery
        };
        
        state.orders.push(order);
        
        // Save to localStorage
        localStorage.setItem("orders", JSON.stringify(state.orders));
        
        showToast("Pesanan berhasil dibuat", "success");
        navigateTo("orders");
        
    } catch (error) {
        console.error("Error creating order:", error);
        showToast("Gagal membuat pesanan", "error");
    }
}

function renderOrders() {
    const ordersPage = document.getElementById("page-orders");
    if (!ordersPage) return;
    
    if (state.orders.length === 0) {
        ordersPage.innerHTML = `
            <section class="simple-panel">
                <h2>Daftar Pesanan</h2>
                <div class="empty-state">
                    <span style="font-size:34px">📦</span>
                    <h3>Belum ada pesanan</h3>
                    <p>Mulai belanja dan buat pesanan pertama Anda!</p>
                    <button class="primary-button" onclick="navigateTo('recommendations')">Cari supplier</button>
                </div>
            </section>
        `;
        return;
    }
    
    ordersPage.innerHTML = `
        <section class="simple-panel">
            <h2>Daftar Pesanan (${state.orders.length})</h2>
            <div class="orders-list">
                ${state.orders.map(order => `
                    <div class="order-card">
                        <div class="order-header">
                            <div>
                                <h3>${order.supplierName}</h3>
                                <p>${order.product}</p>
                            </div>
                            <span class="order-status ${order.status}">${order.status}</span>
                        </div>
                        <div class="order-details">
                            <div class="order-detail">
                                <small>Jumlah</small>
                                <b>${order.quantity} ${order.unit}</b>
                            </div>
                            <div class="order-detail">
                                <small>Harga Satuan</small>
                                <b>${rupiah(order.price)}</b>
                            </div>
                            <div class="order-detail">
                                <small>Ongkir</small>
                                <b>${rupiah(order.shipping)}</b>
                            </div>
                            <div class="order-detail">
                                <small>Total</small>
                                <b class="order-total">${rupiah(order.total)}</b>
                            </div>
                        </div>
                        <div class="order-footer">
                            <span class="order-date">${new Date(order.timestamp).toLocaleDateString("id-ID")}</span>
                            <span class="order-delivery">🚚 ${order.estimatedDelivery}</span>
                        </div>
                        <div class="order-actions">
                            <button class="outline-button" onclick="viewOrderDetails('${order.id}')">Detail</button>
                            <button class="chat-button" onclick="chatWithSupplier(${order.supplierId})">💬 Chat</button>
                        </div>
                    </div>
                `).join("")}
            </div>
        </section>
    `;
}

function viewOrderDetails(orderId) {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;
    
    showToast(`Detail pesanan ${order.id} akan ditampilkan`, "info");
    // TODO: Implement order details modal
}

function chatWithSupplier(supplierId) {
    startChatWithSupplier(supplierId);
}

// Navigation
async function navigateTo(page) {
    try {
        state.activePage = page;
        
        // Hide all pages
        document.querySelectorAll(".page").forEach(p => {
            if (p) p.style.display = "none";
        });
        
        // Show target page
        const targetPage = document.getElementById(`page-${page}`);
        if (targetPage) {
            targetPage.style.display = "block";
        }
        
        // Update nav items
        document.querySelectorAll(".nav-item").forEach(item => {
            if (item) {
                item.classList.toggle("active", item.dataset.page === page);
            }
        });
        
        // Update page title
        const titles = {
            home: "Beranda",
            catalog: "Katalog",
            recommendations: "Rekomendasi Supplier",
            orders: "Pesanan",
            chat: "Pesan",
            profile: "Profil",
            supplier: "Bergabung sebagai Supplier"
        };
        const pageHeading = document.querySelector(".page-heading h1");
        if (pageHeading) {
            pageHeading.textContent = titles[page] || "Rekomendasi Supplier";
        }
        
        // Render page content
        if (page === "recommendations") renderSuppliers();
        if (page === "catalog") renderCatalog();
        if (page === "chat") renderChat();
        if (page === "profile") renderProfile();
        if (page === "orders") renderOrders();
        if (page === "chat" && supabaseClient && currentUser.id) {
            await loadSupabaseConversations();
        }
        
    } catch (error) {
        console.error("Error in navigateTo:", error);
        if (page === "chat" && currentUser.id) {
            state.chatLoadError = getSupabaseErrorMessage(error);
            renderChat();
        }
        handleError(error, "navigateTo");
    }
}

// Mobile menu
function toggleMobileMenu() {
    state.mobileMenu = !state.mobileMenu;
    document.getElementById("sidebar").classList.toggle("sidebar-open", state.mobileMenu);
    document.getElementById("mobileBackdrop").style.display = state.mobileMenu ? "block" : "none";
}

// Render suppliers
function renderSuppliers() {
    try {
        const globalSearch = document.getElementById("globalSearch");
        const categorySelect = document.getElementById("categorySelect");
        const quantityInput = document.getElementById("quantityInput");
        
        const search = validateSearch(globalSearch?.value || "");
        const category = categorySelect?.value || "Semua";
        const quantity = validateQuantity(quantityInput?.value || 100);
        
        state.search = search;
        state.category = category;
        state.quantity = quantity;
        
        let filtered = suppliers.filter(s => {
            const matchesSearch = `${s.name} ${s.product} ${s.type}`.toLowerCase().includes(search);
            const matchesCategory = category === "Semua" || s.category === category;
            const meetsMoq = quantity >= s.moq;
            return matchesSearch && matchesCategory && meetsMoq;
        });
        
        // Apply advanced filters
        filtered = applyFilters(filtered);
        
        // Calculate totals and scores
        filtered = filtered.map(s => ({
            ...s,
            subtotal: s.price * quantity,
            total: (s.price * quantity) + s.shipping
        }));
        
        const maxTotal = Math.max(...filtered.map(r => r.total), 1);
        const maxDistance = Math.max(...filtered.map(r => r.distance), 1);
        
        filtered = filtered
            .map(r => ({ ...r, score: getRecommendationScore(r, maxTotal, maxDistance) }));
        
        // Sort suppliers
        filtered = sortSuppliers(filtered);
        
        // Pagination
        const totalItems = filtered.length;
        
        // Reset page if current page is out of bounds
        const totalPages = Math.ceil(totalItems / state.itemsPerPage);
        if (state.currentPage > totalPages && totalPages > 0) {
            state.currentPage = totalPages;
        }
        
        const paginatedItems = getPaginatedItems(filtered, state.currentPage, state.itemsPerPage);
        
        // Update count
        const supplierCount = document.getElementById("supplierCount");
        if (supplierCount) {
            supplierCount.textContent = `${totalItems} supplier tersedia`;
        }
        
        // Render supplier list
        const supplierList = document.getElementById("supplierList");
        if (!supplierList) {
            console.error("Supplier list element not found");
            return;
        }
        
        if (paginatedItems.length === 0) {
            supplierList.innerHTML = `
                <div class="empty-state">
                    <span style="font-size:34px">🛒</span>
                    <h3>Belum ada supplier yang sesuai</h3>
                    <p>Coba ubah kata pencarian, kategori, atau filter lainnya.</p>
                </div>
            `;
            return;
        }
        
        supplierList.innerHTML = paginatedItems.map((s, index) => {
            const globalIndex = (state.currentPage - 1) * state.itemsPerPage + index;
            const isFav = isFavorite(s.id);
            const isCompared = isInCompare(s.id);
            
            return `
                <article class="supplier-card ${globalIndex === 0 ? "top-recommendation" : ""}">
                    ${globalIndex === 0 ? '<div class="recommend-label"><svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg> REKOMENDASI UTAMA</div>' : ''}
                    <div class="supplier-info">
                        <div class="supplier-logo">${s.imageUrl ? `<img src="${escapeHtml(s.imageUrl)}" alt="${escapeHtml(s.product)}">` : escapeHtml(s.image)}</div>
                        <div class="supplier-name">
                            <h3>${escapeHtml(s.name)} ${s.verified ? '<span class="verified">✓</span>' : ''}</h3>
                            <p>${escapeHtml(s.type)}</p>
                            <div class="meta supplier-rating"><span class="rating">⭐ ${s.rating} (${s.reviews} ulasan)</span></div>
                            <div class="meta supplier-distance">${s.isMarketplaceListing ? escapeHtml(s.location) : `📍 ± ${s.distance} km dari Anda`}</div>
                            <span class="verified-pill ${s.verified ? "" : "unverified"}">
                                ✓ ${s.isMarketplaceListing ? (s.verified ? "Profil terverifikasi" : "Supplier") : (s.verified ? "Profil terverifikasi (simulasi)" : "Belum diverifikasi")}
                            </span>
                        </div>
                    </div>
                    <div class="product-info">
                        <div class="product-image">${s.imageUrl ? `<img src="${escapeHtml(s.imageUrl)}" alt="${escapeHtml(s.product)}">` : escapeHtml(s.image)}</div>
                        <div>
                            <h3>${escapeHtml(s.product)}</h3>
                            <strong>${rupiah(s.price)} <small>/${s.unit}</small></strong>
                            <p>MOQ: ${s.moq} ${s.unit}</p>
                        </div>
                    </div>
                    <div class="cost-info">
                        <div class="total-box">
                            <small>Total estimasi (${quantity} ${s.unit})</small>
                            <b>${rupiah(s.total)}</b>
                            <span>Barang ${rupiah(s.subtotal)} + Ongkir ${rupiah(s.shipping)}</span>
                        </div>
                        <div class="delivery">
                            <span>🚚</span>
                            <span><small>Estimasi pengiriman</small><b>${s.delivery}</b></span>
                        </div>
                    </div>
                    <div class="supplier-action">
                        <button class="${globalIndex === 0 ? "primary-button" : "outline-button"}" onclick="showSupplierDetail(${inlineId(s.id)})">
                            ${globalIndex === 0 ? "Lihat Detail" : "Pilih Supplier"} →
                        </button>
                        <div class="action-buttons">
                            <button class="chat-button" onclick="startChatWithSupplier(${inlineId(s.id)})" title="Chat dengan supplier" aria-label="Chat dengan supplier">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l1.8-5.5A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/></svg>
                            </button>
                            <button class="map-button" onclick="viewSupplierOnMapById(${inlineId(s.id)})" title="Lihat di peta" aria-label="Lihat supplier di peta">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15m6-12v15"/></svg>
                            </button>
                            <button class="favorite-button ${isFav ? "active" : ""}" onclick="toggleFavorite(${inlineId(s.id)})" title="${isFav ? "Hapus dari favorit" : "Tambah ke favorit"}" aria-label="${isFav ? "Hapus dari favorit" : "Tambah ke favorit"}">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="${isFav ? "currentColor" : "none"}"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg>
                            </button>
                            <button class="compare-button ${isCompared ? "active" : ""}" onclick="toggleCompare(${inlineId(s.id)})" title="${isCompared ? "Hapus dari perbandingan" : "Bandingkan"}" aria-label="${isCompared ? "Hapus dari perbandingan" : "Bandingkan"}">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18m-7 0h14M5 7h14M5 7l-3 6h6L5 7Zm14 0-3 6h6l-3-6Z"/></svg>
                            </button>
                            <button class="review-button" onclick="openReviewModal(${inlineId(s.id)})" title="Tulis review" aria-label="Tulis ulasan">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>
                            </button>
                            <button class="share-button" onclick="shareSupplier(${inlineId(s.id)})" title="Bagikan" aria-label="Bagikan supplier">
                                <svg class="action-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7.4 6.6 4.4"/></svg>
                            </button>
                        </div>
                    </div>
                </article>
            `;
        }).join("");
        
        // Add pagination
        const paginationHTML = renderPagination(totalItems, state.currentPage, state.itemsPerPage);
        if (paginationHTML) {
            supplierList.innerHTML += paginationHTML;
        }
        
        // Update compare button
        updateCompareButton();
        
    } catch (error) {
        handleError(error, "renderSuppliers");
    }
}

// Render catalog
function renderCatalog() {
    try {
        const catalogGrid = document.getElementById("catalogGrid");
        if (!catalogGrid) {
            console.error("Catalog grid element not found");
            return;
        }
        
        catalogGrid.innerHTML = suppliers.map(s => `
            <button class="catalog-card" type="button" data-product="${escapeHtml(s.product)}">
                <span>${s.imageUrl ? `<img src="${escapeHtml(s.imageUrl)}" alt="">` : escapeHtml(s.image)}</span>
                <b>${escapeHtml(s.product)}</b>
                <small>${escapeHtml(s.category)} · mulai ${rupiah(s.price)}/${escapeHtml(s.unit)}</small>
            </button>
        `).join("");
        catalogGrid.querySelectorAll(".catalog-card").forEach(card => {
            card.addEventListener("click", () => searchProduct(card.dataset.product));
        });
    } catch (error) {
        console.error("Error rendering catalog:", error);
        handleError(error, "renderCatalog");
    }
}

// Search product
function searchProduct(productName) {
    try {
        const globalSearch = document.getElementById("globalSearch");
        if (globalSearch) {
            globalSearch.value = productName;
        }
        navigateTo("recommendations");
        renderSuppliers();
    } catch (error) {
        console.error("Error searching product:", error);
        handleError(error, "searchProduct");
    }
}

// Show supplier detail
function showSupplierDetail(supplierId) {
    try {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (!supplier) return;
        
        state.selectedSupplier = supplier;
        
        const modalIcon = document.getElementById("modalIcon");
        const modalName = document.getElementById("modalName");
        const modalDesc = document.getElementById("modalDesc");
        const modalProduct = document.getElementById("modalProduct");
        const modalPrice = document.getElementById("modalPrice");
        const modalDistance = document.getElementById("modalDistance");
        const modalMoq = document.getElementById("modalMoq");
        const modalShipping = document.getElementById("modalShipping");
        const modalDelivery = document.getElementById("modalDelivery");
        const modalTotalLabel = document.getElementById("modalTotalLabel");
        const modalTotal = document.getElementById("modalTotal");
        const modalBackdrop = document.getElementById("modalBackdrop");
        
        if (modalIcon) modalIcon.textContent = supplier.image;
        if (modalName) modalName.textContent = supplier.name;
        if (modalDesc) modalDesc.textContent = supplier.description;
        if (modalProduct) modalProduct.textContent = supplier.product;
        if (modalPrice) modalPrice.textContent = `${rupiah(supplier.price)}/${supplier.unit}`;
        if (modalDistance) modalDistance.textContent = `± ${supplier.distance} km`;
        if (modalMoq) modalMoq.textContent = `${supplier.moq} ${supplier.unit}`;
        if (modalShipping) modalShipping.textContent = rupiah(supplier.shipping);
        if (modalDelivery) modalDelivery.textContent = supplier.delivery;
        
        const quantity = state.quantity;
        const total = (supplier.price * quantity) + supplier.shipping;
        if (modalTotalLabel) modalTotalLabel.textContent = `Total estimasi untuk ${quantity} ${supplier.unit}`;
        if (modalTotal) modalTotal.textContent = rupiah(total);
        
        // Add action buttons
        const modalActions = document.querySelector(".detail-modal .form-actions");
        if (modalActions) {
            modalActions.innerHTML = `
                <button class="outline-button" onclick="openReviewModal(${supplier.id})">⭐ Tulis Review</button>
                <button class="outline-button" onclick="shareSupplier(${supplier.id})">📤 Bagikan</button>
                <button class="primary-button" onclick="createOrder(${supplier.id})">🛒 Buat Pesanan</button>
            `;
        }
        
        // Add reviews section
        const reviewsSection = document.querySelector(".detail-modal .reviews-section");
        if (reviewsSection) {
            reviewsSection.innerHTML = `
                <h3>Review (${state.reviews.filter(r => r.supplierId === supplier.id).length})</h3>
                <div class="reviews-list">
                    ${renderReviews(supplier.id)}
                </div>
            `;
        }
        
        if (modalBackdrop) {
            modalBackdrop.style.display = "grid";
        }
        
    } catch (error) {
        console.error("Error showing supplier detail:", error);
        handleError(error, "showSupplierDetail");
    }
}

// Close modal
function closeModal() {
    try {
        const modalBackdrop = document.getElementById("modalBackdrop");
        if (modalBackdrop) {
            modalBackdrop.style.display = "none";
        }
        state.selectedSupplier = null;
    } catch (error) {
        console.error("Error closing modal:", error);
    }
}

// Submit RFQ
function submitRFQ() {
    closeModal();
    showToast("Permintaan penawaran (RFQ) simulasi berhasil dibuat.");
}

// Chat functions
async function startChatWithSupplier(supplierId) {
    try {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (!supplier) return;
        if (!currentUser.id) {
            openAuthModal();
            return;
        }
        if (!supabaseClient || !supplier.isMarketplaceListing) {
            showToast("Chat tersedia untuk supplier yang sudah terdaftar di SupplyLink.", "info");
            return;
        }
        if (currentUser.role !== "buyer") {
            showToast("Akun supplier dapat membalas percakapan yang masuk.", "info");
            return;
        }
        if (supplier.supplierId === currentUser.id) {
            showToast("Anda tidak dapat memulai chat dengan akun sendiri.", "error");
            return;
        }

        let { data: conversation, error } = await supabaseClient
            .from("conversations")
            .select("id,buyer_id,supplier_id")
            .eq("buyer_id", currentUser.id)
            .eq("supplier_id", supplier.supplierId)
            .maybeSingle();
        if (error) throw error;

        if (!conversation) {
            const result = await supabaseClient
                .from("conversations")
                .insert({ buyer_id: currentUser.id, supplier_id: supplier.supplierId })
                .select("id,buyer_id,supplier_id")
                .single();
            if (result.error) throw result.error;
            conversation = result.data;
        }

        await navigateTo("chat");
        const selected = state.conversations.find(item => item.id === conversation.id);
        if (selected) selectConversation(selected);
    } catch (error) {
        console.error("Error starting chat with supplier:", error);
        showToast(error.message || "Gagal memulai percakapan.", "error");
    }
}

function selectConversation(conversation) {
    try {
        if (!conversation) return;
        
        state.activeConversation = conversation;
        conversation.unreadCount = 0;
        state.showChatList = false;
        renderChat();
        if (supabaseClient && currentUser.id) {
            loadSupabaseMessages(conversation).catch(error => {
                console.error("Could not load messages:", error);
                showToast(error.message || "Gagal memuat pesan.", "error");
            });
            subscribeToConversation(conversation);
        }
    } catch (error) {
        console.error("Error selecting conversation:", error);
        handleError(error, "selectConversation");
    }
}

async function loadSupabaseConversations() {
    if (!supabaseClient || !currentUser.id) return;
    state.chatLoadError = "";
    const { data, error } = await supabaseClient
        .from("conversations")
        .select("id,buyer_id,supplier_id,buyer:profiles!conversations_buyer_id_fkey(id,display_name,business_name),supplier:profiles!conversations_supplier_id_fkey(id,display_name,business_name)")
        .order("created_at", { ascending: false });
    if (error) throw error;

    state.conversations = await Promise.all((data || []).map(async row => {
        const other = row.buyer_id === currentUser.id ? row.supplier : row.buyer;
        const { data: latestMessages, error: latestError } = await supabaseClient
            .from("messages")
            .select("content,created_at")
            .eq("conversation_id", row.id)
            .order("created_at", { ascending: false })
            .limit(1);
        if (latestError) throw latestError;
        const latest = latestMessages?.[0];
        return {
            id: row.id,
            participants: [
                currentUser,
                { id: other.id, name: other.business_name || other.display_name || "Pengguna", avatar: "👤", online: false }
            ],
            messages: [],
            lastMessage: latest ? { content: latest.content, timestamp: new Date(latest.created_at) } : null,
            unreadCount: 0
        };
    }));

    if (state.activeConversation) {
        state.activeConversation = state.conversations.find(item => item.id === state.activeConversation.id) || null;
        if (state.activeConversation) await loadSupabaseMessages(state.activeConversation);
    }
    if (state.activePage === "chat") renderChat();
}

async function loadSupabaseMessages(conversation) {
    const { data, error } = await supabaseClient
        .from("messages")
        .select("id,sender_id,content,created_at")
        .eq("conversation_id", conversation.id)
        .order("created_at", { ascending: true });
    if (error) throw error;
    conversation.messages = data.map(row => ({
        id: row.id,
        senderId: row.sender_id,
        content: row.content,
        timestamp: new Date(row.created_at),
        type: "text",
        status: "delivered"
    }));
    conversation.lastMessage = conversation.messages.length
        ? { content: conversation.messages.at(-1).content, timestamp: conversation.messages.at(-1).timestamp }
        : null;
    if (state.activeConversation?.id === conversation.id) updateMessages();
    updateConversationList();
}

async function subscribeToConversation(conversation) {
    if (activeMessageChannel) await supabaseClient.removeChannel(activeMessageChannel);
    activeMessageChannel = supabaseClient
        .channel(`messages:${conversation.id}`)
        .on("postgres_changes", {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversation.id}`
        }, () => {
            loadSupabaseMessages(conversation).catch(error => {
                console.error("Realtime message refresh failed:", error);
            });
        })
        .subscribe();
}

function updateConversationList() {
    try {
        const chatConversations = document.getElementById("chatConversations");
        if (!chatConversations) {
            return;
        }
        
        if (state.chatLoadError) {
            renderChatLoadError();
            return;
        }

        const filteredConversations = state.conversations.filter(conv => {
            const otherUser = conv.participants.find(p => p.id !== currentUser.id);
            return otherUser?.name.toLowerCase().includes(state.chatSearchQuery.toLowerCase()) ||
                   conv.lastMessage?.content.toLowerCase().includes(state.chatSearchQuery.toLowerCase());
        });
        
        if (filteredConversations.length === 0) {
            chatConversations.innerHTML = `
                <div class="chat-empty">
                    <p>Tidak ada percakapan ditemukan</p>
                </div>
            `;
            return;
        }
        
        chatConversations.innerHTML = filteredConversations.map(conv => {
            const otherUser = conv.participants.find(p => p.id !== currentUser.id);
            const isActive = state.activeConversation?.id === conv.id;
            const hasUnread = conv.unreadCount > 0;
            
            return `
                <div class="chat-conversation-item ${isActive ? "active" : ""}" onclick="selectConversationById('${conv.id}')">
                    <div class="conversation-avatar">${otherUser?.avatar || "👤"}</div>
                    <div class="conversation-info">
                        <div class="conversation-header">
                            <h4>${escapeHtml(otherUser?.name)}</h4>
                            <span class="conversation-time">
                                ${conv.lastMessage ? new Date(conv.lastMessage.timestamp).toLocaleTimeString("id-ID", {hour: "2-digit", minute: "2-digit"}) : ""}
                            </span>
                        </div>
                        <p class="conversation-preview">
                            ${escapeHtml(conv.lastMessage?.content || "Belum ada pesan")}
                        </p>
                        ${hasUnread ? `<span class="unread-badge">${conv.unreadCount}</span>` : ''}
                    </div>
                </div>
            `;
        }).join("");
    } catch (error) {
        console.error("Error updating conversation list:", error);
    }
}

function renderChatLoadError() {
    const chatConversations = document.getElementById("chatConversations");
    const chatWindow = document.getElementById("chatWindow");
    if (chatConversations) {
        chatConversations.innerHTML = `<div class="no-conversations"><p>${escapeHtml(state.chatLoadError)}</p></div>`;
    }
    if (chatWindow) {
        chatWindow.innerHTML = `
            <div class="chat-window-empty">
                <div class="empty-chat-icon">⚠️</div>
                <h3>Obrolan belum dapat dimuat</h3>
                <p>${escapeHtml(state.chatLoadError)}</p>
                <button class="primary-button" onclick="navigateTo('chat')">Coba lagi</button>
            </div>
        `;
    }
}

function renderChat() {
    try {
        // Render conversation list
        const chatConversations = document.getElementById("chatConversations");
        if (!chatConversations) {
            console.error("Chat conversations element not found");
            return;
        }
        
        if (!currentUser.id) {
            chatConversations.innerHTML = '<div class="no-conversations"><p>Masuk untuk melihat pesan Anda.</p></div>';
            const chatWindow = document.getElementById("chatWindow");
            if (chatWindow) {
                chatWindow.innerHTML = `
                    <div class="chat-window-empty">
                        <div class="empty-chat-icon">💬</div>
                        <h3>Chat antar-pengguna</h3>
                        <p>Masuk ke SupplyLink untuk memulai atau membalas percakapan.</p>
                        <button class="primary-button" onclick="openAuthModal()">Masuk / Daftar</button>
                    </div>
                `;
            }
            return;
        }

        if (state.chatLoadError) {
            renderChatLoadError();
            return;
        }

        const filteredConversations = state.conversations.filter(conv => {
            const otherUser = conv.participants.find(p => p.id !== currentUser.id);
            return otherUser?.name.toLowerCase().includes(state.chatSearchQuery.toLowerCase()) ||
                   conv.lastMessage?.content.toLowerCase().includes(state.chatSearchQuery.toLowerCase());
        });
        
        if (filteredConversations.length === 0) {
            chatConversations.innerHTML = '<div class="no-conversations"><p>Tidak ada percakapan</p></div>';
        } else {
            chatConversations.innerHTML = filteredConversations.map(conv => {
                const otherUser = conv.participants.find(p => p.id !== currentUser.id);
                const isActive = state.activeConversation?.id === conv.id;
                const hasUnread = conv.unreadCount > 0;
                
                return `
                    <div class="conversation-item ${isActive ? "active" : ""}" onclick="selectConversationById('${conv.id}')">
                        <div class="conversation-avatar">
                            ${otherUser?.avatar || "👤"}
                            ${otherUser?.online ? '<span class="online-indicator"></span>' : ''}
                        </div>
                        <div class="conversation-info">
                            <div class="conversation-header">
                                <h4>${escapeHtml(otherUser?.name)}</h4>
                                <span class="conversation-time">
                                    ${conv.lastMessage ? new Date(conv.lastMessage.timestamp).toLocaleTimeString("id-ID", {hour: "2-digit", minute: "2-digit"}) : ""}
                                </span>
                            </div>
                            <div class="conversation-preview">
                                <p class="${hasUnread ? "unread" : ""}">
                                    ${escapeHtml(conv.lastMessage?.content || "Belum ada pesan")}
                                </p>
                                ${hasUnread ? `<span class="unread-badge">${conv.unreadCount}</span>` : ''}
                            </div>
                        </div>
                    </div>
                `;
            }).join("");
        }
        
        // Render chat window
        const chatWindow = document.getElementById("chatWindow");
        if (!chatWindow) {
            console.error("Chat window element not found");
            return;
        }
        
        const conversation = state.activeConversation;
        
        if (!conversation) {
            const isSupplier = currentUser.role === "supplier";
            chatWindow.innerHTML = `
                <div class="chat-window-empty">
                    <div class="empty-chat-icon">💬</div>
                    <h3>${isSupplier ? "Belum ada pesan masuk" : "Belum ada percakapan"}</h3>
                    <p>${isSupplier
                        ? "Pembeli dapat memulai obrolan dari produk Anda setelah admin menyetujuinya."
                        : "Buka rekomendasi supplier, lalu pilih tombol chat pada produk yang sudah disetujui admin."
                    }</p>
                    <button class="primary-button" onclick="navigateTo('${isSupplier ? "supplier" : "recommendations"}')">${isSupplier ? "Kelola produk" : "Jelajahi supplier"}</button>
                </div>
            `;
            return;
        }
        
        const otherUser = conversation.participants.find(p => p.id !== currentUser.id);
        
        chatWindow.innerHTML = `
            <div class="chat-header">
                <div class="chat-header-info">
                    <div class="chat-avatar">${otherUser?.avatar || "👤"}</div>
                    <div class="chat-header-details">
                        <h3>${escapeHtml(otherUser?.name)}</h3>
                        <span class="chat-status ${otherUser?.online ? "" : "offline"}">
                            ${otherUser?.online ? "Online" : "Offline"}
                        </span>
                    </div>
                </div>
                <div class="chat-header-actions">
                    <button class="chat-action-btn" title="Panggilan">📞</button>
                    <button class="chat-action-btn" title="Video Call">📹</button>
                    <button class="chat-action-btn" title="Lainnya">⋮</button>
                </div>
            </div>
            <div class="chat-messages" id="chatMessages">
                ${renderMessages(conversation)}
            </div>
            <div class="chat-input-area">
                <div class="chat-input-wrapper">
                    <button class="chat-input-btn" onclick="toggleEmojiPicker()" title="Emoji">😊</button>
                    <button class="chat-input-btn" title="Lampirkan file">📎</button>
                    <textarea id="messageInput" placeholder="Ketik pesan..." rows="1" onkeypress="handleMessageKeyPress(event)"></textarea>
                    <button class="chat-send-btn" onclick="sendMessage()" id="sendBtn">➤</button>
                </div>
                <div class="emoji-picker" id="emojiPicker" style="display:none">
                    ${"😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥺 😇 😈 👿 👹 👺 💀 👻 👽 👾 🤖 💩 😺 😸 😹 😻 😼 😽 🙀 😿 😾".split(" ").map(emoji => `
                        <button onclick="insertEmoji('${emoji}')">${emoji}</button>
                    `).join("")}
                </div>
            </div>
        `;
        
        // Scroll to bottom
        setTimeout(() => {
            const messagesContainer = document.getElementById("chatMessages");
            if (messagesContainer) {
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
        }, 100);
        
        // Add event listeners for chat input
        setTimeout(() => {
            const messageInput = document.getElementById("messageInput");
            const sendBtn = document.getElementById("sendBtn");
            
            if (messageInput) {
                // Auto-resize textarea
                messageInput.addEventListener("input", function() {
                    this.style.height = "auto";
                    this.style.height = Math.min(this.scrollHeight, 120) + "px";
                    
                });
                
                // Focus on input
                messageInput.focus();
            }
            
            if (sendBtn) {
                sendBtn.addEventListener("click", function(e) {
                    e.preventDefault();
                    sendMessage();
                });
            }
        }, 50);
        
    } catch (error) {
        console.error("Error in renderChat:", error);
        handleError(error, "renderChat");
    }
}

function renderMessages(conversation) {
    if (!conversation.messages || conversation.messages.length === 0) {
        return '<div style="text-align:center;color:#8995a4;padding:40px">Belum ada pesan. Mulai percakapan!</div>';
    }
    
    return conversation.messages.map((msg, index) => {
        const isOwn = msg.senderId === currentUser.id;
        const showDate = index === 0 || 
            new Date(msg.timestamp).toDateString() !== new Date(conversation.messages[index - 1].timestamp).toDateString();
        
        return `
            ${showDate ? `
                <div class="chat-date-divider">
                    <span>${new Date(msg.timestamp).toLocaleDateString("id-ID", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric"
                    })}</span>
                </div>
            ` : ''}
            <div class="chat-message ${isOwn ? "own" : "other"}">
                ${!isOwn ? '<div class="message-avatar">👤</div>' : ''}
                <div class="message-content">
                    <div class="message-bubble">
                        ${msg.type === "text" ? `<p>${escapeHtml(msg.content)}</p>` : ''}
                        ${msg.type === "image" ? `<div class="message-image"><img src="${escapeHtml(msg.content)}" alt="Attachment"></div>` : ''}
                        ${msg.type === "file" ? `<div class="message-file">📎 <span>${escapeHtml(msg.fileName)}</span></div>` : ''}
                    </div>
                    <div class="message-meta">
                        <span class="message-time">
                            ${new Date(msg.timestamp).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit"
                            })}
                        </span>
                        ${isOwn ? `
                            <span class="message-status">
                                ${msg.status === "sent" ? "✓" : ""}
                                ${msg.status === "delivered" ? "✓✓" : ""}
                                ${msg.status === "read" ? '<span class="read">✓✓</span>' : ""}
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function selectConversationById(conversationId) {
    const conversation = state.conversations.find(c => c.id === conversationId);
    if (conversation) {
        selectConversation(conversation);
    }
}

function updateMessages() {
    try {
        const messagesContainer = document.getElementById("chatMessages");
        if (!messagesContainer || !state.activeConversation) {
            return;
        }
        
        messagesContainer.innerHTML = renderMessages(state.activeConversation);
        
        // Scroll to bottom
        setTimeout(() => {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }, 50);
    } catch (error) {
        console.error("Error updating messages:", error);
    }
}

async function sendMessage() {
    const input = document.getElementById("messageInput");
    const conversation = state.activeConversation;
    const message = input?.value.trim();
    if (!input) return;
    if (!currentUser.id) {
        openAuthModal();
        return;
    }
    if (!supabaseClient) {
        showToast("Koneksi Supabase belum tersedia.", "error");
        return;
    }
    if (!conversation) {
        showToast("Pilih percakapan terlebih dahulu.", "error");
        return;
    }
    if (!message) {
        showToast("Pesan tidak boleh kosong", "error");
        return;
    }

    const sendButton = document.getElementById("sendBtn");
    if (sendButton) sendButton.disabled = true;
    try {
        const { error } = await supabaseClient.from("messages").insert({
            conversation_id: conversation.id,
            sender_id: currentUser.id,
            content: message
        });
        if (error) throw error;
        input.value = "";
        input.style.height = "auto";
    } catch (error) {
        console.error("Supabase message send failed:", error);
        showToast(error.message || "Pesan gagal dikirim.", "error");
    } finally {
        if (sendButton) sendButton.disabled = false;
    }
}

function handleMessageKeyPress(event) {
    try {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            sendMessage();
        }
    } catch (error) {
        console.error("Error handling message key press:", error);
    }
}

function toggleEmojiPicker() {
    try {
        const picker = document.getElementById("emojiPicker");
        if (!picker) return;
        
        picker.style.display = picker.style.display === "none" ? "grid" : "none";
    } catch (error) {
        console.error("Error toggling emoji picker:", error);
    }
}

function insertEmoji(emoji) {
    try {
        const input = document.getElementById("messageInput");
        if (!input) return;
        
        input.value += emoji;
        input.focus();
        
        // Trigger input event for auto-resize
        input.dispatchEvent(new Event("input"));
    } catch (error) {
        console.error("Error inserting emoji:", error);
    }
}

// Notification functions
function toggleNotifications() {
    const dropdown = document.getElementById("notificationDropdown");
    dropdown.style.display = dropdown.style.display === "none" ? "block" : "none";
    renderNotifications();
}

function renderNotifications() {
    const notificationList = document.getElementById("notificationList");
    
    if (state.notifications.length === 0) {
        notificationList.innerHTML = '<div class="no-notifications"><p>Tidak ada notifikasi</p></div>';
        return;
    }
    
    notificationList.innerHTML = state.notifications.slice(0, 10).map(notif => `
        <div class="notification-item ${notif.read ? "read" : "unread"}" onclick="handleNotificationClick('${notif.id}')">
            <div class="notification-icon">
                ${notif.type === "message" ? "💬" : notif.type === "order" ? "📦" : "🔔"}
            </div>
            <div class="notification-content">
                <h4>${notif.title}</h4>
                <p>${notif.message}</p>
                <span class="notification-time">
                    ${new Date(notif.timestamp).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                    })}
                </span>
            </div>
            ${!notif.read ? '<div class="notification-dot"></div>' : ''}
        </div>
    `).join("");
}

function handleNotificationClick(notificationId) {
    const notification = state.notifications.find(n => n.id === notificationId);
    if (!notification) return;
    
    notification.read = true;
    updateNotificationBadge();
    renderNotifications();
    
    if (notification.action) {
        notification.action();
    }
    
    document.getElementById("notificationDropdown").style.display = "none";
}

function clearAllNotifications() {
    state.notifications.forEach(n => n.read = true);
    updateNotificationBadge();
    renderNotifications();
}

function updateNotificationBadge() {
    try {
        const unreadCount = state.notifications.filter(n => !n.read).length;
        const badge = document.getElementById("notificationBadge");
        if (badge) {
            badge.textContent = unreadCount;
            badge.style.display = unreadCount > 0 ? "grid" : "none";
        }
    } catch (error) {
        console.error("Error updating notification badge:", error);
    }
}

// Location functions
function saveLocation() {
    try {
        const locationInput = document.getElementById("profileLocation");
        if (!locationInput) return;
        
        const location = locationInput.value.trim();
        
        if (location) {
            state.location = location;
            
            const locationInputMain = document.getElementById("locationInput");
            const bannerLocation = document.getElementById("bannerLocation");
            
            if (locationInputMain) locationInputMain.value = location;
            if (bannerLocation) bannerLocation.textContent = location;
            
            showToast("Lokasi prototipe berhasil diperbarui.");
        }
    } catch (error) {
        console.error("Error saving location:", error);
        handleError(error, "saveLocation");
    }
}

// Map functionality
let map = null;
let marker = null;
let selectedLocation = null;

function openMapPicker() {
    try {
        const modal = document.getElementById("mapModalBackdrop");
        if (!modal) return;
        
        modal.style.display = "flex";
        
        // Check if Leaflet is loaded, if not try to load it
        if (typeof L === 'undefined') {
            console.log('Leaflet not loaded, attempting to load...');
            loadLeafletFallback();
        } else {
            // Initialize map if Leaflet is available
            setTimeout(() => {
                initMap();
            }, 100);
        }
        
    } catch (error) {
        console.error("Error opening map picker:", error);
        showToast("Gagal membuka peta", "error");
    }
}

function loadLeafletFallback() {
    try {
        // Try to load Leaflet from alternative CDN
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
        script.onload = function() {
            console.log('Leaflet loaded from fallback CDN');
            setTimeout(() => {
                initMap();
            }, 100);
        };
        script.onerror = function() {
            console.error('Failed to load Leaflet from fallback CDN');
            showToast('Gagal memuat library peta. Coba refresh halaman.', 'error');
        };
        document.head.appendChild(script);
        
        // Also load CSS if not already loaded
        if (!document.querySelector('link[href*="leaflet"]')) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
            document.head.appendChild(link);
        }
    } catch (error) {
        console.error('Error loading Leaflet fallback:', error);
        showToast('Gagal memuat library peta', 'error');
    }
}

function closeMapPicker() {
    try {
        const modal = document.getElementById("mapModalBackdrop");
        if (modal) {
            modal.style.display = "none";
        }
        
        // Clear map if exists
        if (map) {
            map.remove();
            map = null;
            marker = null;
        }
        
    } catch (error) {
        console.error("Error closing map picker:", error);
    }
}

function initMap() {
    try {
        // Check if Leaflet is loaded
        if (typeof L === 'undefined') {
            console.error('Leaflet library not loaded');
            showToast('Library peta tidak ter-load. Coba refresh halaman.', 'error');
            return;
        }
        
        const mapContainer = document.getElementById("mapContainer");
        if (!mapContainer) {
            console.error('Map container not found');
            showToast('Container peta tidak ditemukan', 'error');
            return;
        }
        
        // Clear existing map if any
        if (map) {
            map.remove();
            map = null;
            marker = null;
        }
        
        // Default center: Bandar Lampung
        const defaultLat = -5.42917;
        const defaultLng = 105.26139;
        
        // Initialize map
        map = L.map('mapContainer', {
            center: [defaultLat, defaultLng],
            zoom: 13,
            zoomControl: true,
            attributionControl: true
        });
        
        // Add OpenStreetMap tiles with error handling
        const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19,
            errorTileUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        }).addTo(map);
        
        // Handle tile loading errors
        tileLayer.on('tileerror', function(error) {
            console.error('Tile loading error:', error);
        });
        
        // Add click handler
        map.on('click', function(e) {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            
            // Update marker
            if (marker) {
                marker.setLatLng([lat, lng]);
            } else {
                marker = L.marker([lat, lng]).addTo(map);
            }
            
            // Reverse geocode to get address
            reverseGeocode(lat, lng);
        });
        
        // Try to get current location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                function(position) {
                    try {
                        const lat = position.coords.latitude;
                        const lng = position.coords.longitude;
                        
                        console.log('Got user location:', lat, lng);
                        
                        map.setView([lat, lng], 15);
                        
                        if (marker) {
                            marker.setLatLng([lat, lng]);
                        } else {
                            marker = L.marker([lat, lng]).addTo(map);
                        }
                        
                        reverseGeocode(lat, lng);
                    } catch (error) {
                        console.error('Error processing geolocation:', error);
                        useDefaultLocation();
                    }
                },
                function(error) {
                    console.log('Geolocation error:', error.code, error.message);
                    
                    // Use default location on error
                    useDefaultLocation();
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 60000
                }
            );
        } else {
            console.log('Geolocation not supported, using default location');
            useDefaultLocation();
        }
        
        // Force map to update size
        setTimeout(() => {
            map.invalidateSize();
            
            // Hide loading indicator
            const loadingEl = document.getElementById('mapLoading');
            if (loadingEl) {
                loadingEl.style.display = 'none';
            }
        }, 100);
        
    } catch (error) {
        console.error("Error initializing map:", error);
        showToast("Gagal memuat peta: " + error.message, "error");
        
        // Hide loading indicator on error
        const loadingEl = document.getElementById('mapLoading');
        if (loadingEl) {
            loadingEl.style.display = 'none';
        }
    }
}

function reverseGeocode(lat, lng) {
    try {
        // Using Nominatim (OpenStreetMap geocoding service)
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
        
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'SupplyLink/1.0'
            }
        })
            .then(response => {
                clearTimeout(timeoutId);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (data && data.display_name) {
                    const address = data.display_name;
                    const searchInput = document.getElementById("mapSearchInput");
                    if (searchInput) {
                        searchInput.value = address;
                    }
                    
                    selectedLocation = {
                        lat: lat,
                        lng: lng,
                        address: address
                    };
                    
                    console.log('Reverse geocoded address:', address);
                } else {
                    console.log('No address found for coordinates');
                    // Set fallback address
                    selectedLocation = {
                        lat: lat,
                        lng: lng,
                        address: `Lokasi: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
                    };
                }
            })
            .catch(error => {
                clearTimeout(timeoutId);
                console.error('Reverse geocoding error:', error);
                
                // Set fallback address on error
                selectedLocation = {
                    lat: lat,
                    lng: lng,
                    address: `Lokasi: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
                };
            });
    } catch (error) {
        console.error("Error in reverse geocode:", error);
        
        // Set fallback address on error
        selectedLocation = {
            lat: lat,
            lng: lng,
            address: `Lokasi: ${lat.toFixed(6)}, ${lng.toFixed(6)}`
        };
    }
}

function searchLocation() {
    try {
        const searchInput = document.getElementById("mapSearchInput");
        if (!searchInput || !searchInput.value.trim()) return;
        
        if (!map) {
            showToast("Peta belum dimuat. Coba buka peta terlebih dahulu.", "error");
            return;
        }
        
        const query = searchInput.value.trim();
        
        // Show loading state
        searchInput.disabled = true;
        
        // Using Nominatim search with timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
        
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`, {
            signal: controller.signal,
            headers: {
                'User-Agent': 'SupplyLink/1.0'
            }
        })
            .then(response => {
                clearTimeout(timeoutId);
                searchInput.disabled = false;
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response.json();
            })
            .then(data => {
                if (data && data.length > 0) {
                    const result = data[0];
                    const lat = parseFloat(result.lat);
                    const lng = parseFloat(result.lon);
                    
                    console.log('Search result:', result.display_name, lat, lng);
                    
                    map.setView([lat, lng], 15);
                    
                    if (marker) {
                        marker.setLatLng([lat, lng]);
                    } else {
                        marker = L.marker([lat, lng]).addTo(map);
                    }
                    
                    selectedLocation = {
                        lat: lat,
                        lng: lng,
                        address: result.display_name
                    };
                    
                    showToast("Lokasi ditemukan", "success");
                } else {
                    showToast("Lokasi tidak ditemukan. Coba kata kunci lain.", "error");
                }
            })
            .catch(error => {
                clearTimeout(timeoutId);
                searchInput.disabled = false;
                
                console.error('Search error:', error);
                
                if (error.name === 'AbortError') {
                    showToast("Pencarian timeout. Coba lagi.", "error");
                } else {
                    showToast("Gagal mencari lokasi. Periksa koneksi internet.", "error");
                }
            });
    } catch (error) {
        console.error("Error searching location:", error);
        showToast("Gagal mencari lokasi", "error");
    }
}

function getCurrentLocation() {
    try {
        if (!navigator.geolocation) {
            showToast("Browser tidak mendukung geolocation. Menggunakan lokasi default.", "error");
            useDefaultLocation();
            return;
        }
        
        if (!map) {
            showToast("Peta belum dimuat. Coba buka peta terlebih dahulu.", "error");
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            function(position) {
                try {
                    const lat = position.coords.latitude;
                    const lng = position.coords.longitude;
                    
                    console.log('Got user location:', lat, lng);
                    
                    map.setView([lat, lng], 15);
                    
                    if (marker) {
                        marker.setLatLng([lat, lng]);
                    } else {
                        marker = L.marker([lat, lng]).addTo(map);
                    }
                    
                    reverseGeocode(lat, lng);
                    
                    showToast("Lokasi berhasil dideteksi", "success");
                } catch (error) {
                    console.error('Error processing geolocation:', error);
                    showToast("Gagal memproses lokasi. Menggunakan lokasi default.", "error");
                    useDefaultLocation();
                }
            },
            function(error) {
                console.log('Geolocation error:', error.code, error.message);
                
                // Show user-friendly error message
                let errorMessage = 'Gagal mendapatkan lokasi';
                switch(error.code) {
                    case error.PERMISSION_DENIED:
                        errorMessage = 'Izin lokasi ditolak. Menggunakan lokasi default.';
                        break;
                    case error.POSITION_UNAVAILABLE:
                        errorMessage = 'Lokasi tidak tersedia. Menggunakan lokasi default.';
                        break;
                    case error.TIMEOUT:
                        errorMessage = 'Timeout mendapatkan lokasi. Menggunakan lokasi default.';
                        break;
                }
                
                showToast(errorMessage, 'error');
                useDefaultLocation();
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000
            }
        );
    } catch (error) {
        console.error("Error getting current location:", error);
        showToast("Gagal mendapatkan lokasi. Menggunakan lokasi default.", "error");
        useDefaultLocation();
    }
}

function useDefaultLocation() {
    try {
        if (!map) return;
        
        // Default to Bandar Lampung
        const defaultLat = -5.42917;
        const defaultLng = 105.26139;
        
        map.setView([defaultLat, defaultLng], 13);
        
        if (marker) {
            marker.setLatLng([defaultLat, defaultLng]);
        } else {
            marker = L.marker([defaultLat, defaultLng]).addTo(map);
        }
        
        selectedLocation = {
            lat: defaultLat,
            lng: defaultLng,
            address: 'Bandar Lampung, Lampung, Indonesia'
        };
        
        const searchInput = document.getElementById("mapSearchInput");
        if (searchInput) {
            searchInput.value = 'Bandar Lampung, Lampung, Indonesia';
        }
        
        console.log('Using default location: Bandar Lampung');
    } catch (error) {
        console.error('Error using default location:', error);
    }
}

function confirmLocation() {
    try {
        if (!selectedLocation) {
            showToast("Pilih lokasi terlebih dahulu", "error");
            return;
        }
        
        // Update location input
        const locationInput = document.getElementById("locationInput");
        const bannerLocation = document.getElementById("bannerLocation");
        const profileLocation = document.getElementById("profileLocation");
        
        if (locationInput) locationInput.value = selectedLocation.address;
        if (bannerLocation) bannerLocation.textContent = selectedLocation.address;
        if (profileLocation) profileLocation.value = selectedLocation.address;
        
        // Update state
        state.location = selectedLocation.address;
        state.userLocation = {
            lat: selectedLocation.lat,
            lng: selectedLocation.lng,
            address: selectedLocation.address
        };
        
        closeMapPicker();
        showToast("Lokasi berhasil diperbarui", "success");
        
    } catch (error) {
        console.error("Error confirming location:", error);
        showToast("Gagal menyimpan lokasi", "error");
    }
}

// Calculate distance between two coordinates (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

// Update supplier distances based on user location
function updateSupplierDistances() {
    try {
        if (!state.userLocation) return;
        
        suppliers.forEach(supplier => {
            // Use actual supplier coordinates
            if (supplier.lat && supplier.lng) {
                const distance = calculateDistance(
                    state.userLocation.lat,
                    state.userLocation.lng,
                    supplier.lat,
                    supplier.lng
                );
                
                supplier.distance = Math.round(distance * 10) / 10; // Round to 1 decimal
            }
        });
        
        // Re-render suppliers if on recommendations page
        if (state.activePage === 'recommendations') {
            renderSuppliers();
        }
        
    } catch (error) {
        console.error("Error updating supplier distances:", error);
    }
}

// View supplier on map
function viewSupplierOnMap() {
    try {
        const supplier = state.selectedSupplier;
        if (!supplier || !supplier.lat || !supplier.lng) {
            showToast("Lokasi supplier tidak tersedia", "error");
            return;
        }
        
        // Close supplier modal
        closeModal();
        
        // Open map picker
        openMapPicker();
        
        // Set map to supplier location
        setTimeout(() => {
            if (map) {
                map.setView([supplier.lat, supplier.lng], 15);
                
                // Add supplier marker
                if (marker) {
                    marker.setLatLng([supplier.lat, supplier.lng]);
                } else {
                    marker = L.marker([supplier.lat, supplier.lng]).addTo(map);
                }
                
                // Add popup with supplier info
                marker.bindPopup(`
                    <div style="padding: 10px;">
                        <h4 style="margin: 0 0 5px 0;">${supplier.name}</h4>
                        <p style="margin: 0 0 5px 0; font-size: 12px;">${supplier.product}</p>
                        <p style="margin: 0; font-size: 12px;">📍 ${supplier.distance} km dari Anda</p>
                    </div>
                `).openPopup();
                
                // Update selected location
                selectedLocation = {
                    lat: supplier.lat,
                    lng: supplier.lng,
                    address: supplier.name
                };
            }
        }, 200);
        
    } catch (error) {
        console.error("Error viewing supplier on map:", error);
        showToast("Gagal menampilkan supplier di peta", "error");
    }
}

// View supplier on map by ID
function viewSupplierOnMapById(supplierId) {
    try {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (!supplier || !supplier.lat || !supplier.lng) {
            showToast("Lokasi supplier tidak tersedia", "error");
            return;
        }
        
        // Open map picker
        openMapPicker();
        
        // Set map to supplier location
        setTimeout(() => {
            if (map) {
                map.setView([supplier.lat, supplier.lng], 15);
                
                // Add supplier marker
                if (marker) {
                    marker.setLatLng([supplier.lat, supplier.lng]);
                } else {
                    marker = L.marker([supplier.lat, supplier.lng]).addTo(map);
                }
                
                // Add popup with supplier info
                marker.bindPopup(`
                    <div style="padding: 10px;">
                        <h4 style="margin: 0 0 5px 0;">${supplier.name}</h4>
                        <p style="margin: 0 0 5px 0; font-size: 12px;">${supplier.product}</p>
                        <p style="margin: 0; font-size: 12px;">📍 ${supplier.distance} km dari Anda</p>
                        <p style="margin: 5px 0 0 0; font-size: 12px;">⭐ ${supplier.rating} (${supplier.reviews} ulasan)</p>
                    </div>
                `).openPopup();
                
                // Update selected location
                selectedLocation = {
                    lat: supplier.lat,
                    lng: supplier.lng,
                    address: supplier.name
                };
            }
        }, 200);
        
    } catch (error) {
        console.error("Error viewing supplier on map by ID:", error);
        showToast("Gagal menampilkan supplier di peta", "error");
    }
}

// Supplier Registration Functions
async function submitSupplierRegistration(event) {
    event.preventDefault();
    try {
        const form = document.getElementById('supplierForm');
        if (!form) return;
        if (!currentUser.id || !supabaseClient) {
            openAuthModal();
            return;
        }
        if (!supabaseConfigured()) throw new Error("Konfigurasi Supabase belum tersedia.");

        const file = document.getElementById("supplierImage").files[0];
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!file || !allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
            showToast("Pilih foto JPEG, PNG, atau WebP dengan ukuran maksimal 5 MB.", "error");
            return;
        }

        const company = document.getElementById("supplierName").value.trim();
        const product = {
            supplier_id: currentUser.id,
            name: document.getElementById("supplierProduct").value.trim(),
            category: document.getElementById("supplierCategory").value,
            price: Number(document.getElementById("supplierPrice").value),
            unit: document.getElementById("supplierUnit").value,
            minimum_order: Number(document.getElementById("supplierMoq").value),
            shipping_cost: Number(document.getElementById("supplierShipping").value) || 0,
            description: document.getElementById("supplierDescription").value.trim(),
            location: document.getElementById("supplierLocation").value.trim()
        };
        const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
        const imagePath = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;
        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;

        const profileResult = await supabaseClient.from("profiles").update({
            business_name: company,
            role: "supplier"
        }).eq("id", currentUser.id);
        if (profileResult.error) throw profileResult.error;
        currentUser.role = "supplier";

        const uploadResult = await supabaseClient.storage
            .from("supplylink-product-images")
            .upload(imagePath, file, { contentType: file.type, upsert: false });
        if (uploadResult.error) throw uploadResult.error;

        const productResult = await supabaseClient.from("products").insert({
            ...product,
            image_path: imagePath,
            status: "pending"
        });
        if (productResult.error) {
            const cleanup = await supabaseClient.storage.from("supplylink-product-images").remove([imagePath]);
            if (cleanup.error) console.error("Could not remove unreferenced product image:", cleanup.error);
            throw productResult.error;
        }

        form.reset();
        showToast("Produk dikirim untuk ditinjau admin. Produk akan tampil setelah disetujui.", "success");
    } catch (error) {
        console.error("Error submitting supplier listing:", error);
        showToast(error.message || "Gagal mengirim produk.", "error");
    } finally {
        const button = document.querySelector('#supplierForm button[type="submit"]');
        if (button) button.disabled = false;
    }
}

// Supplier Map Picker
let supplierMap = null;
let supplierMarker = null;
let supplierSelectedLocation = null;

function openSupplierMapPicker() {
    try {
        // Create modal if not exists
        let modal = document.getElementById('supplierMapModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'supplierMapModal';
            modal.className = 'map-modal-backdrop';
            modal.style.display = 'none';
            modal.onclick = function(e) {
                if (e.target === modal) closeSupplierMapPicker();
            };
            
            modal.innerHTML = `
                <div class="map-modal" onclick="event.stopPropagation()">
                    <div class="map-modal-header">
                        <h3>Pilih Lokasi Usaha</h3>
                        <button class="modal-close" onclick="closeSupplierMapPicker()">✕</button>
                    </div>
                    <div class="map-search-container">
                        <input type="text" id="supplierMapSearchInput" placeholder="Cari alamat atau klik di peta...">
                        <button onclick="searchSupplierLocation()">🔍</button>
                    </div>
                    <div id="supplierMapContainer" style="height: 400px; width: 100%; position: relative;">
                        <div id="supplierMapLoading" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(255,255,255,0.9); padding: 20px; border-radius: 8px; text-align: center; z-index: 1000;">
                            <div style="font-size: 24px; margin-bottom: 10px;">🗺️</div>
                            <div>Memuat peta...</div>
                        </div>
                    </div>
                    <div class="map-modal-footer">
                        <button class="secondary-button" onclick="getSupplierCurrentLocation()">📍 Lokasi Saya</button>
                        <button class="primary-button" onclick="confirmSupplierLocation()">✓ Konfirmasi Lokasi</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        
        modal.style.display = 'flex';
        
        // Initialize map
        setTimeout(() => {
            initSupplierMap();
        }, 100);
        
    } catch (error) {
        console.error('Error opening supplier map picker:', error);
        showToast('Gagal membuka peta', 'error');
    }
}

function closeSupplierMapPicker() {
    try {
        const modal = document.getElementById('supplierMapModal');
        if (modal) {
            modal.style.display = 'none';
        }
        
        if (supplierMap) {
            supplierMap.remove();
            supplierMap = null;
            supplierMarker = null;
        }
    } catch (error) {
        console.error('Error closing supplier map picker:', error);
    }
}

function initSupplierMap() {
    try {
        if (typeof L === 'undefined') {
            showToast('Library peta tidak ter-load', 'error');
            return;
        }
        
        const mapContainer = document.getElementById('supplierMapContainer');
        if (!mapContainer) return;
        
        if (supplierMap) {
            supplierMap.remove();
            supplierMap = null;
            supplierMarker = null;
        }
        
        const defaultLat = -5.42917;
        const defaultLng = 105.26139;
        
        supplierMap = L.map('supplierMapContainer', {
            center: [defaultLat, defaultLng],
            zoom: 13,
            zoomControl: true,
            attributionControl: true
        });
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(supplierMap);
        
        supplierMap.on('click', function(e) {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            
            if (supplierMarker) {
                supplierMarker.setLatLng([lat, lng]);
            } else {
                supplierMarker = L.marker([lat, lng]).addTo(supplierMap);
            }
            
            reverseGeocodeSupplier(lat, lng);
        });
        
        setTimeout(() => {
            supplierMap.invalidateSize();
            const loadingEl = document.getElementById('supplierMapLoading');
            if (loadingEl) loadingEl.style.display = 'none';
        }, 100);
        
    } catch (error) {
        console.error('Error initializing supplier map:', error);
        showToast('Gagal memuat peta', 'error');
    }
}

function reverseGeocodeSupplier(lat, lng) {
    try {
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`)
            .then(response => response.json())
            .then(data => {
                if (data && data.display_name) {
                    const searchInput = document.getElementById('supplierMapSearchInput');
                    if (searchInput) {
                        searchInput.value = data.display_name;
                    }
                    
                    supplierSelectedLocation = {
                        lat: lat,
                        lng: lng,
                        address: data.display_name
                    };
                }
            })
            .catch(error => {
                console.error('Reverse geocoding error:', error);
            });
    } catch (error) {
        console.error('Error in reverse geocode supplier:', error);
    }
}

function searchSupplierLocation() {
    try {
        const searchInput = document.getElementById('supplierMapSearchInput');
        if (!searchInput || !searchInput.value.trim()) return;
        
        const query = searchInput.value.trim();
        
        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`)
            .then(response => response.json())
            .then(data => {
                if (data && data.length > 0) {
                    const result = data[0];
                    const lat = parseFloat(result.lat);
                    const lng = parseFloat(result.lon);
                    
                    supplierMap.setView([lat, lng], 15);
                    
                    if (supplierMarker) {
                        supplierMarker.setLatLng([lat, lng]);
                    } else {
                        supplierMarker = L.marker([lat, lng]).addTo(supplierMap);
                    }
                    
                    supplierSelectedLocation = {
                        lat: lat,
                        lng: lng,
                        address: result.display_name
                    };
                } else {
                    showToast('Lokasi tidak ditemukan', 'error');
                }
            })
            .catch(error => {
                console.error('Search error:', error);
                showToast('Gagal mencari lokasi', 'error');
            });
    } catch (error) {
        console.error('Error searching supplier location:', error);
    }
}

function getSupplierCurrentLocation() {
    try {
        if (!navigator.geolocation) {
            showToast('Browser tidak mendukung geolocation', 'error');
            return;
        }
        
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                supplierMap.setView([lat, lng], 15);
                
                if (supplierMarker) {
                    supplierMarker.setLatLng([lat, lng]);
                } else {
                    supplierMarker = L.marker([lat, lng]).addTo(supplierMap);
                }
                
                reverseGeocodeSupplier(lat, lng);
                showToast('Lokasi berhasil dideteksi', 'success');
            },
            function(error) {
                console.error('Geolocation error:', error);
                showToast('Gagal mendapatkan lokasi', 'error');
            }
        );
    } catch (error) {
        console.error('Error getting supplier current location:', error);
    }
}

function confirmSupplierLocation() {
    try {
        if (!supplierSelectedLocation) {
            showToast('Pilih lokasi terlebih dahulu', 'error');
            return;
        }
        
        const locationInput = document.getElementById('supplierLocation');
        if (locationInput) {
            locationInput.value = supplierSelectedLocation.address;
        }
        
        closeSupplierMapPicker();
        showToast('Lokasi berhasil dipilih', 'success');
        
    } catch (error) {
        console.error('Error confirming supplier location:', error);
    }
}

// Filter panel functions
function toggleFilterPanel() {
    try {
        const panel = document.getElementById("filterPanel");
        if (panel) {
            panel.style.display = panel.style.display === "none" ? "block" : "none";
        }
    } catch (error) {
        console.error("Error toggling filter panel:", error);
    }
}

function applyAdvancedFilters() {
    try {
        const minPrice = parseInt(document.getElementById("minPrice")?.value) || 0;
        const maxPrice = parseInt(document.getElementById("maxPrice")?.value) || Infinity;
        const minRating = parseFloat(document.getElementById("minRating")?.value) || 0;
        const maxDistance = parseInt(document.getElementById("maxDistance")?.value) || Infinity;
        const verifiedOnly = document.getElementById("verifiedOnly")?.checked || false;
        
        state.filters = {
            minPrice,
            maxPrice,
            minRating,
            maxDistance,
            verifiedOnly
        };
        
        state.currentPage = 1; // Reset to first page
        renderSuppliers();
        
        // Only show toast if called manually (not from real-time filter)
        if (!window.isRealTimeFilter) {
            showToast("Filter diterapkan", "success");
        }
    } catch (error) {
        console.error("Error applying filters:", error);
        showToast("Gagal menerapkan filter", "error");
    }
}

function resetFilters() {
    try {
        const minPrice = document.getElementById("minPrice");
        const maxPrice = document.getElementById("maxPrice");
        const minRating = document.getElementById("minRating");
        const maxDistance = document.getElementById("maxDistance");
        const verifiedOnly = document.getElementById("verifiedOnly");
        
        if (minPrice) minPrice.value = "";
        if (maxPrice) maxPrice.value = "";
        if (minRating) minRating.value = "0";
        if (maxDistance) maxDistance.value = "";
        if (verifiedOnly) verifiedOnly.checked = false;
        
        state.filters = {
            minPrice: 0,
            maxPrice: Infinity,
            minRating: 0,
            maxDistance: Infinity,
            verifiedOnly: false
        };
        
        state.currentPage = 1;
        renderSuppliers();
        showToast("Filter direset", "info");
    } catch (error) {
        console.error("Error resetting filters:", error);
        showToast("Gagal mereset filter", "error");
    }
}

// Sort functions
function updateSort() {
    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
        state.sortBy = sortSelect.value;
        state.currentPage = 1;
        renderSuppliers();
    }
}

let deferredInstallPrompt = null;

function initPwa() {
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("./service-worker.js")
            .catch(error => console.error("SupplyLink service worker registration failed:", error));
    }

    const installButton = document.getElementById("installAppBtn");
    if (!installButton) return;

    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredInstallPrompt = event;
        installButton.hidden = false;
    });

    installButton.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;

        try {
            await deferredInstallPrompt.prompt();
            const { outcome } = await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            installButton.hidden = true;

            if (outcome === "accepted") {
                showToast("SupplyLink berhasil dipasang.", "success");
            }
        } catch (error) {
            console.error("SupplyLink installation prompt failed:", error);
            deferredInstallPrompt = null;
            installButton.hidden = true;
            showToast("SupplyLink tidak dapat dipasang. Coba dari menu browser.", "error");
        }
    });

    window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        installButton.hidden = true;
        showToast("SupplyLink sudah terpasang.", "success");
    });
}

// Event listeners
function initEventListeners() {
    try {
        // Navigation
        document.querySelectorAll(".nav-item").forEach(item => {
            if (item) {
                item.addEventListener("click", () => {
                    navigateTo(item.dataset.page);
                    if (state.mobileMenu) toggleMobileMenu();
                });
            }
        });
        
        // Search
        const globalSearch = document.getElementById("globalSearch");
        if (globalSearch) {
            globalSearch.addEventListener("input", () => {
                if (state.activePage === "recommendations") {
                    renderSuppliers();
                }
            });
        }
        
        // Category
        const categorySelect = document.getElementById("categorySelect");
        if (categorySelect) {
            categorySelect.addEventListener("change", () => {
                if (state.activePage === "recommendations") {
                    renderSuppliers();
                }
            });
        }
        
        // Quantity
        const quantityInput = document.getElementById("quantityInput");
        if (quantityInput) {
            quantityInput.addEventListener("input", debounce(() => {
                if (state.activePage === "recommendations") {
                    state.currentPage = 1;
                    renderSuppliers();
                }
            }, 300));
        }
        
        // Sort
        const sortSelect = document.getElementById("sortSelect");
        if (sortSelect) {
            sortSelect.addEventListener("change", updateSort);
        }
        
        // Filter inputs - real-time filtering
        const filterInputs = ["minPrice", "maxPrice", "minRating", "maxDistance", "verifiedOnly"];
        filterInputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener("change", debounce(() => {
                    window.isRealTimeFilter = true;
                    applyAdvancedFilters();
                    window.isRealTimeFilter = false;
                }, 500));
            }
        });
        
        // Location
        const locationInput = document.getElementById("locationInput");
        if (locationInput) {
            locationInput.addEventListener("change", (e) => {
                state.location = e.target.value;
                const bannerLocation = document.getElementById("bannerLocation");
                if (bannerLocation) {
                    bannerLocation.textContent = e.target.value;
                }
            });
        }
        
        // Map picker button
        const mapPickerBtn = document.querySelector(".map-picker-btn");
        if (mapPickerBtn) {
            mapPickerBtn.addEventListener("click", openMapPicker);
        }
        
        // Map search input
        const mapSearchInput = document.getElementById("mapSearchInput");
        if (mapSearchInput) {
            mapSearchInput.addEventListener("keypress", (e) => {
                if (e.key === "Enter") {
                    searchLocation();
                }
            });
        }
        
        // Supplier map search input
        const supplierMapSearchInput = document.getElementById("supplierMapSearchInput");
        if (supplierMapSearchInput) {
            supplierMapSearchInput.addEventListener("keypress", (e) => {
                if (e.key === "Enter") {
                    searchSupplierLocation();
                }
            });
        }
        
        // Supplier form validation
        const supplierForm = document.getElementById("supplierForm");
        if (supplierForm) {
            supplierForm.addEventListener("submit", submitSupplierRegistration);
        }

        const authForm = document.getElementById("authForm");
        if (authForm) authForm.addEventListener("submit", submitAuthForm);
        
        // Chat search
        const chatSearch = document.getElementById("chatSearch");
        if (chatSearch) {
            chatSearch.addEventListener("input", debounce((e) => {
                state.chatSearchQuery = e.target.value;
                updateConversationList();
            }, 300));
        }
        
        // Close notification dropdown when clicking outside
        document.addEventListener("click", (e) => {
            try {
                const notificationContainer = document.querySelector(".notification-container");
                const dropdown = document.getElementById("notificationDropdown");
                
                if (notificationContainer && dropdown && !notificationContainer.contains(e.target)) {
                    dropdown.style.display = "none";
                }
                
                // Close emoji picker when clicking outside
                const emojiPicker = document.getElementById("emojiPicker");
                const chatInputArea = document.querySelector(".chat-input-area");
                if (emojiPicker && chatInputArea && !chatInputArea.contains(e.target)) {
                    emojiPicker.style.display = "none";
                }
            } catch (error) {
                console.error("Error in click handler:", error);
            }
        });
        
    } catch (error) {
        console.error("Error initializing event listeners:", error);
        handleError(error, "initEventListeners");
    }
}

// Initialize
function init() {
    try {
        initPwa();

        // Load settings from localStorage
        const savedSettings = localStorage.getItem("settings");
        if (savedSettings) {
            state.settings = { ...state.settings, ...JSON.parse(savedSettings) };
        }
        
        // Load user profile from localStorage
        const savedProfile = localStorage.getItem("userProfile");
        if (savedProfile) {
            state.userProfile = { ...state.userProfile, ...JSON.parse(savedProfile) };
            currentUser.name = `${state.userProfile.name} / ${state.userProfile.businessName}`;
        }
        
        // Load favorites from localStorage
        const savedFavorites = localStorage.getItem("favorites");
        if (savedFavorites) {
            state.favorites = JSON.parse(savedFavorites);
        }
        
        // Load reviews from localStorage
        const savedReviews = localStorage.getItem("reviews");
        if (savedReviews) {
            state.reviews = JSON.parse(savedReviews);
        }
        
        // Load orders from localStorage
        const savedOrders = localStorage.getItem("orders");
        if (savedOrders) {
            state.orders = JSON.parse(savedOrders);
        }
        
        // Load compare suppliers from localStorage
        const savedCompareSuppliers = localStorage.getItem("compareSuppliers");
        if (savedCompareSuppliers) {
            state.compareSuppliers = JSON.parse(savedCompareSuppliers);
        }
        
        // Initialize components safely
        try {
            initConversations();
        } catch (error) {
            console.error("Error initializing conversations:", error);
        }
        
        try {
            initNotifications();
        } catch (error) {
            console.error("Error initializing notifications:", error);
        }
        
        try {
            initDarkMode();
        } catch (error) {
            console.error("Error initializing dark mode:", error);
        }
        
        try {
            initEventListeners();
        } catch (error) {
            console.error("Error initializing event listeners:", error);
        }

        updateAuthUI();
        initSupabase().catch(error => {
            supabaseInitError = error;
            console.error("Supabase initialization failed:", error);
            showToast(getSupabaseErrorMessage(error), "error");
        });
        
        try {
            updateNotificationBadge();
        } catch (error) {
            console.error("Error updating notification badge:", error);
        }
        
        try {
            updateCompareButton();
        } catch (error) {
            console.error("Error updating compare button:", error);
        }
        
        try {
            updateSupplierDistances();
        } catch (error) {
            console.error("Error updating supplier distances:", error);
        }
        
        try {
            navigateTo("home");
        } catch (error) {
            console.error("Error navigating to home:", error);
        }
        
        // Render profile if on profile page
        if (state.activePage === "profile") {
            try {
                renderProfile();
            } catch (error) {
                console.error("Error rendering profile:", error);
            }
        }
        
    } catch (error) {
        console.error("Critical error in init:", error);
        handleError(error, "init");
    }
}

// Start app
document.addEventListener("DOMContentLoaded", init);
