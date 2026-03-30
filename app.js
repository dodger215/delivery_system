/**
 * Delivery Services Prototype - Core Logic
 * Emulates data flow across 4 portals using localStorage.
 */

// --- STATE MANAGEMENT ---
const DB_KEY = 'delivery_app_db_v2'; // Bumped version to flush old cache
let db = {};

const categoriesList = ['Grocery', 'Bakery', 'Organic', 'Snacks'];
const generatedProducts = Array.from({length: 150}, (_, i) => ({
    id: 'p' + (i + 1),
    vendorId: 'v1',
    name: 'Premium Item ' + (i + 1),
    price: +(Math.random() * 20 + 2).toFixed(2),
    category: categoriesList[Math.floor(Math.random() * categoriesList.length)],
    inStock: Math.random() > 0.15,
    imageUrl: `https://loremflickr.com/400/600/food,grocery?lock=${i + 20}`
}));

// Initial mock data
const initialDb = {
    users: {
        customer: { id: 'c1', name: 'John Doe', address: '123 Main St', payment: '•••• 4242' },
        vendor: { id: 'v1', name: 'Urban Grocery', balance: 450.00, open: true },
        courier: { id: 'd1', name: 'Mike (Driver)', online: false, earnings: 124.50 },
        admin: { id: 'a1', name: 'System Admin', commissionRate: 15 }
    },
    products: generatedProducts,
    cart: [], // current customer cart
    orders: [
        // Example structure: { id: 'o1', customerId: 'c1', vendorId: 'v1', status: 'pending', items: [], total: 10 }
    ],
    currentRole: null, // customer | vendor | courier | admin
    currentView: 'home',
};

// --- DB HELPERS ---
function initDB() {
    const stored = localStorage.getItem(DB_KEY);
    if (!stored) {
        db = JSON.parse(JSON.stringify(initialDb));
        saveDB();
    } else {
        db = JSON.parse(stored);
        // Migration to inject 150 items with images if existing local DB is old
        if (!db.products[0]?.imageUrl || db.products.length < 150) {
            db.products = generatedProducts;
            saveDB();
        }
    }
}

function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// --- UI UTILS ---
const ui = {
    showAlert: (title, message) => {
        const popup = document.getElementById('alert-popup');
        document.getElementById('alert-title').innerText = title;
        document.getElementById('alert-message').innerText = message;
        
        popup.classList.add('alert-active');
        setTimeout(() => {
            ui.closeAlert();
        }, 4000); // auto close
    },
    closeAlert: () => {
        document.getElementById('alert-popup').classList.remove('alert-active');
    },
    showLoader: () => {
        const l = document.getElementById('page-loader');
        if(l) {
            l.classList.remove('opacity-0', 'pointer-events-none');
            l.classList.add('opacity-100', 'pointer-events-auto');
        }
    },
    hideLoader: () => {
        const l = document.getElementById('page-loader');
        if(l) {
            l.classList.remove('opacity-100', 'pointer-events-auto');
            l.classList.add('opacity-0', 'pointer-events-none');
        }
    },
    showBottomSheet: (htmlContent) => {
        document.getElementById('bottom-sheet-content').innerHTML = htmlContent;
        document.getElementById('bottom-sheet-overlay').classList.add('overlay-active');
        document.getElementById('bottom-sheet').classList.add('bottom-sheet-active');
    },
    closeBottomSheet: () => {
        document.getElementById('bottom-sheet-overlay').classList.remove('overlay-active');
        document.getElementById('bottom-sheet').classList.remove('bottom-sheet-active');
    },
    setHeader: (title, showBack = true) => {
        document.getElementById('header-title').innerText = title;
        document.getElementById('back-btn').style.display = showBack ? 'block' : 'none';
    }
};

// --- ROUTING ---
function switchRole(role) {
    db.currentRole = role;
    saveDB();
    
    document.getElementById('view-selector').classList.add('hidden');
    document.getElementById('app-header').classList.remove('hidden');
    document.getElementById('bottom-nav').classList.remove('hidden');
    document.getElementById('view-container').classList.remove('hidden');
    
    // Hide all view containers
    ['customer-views', 'vendor-views', 'courier-views', 'admin-views'].forEach(id => {
        document.getElementById(id).classList.add('hidden');
    });
    
    document.getElementById(`${role}-views`).classList.remove('hidden');
    document.getElementById(`${role}-views`).style.display = 'flex';

    renderNav(role);
    renderRoleHome(role);
}

function goBack() {
    renderRoleHome(db.currentRole, db.previousView || 'home');
}

function renderNav(role, currentView = 'home') {
    const navContainer = document.getElementById('nav-container');
    const bottomNav = document.getElementById('bottom-nav');
    
    if (role === 'customer' && currentView === 'cart') {
        bottomNav.style.display = 'none';
        return;
    } else {
        bottomNav.style.display = 'flex';
    }

    let items = [];
    let extraHTML = '';
    
    if (role === 'customer') {
        items = [
            { icon: 'ph-house', label: 'Home', view: 'home' },
            { icon: 'ph-magnifying-glass', label: 'Search', view: 'search' },
            { icon: 'ph-heart', label: 'Saved', view: 'saved' },
            { icon: 'ph-bell', label: 'Alerts', view: 'orders' }
        ];
        
        const cartCount = db.cart.reduce((sum, item) => sum + item.qty, 0);
        const badgeHTML = cartCount > 0 ? `<div class="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">${cartCount}</div>` : '';
        extraHTML = `
            <button onclick="renderRoleHome('${role}', 'cart')" class="w-[52px] h-[52px] shrink-0 bg-white/60 backdrop-blur-xl border border-white/40 rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex items-center justify-center relative cursor-pointer hover:bg-white transition-all">
                <i class="ph ph-shopping-cart text-2xl text-black"></i>
                ${badgeHTML}
            </button>
        `;
    } else if (role === 'vendor') {
        items = [
            { icon: 'ph-kanban', label: 'Orders', view: 'home' },
            { icon: 'ph-package', label: 'Menu', view: 'inventory' },
            { icon: 'ph-chart-bar', label: 'Stats', view: 'stats' }
        ];
    } else if (role === 'courier') {
        items = [
            { icon: 'ph-map-pin', label: 'Tasks', view: 'home' },
            { icon: 'ph-wallet', label: 'Earnings', view: 'earnings' }
        ];
    } else if (role === 'admin') {
        items = [
            { icon: 'ph-gauge', label: 'System', view: 'home' },
            { icon: 'ph-users', label: 'Users', view: 'users' },
            { icon: 'ph-sliders-horizontal', label: 'Settings', view: 'settings' }
        ];
    }

    const pillHTML = `
        <div class="flex-1 h-[52px] bg-white/60 backdrop-blur-xl border border-white/40 rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex items-center justify-around px-2 relative transition-all">
            ${items.map(item => {
                const isActive = item.view === currentView;
                if (isActive) {
                    return `
                        <button onclick="renderRoleHome('${role}', '${item.view}')" class="flex flex-1 max-w-fit items-center gap-2 px-4 h-10 bg-black text-white rounded-full transition-all duration-300 translate-y-0 opacity-100">
                            <i class="ph ${item.icon} text-xl fill-white"></i>
                            <span class="text-xs font-semibold whitespace-nowrap overflow-hidden hidden sm:block md:block lg:block min-[350px]:block">${item.label}</span>
                        </button>
                    `;
                } else {
                    return `
                        <button onclick="renderRoleHome('${role}', '${item.view}')" class="flex flex-1 max-w-fit items-center justify-center w-10 h-10 text-gray-500 hover:text-black transition-all">
                            <i class="ph ${item.icon} text-2xl"></i>
                        </button>
                    `;
                }
            }).join('')}
        </div>
    `;

    navContainer.innerHTML = pillHTML + extraHTML;
}
function renderRoleHome(role, view = 'home') {
    ui.showLoader();
    
    // Simulate loading delay for page transition effect
    setTimeout(() => {
        if (db.currentView !== view) {
            if (view !== 'cart') db.previousView = db.currentView;
            else if (!db.previousView) db.previousView = 'home';
        }
        db.currentRole = role;
        db.currentView = view;
        renderNav(role, view);
        
        if (role === 'customer') {
            renderCustomerView(view);
        } else if (role === 'vendor') {
            renderVendorView(view);
        } else if (role === 'courier') {
            renderCourierView(view);
        } else if (role === 'admin') {
            renderAdminView(view);
        }
        
        ui.hideLoader();
    }, 450);
}

// --- CUSTOMER LOGIC ---
function renderCustomerView(view) {
    const container = document.getElementById('customer-views');
    if (view === 'home') {
        ui.setHeader('GLIDE', false);
        
        const categories = ['All', 'Grocery', 'Bakery', 'Organic', 'Snacks'];
        const catHTML = categories.map((c, i) => `
            <button class="px-5 py-2 rounded-2xl font-semibold text-sm whitespace-nowrap transition-colors ${i === 0 ? 'bg-black text-white' : 'bg-[#e5e7eb] text-gray-700 hover:bg-gray-300'}">${c}</button>
        `).join('');

        let productsHTML = db.products.map((p, index) => {
            const hClass = (index % 3 === 0) ? 'aspect-video' : (index % 2 === 0) ? 'aspect-[3/4]' : 'aspect-square';
            return `
            <div class="relative bg-gray-200 rounded-3xl overflow-hidden mb-4 break-inside-avoid border border-black/5 group cursor-pointer transition-transform hover:scale-[1.02]">
                <div class="w-full ${hClass} bg-[#d1d5db] relative flex flex-col justify-end">
                    <img src="${p.imageUrl}" alt="${p.name}" class="absolute inset-0 w-full h-full object-cover" loading="lazy">
                    <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-4 pt-16 z-10">
                        <p class="text-white font-bold leading-tight drop-shadow-sm text-[15px]">${p.name}</p>
                        <p class="text-white/90 font-bold text-sm mt-0.5">$${p.price.toFixed(2)}</p>
                    </div>
                </div>
                ${p.inStock ? 
                    `<button onclick="addToCart('${p.id}'); event.stopPropagation();" class="absolute top-3 right-3 w-9 h-9 bg-white/80 backdrop-blur-md rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.1)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-20 hover:bg-white"><i class="ph ph-plus text-black font-bold"></i></button>` 
                    : ``
                }
            </div>
        `;
        }).join('');

        container.innerHTML = `
            <div class="flex-1 bg-white h-full overflow-y-auto no-scrollbar pb-32 pt-2 relative">
                <div class="px-4 pb-4 sticky top-0 bg-white/80 backdrop-blur-xl z-10 block">
                    <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
                        ${catHTML}
                    </div>
                </div>
                <div class="columns-2 gap-4 px-4 mt-2">
                    ${productsHTML}
                </div>
            </div>
        `;
    } else if (view === 'saved') {
        ui.setHeader('Saved Items', false);
        const savedProducts = db.products.filter((_, i) => i % 15 === 0);
        
        if (savedProducts.length === 0) {
            container.innerHTML = `<div class="p-8 text-center text-gray-500 mt-20"><i class="ph ph-heart text-6xl mb-4"></i><p>No saved items.</p></div>`;
            return;
        }

        let savedHTML = savedProducts.map(p => `
            <div class="flex justify-between items-center py-4 border-b border-gray-100 flex-wrap relative">
                <div class="flex gap-4 items-center w-full">
                    <img src="${p.imageUrl}" class="w-16 h-16 rounded-2xl object-cover shadow-sm">
                    <div class="flex-1">
                        <p class="font-bold text-[15px] text-gray-800 leading-tight">${p.name}</p>
                        <p class="text-sm text-gray-500 font-semibold mt-0.5">$${p.price.toFixed(2)}</p>
                    </div>
                    ${p.inStock ? 
                        `<button onclick="addToCart('${p.id}')" class="w-10 h-10 border-2 border-black rounded-full flex items-center justify-center hover:bg-black hover:text-white transition shadow-sm"><i class="ph ph-plus font-bold"></i></button>` 
                        : `<span class="text-[10px] uppercase font-bold text-gray-400 border border-gray-200 px-2 py-1 rounded">Out of Stock</span>`
                    }
                </div>
            </div>
        `).join('');

        container.innerHTML = `
            <div class="flex-1 bg-white h-full overflow-y-auto no-scrollbar pb-32">
                <div class="p-4 px-6 mt-2">
                    ${savedHTML}
                </div>
            </div>
        `;
    } else if (view === 'cart') {
        ui.setHeader('Your Cart', true);
        const cartTotal = db.cart.reduce((sum, item) => {
            const product = db.products.find(p => p.id === item.id);
            return sum + (product.price * item.qty);
        }, 0);

        if (db.cart.length === 0) {
            container.innerHTML = `<div class="p-8 text-center text-gray-500 mt-20"><i class="ph ph-shopping-bag text-6xl mb-4"></i><p>Cart is empty.</p></div>`;
            return;
        }

        let cartHTML = db.cart.map(item => {
            const p = db.products.find(p => p.id === item.id);
            return `
            <div class="flex justify-between items-center py-4 border-b border-black">
                <div class="flex gap-4 items-center">
                    <span class="font-bold border border-black w-8 h-8 flex items-center justify-center">${item.qty}x</span>
                    <span class="font-semibold">${p.name}</span>
                </div>
                <span class="font-bold">$${(p.price * item.qty).toFixed(2)}</span>
            </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="p-4 flex-1 flex flex-col h-[70vh] bg-white">
                <div class="flex-1">
                    ${cartHTML}
                    <div class="flex justify-between items-center py-4 mt-6">
                        <span class="font-bold uppercase text-gray-500">Subtotal</span>
                        <span class="font-bold">$${cartTotal.toFixed(2)}</span>
                    </div>
                </div>
                <button onclick="placeOrder()" class="w-full bg-black text-white p-4 font-bold uppercase tracking-widest mt-auto">Checkout - $${(cartTotal + 2.5).toFixed(2)}</button>
            </div>
        `;
    } else if (view === 'orders') {
        ui.setHeader('Active Orders', false);
        const customerOrders = db.orders.filter(o => o.customerId === db.users.customer.id);
        
        if (customerOrders.length === 0) {
            container.innerHTML = `<div class="p-8 text-center text-gray-500 mt-20"><p>No orders yet.</p></div>`;
            return;
        }

        let orderHTML = customerOrders.reverse().map(o => `
            <div class="border border-black p-4 mb-4 select-none cursor-pointer hover:bg-gray-50 transition" onclick="showOrderTracking('${o.id}')">
                <div class="flex justify-between mb-2">
                    <span class="font-bold">#${o.id.substring(0,6).toUpperCase()}</span>
                    <span class="uppercase text-xs font-bold border border-black px-2 py-1">${o.status}</span>
                </div>
                <p class="text-sm text-gray-600 mb-2">${o.items.length} items total</p>
                <button class="text-xs uppercase font-bold border-b border-black pb-0.5">Track Order</button>
            </div>
        `).join('');

        container.innerHTML = `<div class="p-4">${orderHTML}</div>`;
    } else if (view === 'search') {
        ui.setHeader('Search', false);
        container.innerHTML = `
            <div class="p-4 bg-white h-full flex flex-col">
                <input type="text" id="search-input" onkeyup="searchProducts(this.value)" placeholder="SEARCH PRODUCTS..." class="w-full border-2 border-black p-4 font-bold uppercase mb-4 focus:ring-0">
                <div id="search-results" class="flex-1 overflow-y-auto no-scrollbar">
                    <p class="text-sm text-gray-400 font-bold uppercase tracking-wide mt-4">Start typing to search...</p>
                </div>
            </div>
        `;
    }
}

function searchProducts(query) {
    const resultsContainer = document.getElementById('search-results');
    if (!query.trim()) {
        resultsContainer.innerHTML = '<p class="text-sm text-gray-400 font-bold uppercase tracking-wide mt-4">Start typing to search...</p>';
        return;
    }
    const lowerQuery = query.toLowerCase();
    const filtered = db.products.filter(p => p.name.toLowerCase().includes(lowerQuery) || p.category.toLowerCase().includes(lowerQuery));
    
    if (filtered.length === 0) {
        resultsContainer.innerHTML = '<p class="text-sm text-gray-400 font-bold uppercase tracking-wide mt-4">No results found.</p>';
        return;
    }

    resultsContainer.innerHTML = filtered.map(p => `
        <div class="flex justify-between items-center py-4 border-b border-gray-100">
            <div>
                <p class="font-semibold">${p.name}</p>
                <p class="text-sm text-gray-500">$${p.price.toFixed(2)}</p>
            </div>
            ${p.inStock ? 
                `<button onclick="addToCart('${p.id}')" class="w-10 h-10 border border-black rounded-full flex items-center justify-center hover:bg-black hover:text-white transition"><i class="ph ph-plus"></i></button>` 
                : `<span class="text-xs uppercase font-bold text-gray-400">Out of Stock</span>`
            }
        </div>
    `).join('');
}

function addToCart(productId) {
    const existing = db.cart.find(item => item.id === productId);
    if (existing) {
        existing.qty++;
    } else {
        db.cart.push({ id: productId, qty: 1 });
    }
    saveDB();
    if (db.currentRole === 'customer') renderNav(db.currentRole, db.currentView);
    ui.showAlert('Added to Cart', 'Item added to your basket');
}

function placeOrder() {
    const orderId = 'ORD-' + Math.floor(Math.random() * 90000 + 10000);
    db.orders.push({
        id: orderId,
        customerId: db.users.customer.id,
        vendorId: 'v1',
        status: 'pending', // pending, preparing, ready, en_route, delivered
        items: [...db.cart],
        timestamp: new Date().toISOString()
    });
    db.cart = []; // clear cart
    saveDB();
    ui.showAlert('Order Placed!', `Order ${orderId} sent to shop.`);
    renderRoleHome('customer', 'orders');
}

function showOrderTracking(orderId) {
    const order = db.orders.find(o => o.id === orderId);
    let mapHTML = `
        <div class="relative w-full h-[50vh] bg-map-pattern flex items-center justify-center border-b-2 border-black">
            <div class="relative">
                <div class="absolute inset-0 map-marker-pulse rounded-full"></div>
                <!-- Marker -->
                <div class="w-8 h-8 bg-black rounded-full flex items-center justify-center z-10 relative text-white border-2 border-white shadow-lg">
                    <i class="ph ph-scooter"></i>
                </div>
            </div>
            <div class="absolute bottom-4 left-4 right-4 bg-white border-2 border-black p-3 shadow-lg flex items-center gap-3">
               <div class="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center"><i class="ph ph-user text-xl"></i></div>
               <div>
                 <p class="text-sm font-bold m-0 leading-tight">Mike (Driver)</p>
                 <p class="text-xs text-gray-500 m-0">ETA: 5 mins • 1.2km</p>
               </div>
               <button class="ml-auto p-2"><i class="ph ph-chat-circle-dots text-xl"></i></button>
            </div>
        </div>
        <div class="p-6 bg-white">
            <h3 class="font-bold text-lg mb-4 uppercase tracking-wider">Status: ${order.status}</h3>
            <div class="h-1 bg-gray-200 w-full mb-6 relative">
                <div class="absolute inset-y-0 left-0 bg-black transition-all" style="width: ${order.status === 'en_route' ? '70%' : order.status === 'delivered' ? '100%' : '30%'}"></div>
            </div>
            <button onclick="ui.closeBottomSheet()" class="w-full border-2 border-black p-3 font-bold uppercase transition hover:bg-black hover:text-white">Close view</button>
        </div>
    `;
    ui.showBottomSheet(mapHTML);
}


// --- VENDOR LOGIC ---
function renderVendorView(view) {
    const container = document.getElementById('vendor-views');
    if (view === 'home') {
        ui.setHeader('Incoming Orders', false);
        const vendorOrders = db.orders.filter(o => o.vendorId === db.users.vendor.id && o.status !== 'delivered');
        
        if (vendorOrders.length === 0) {
            container.innerHTML = `<div class="p-8 text-center text-gray-500 mt-20"><i class="ph ph-check-circle text-6xl mb-4"></i><p>All caught up!</p></div>`;
            return;
        }

        let orderHTML = vendorOrders.reverse().map(o => `
            <div class="border-2 border-black p-4 mb-4 bg-white uppercase">
                <div class="flex justify-between mb-4 border-b border-black pb-2">
                    <span class="font-bold text-xl">#${o.id.substring(4,9)}</span>
                    <span class="font-bold ${o.status === 'pending' ? 'animate-pulse' : ''}">${o.status}</span>
                </div>
                <div class="mb-4 text-sm font-bold text-gray-700">
                    ${o.items.map(item => `${item.qty}x ${db.products.find(p=>p.id===item.id)?.name || 'Item'}`).join('<br>')}
                </div>
                <div class="flex gap-2">
                    ${o.status === 'pending' ? 
                        `<button onclick="updateOrderStatus('${o.id}', 'preparing')" class="flex-1 bg-black text-white p-3 font-bold text-xs uppercase tracking-widest">Accept & Prep</button>` : ''}
                    ${o.status === 'preparing' ? 
                        `<button onclick="updateOrderStatus('${o.id}', 'ready')" class="flex-1 bg-white border border-black text-black p-3 font-bold text-xs uppercase tracking-widest">Mark Ready</button>` : ''}
                </div>
            </div>
        `).join('');

        container.innerHTML = `<div class="p-4 bg-gray-50 h-full">${orderHTML}</div>`;
    } else if (view === 'inventory') {
        ui.setHeader('Menu Management', false);
        let productsHTML = db.products.map(p => `
            <div class="flex justify-between items-center py-4 border-b border-gray-200">
                <div>
                    <p class="font-semibold">${p.name}</p>
                    <p class="text-sm text-gray-500">$${p.price.toFixed(2)}</p>
                </div>
                <button onclick="toggleStock('${p.id}')" class="border p-2 font-bold text-xs uppercase ${p.inStock ? 'border-black text-black' : 'border-gray-300 text-gray-400'}">
                    ${p.inStock ? 'In Stock' : 'Out of Stock'}
                </button>
            </div>
        `).join('');
        container.innerHTML = `<div class="p-4 bg-white">${productsHTML}</div>`;
    } else if (view === 'stats') {
        ui.setHeader('Business Stats', false);
        container.innerHTML = `
            <div class="p-4">
                <div class="bg-black text-white p-6 mb-6">
                    <p class="text-xs uppercase font-bold text-gray-400 mb-1">Today's Sales</p>
                    <h2 class="text-4xl font-bold tracking-tighter">$142.50</h2>
                </div>
            </div>
        `;
    }
}

function toggleStock(productId) {
    const p = db.products.find(item => item.id === productId);
    if (p) {
        p.inStock = !p.inStock;
        saveDB();
        renderVendorView('inventory');
    }
}

function updateOrderStatus(orderId, newStatus) {
    const order = db.orders.find(o => o.id === orderId);
    if(order) {
        order.status = newStatus;
        saveDB();
        ui.showAlert('Order Updated', `Status is now: ${newStatus}`);
        renderRoleHome('vendor', 'home');
    }
}


// --- COURIER LOGIC ---
function renderCourierView(view) {
    const container = document.getElementById('courier-views');
    if (view === 'home') {
        ui.setHeader('Courier Dispatch', false);
        const driver = db.users.courier;
        
        let headerToggle = `
            <div class="flex justify-between items-center bg-black text-white p-4 mb-4">
                <span class="font-bold uppercase tracking-widest">Status: ${driver.online ? 'Online' : 'Offline'}</span>
                <button onclick="toggleDriverStatus()" class="border border-white px-4 py-2 font-bold uppercase text-xs">Toggle</button>
            </div>
        `;

        const availableOrders = db.orders.filter(o => o.status === 'ready' || o.status === 'en_route');
        
        if (!driver.online) {
            container.innerHTML = `<div class="p-4 h-full flex flex-col">${headerToggle}<div class="flex-1 flex items-center justify-center text-gray-400 font-bold uppercase text-center">Go online to see<br>available deliveries</div></div>`;
            return;
        }

        if (availableOrders.length === 0) {
            container.innerHTML = `<div class="p-4 h-full flex flex-col">${headerToggle}<div class="flex-1 flex items-center justify-center text-gray-400 text-center"><p><i class="ph ph-coffee text-4xl mb-2"></i><br>No active jobs.<br>Take a break.</p></div></div>`;
            return;
        }

        let jobsHTML = availableOrders.map(o => `
            <div class="border-2 border-black p-4 mb-4 bg-white">
                <div class="flex justify-between mb-2">
                    <span class="font-bold uppercase">Pickup: Urban Grocery</span>
                    <span class="font-bold text-gray-500">2.4km</span>
                </div>
                <div class="mb-4">
                    <span class="block text-sm text-gray-600">Dropoff: ${db.users.customer.address}</span>
                </div>
                ${o.status === 'ready' ? 
                    `<button onclick="takeJob('${o.id}')" class="w-full bg-black text-white p-3 font-bold uppercase tracking-widest">Accept Job</button>` : 
                    `<button onclick="openNavigation('${o.id}')" class="w-full border-2 border-black bg-white text-black p-3 font-bold uppercase tracking-widest">Navigate / Complete</button>`
                }
            </div>
        `).join('');

        container.innerHTML = `<div class="p-4 bg-gray-50 h-full">${headerToggle}${jobsHTML}</div>`;
    } else if (view === 'earnings') {
        ui.setHeader('Wallet', false);
        container.innerHTML = `
            <div class="p-4 bg-white h-full">
                <div class="border-4 border-black p-8 text-center mt-8">
                    <p class="uppercase font-bold tracking-widest text-xs text-gray-500 mb-2">Today's Earnings</p>
                    <h1 class="text-5xl font-black mt-2">$${db.users.courier.earnings.toFixed(2)}</h1>
                </div>
                <button class="w-full bg-black text-white p-4 font-bold uppercase tracking-widest mt-6">Cash Out Now</button>
            </div>
        `;
    }
}

function toggleDriverStatus() {
    db.users.courier.online = !db.users.courier.online;
    saveDB();
    renderRoleHome('courier', 'home');
}

function takeJob(orderId) {
    const order = db.orders.find(o => o.id === orderId);
    if(order) {
        order.status = 'en_route';
        saveDB();
        ui.showAlert('Job Accepted', 'Drive to pickup point');
        renderRoleHome('courier', 'home');
    }
}

function openNavigation(orderId) {
    let navHTML = `
        <div class="bg-black text-white p-6 -mt-6 rounded-t-3xl mb-6">
            <h3 class="font-bold uppercase tracking-widest mb-1">Navigation Engaged</h3>
            <p class="text-sm text-gray-400">Heading to dropoff point.</p>
        </div>
        <div class="h-40 bg-map-pattern border border-black flex items-center justify-center mb-6">
            <div class="map-marker-pulse relative">
                <div class="w-4 h-4 rounded-full bg-black"></div>
            </div>
        </div>
        <button onclick="completeDelivery('${orderId}')" class="w-full bg-black text-white p-4 font-bold uppercase tracking-widest text-sm flex items-center justify-center gap-2">
            <i class="ph ph-check-circle text-lg"></i> Mark Delivered
        </button>
    `;
    ui.showBottomSheet(navHTML);
}

function completeDelivery(orderId) {
    const order = db.orders.find(o => o.id === orderId);
    if(order) {
        order.status = 'delivered';
        db.users.courier.earnings += 5.50; // Mock delivery fee addition
        saveDB();
        ui.closeBottomSheet();
        ui.showAlert('Delivery Complete', 'Earnings updated: +$5.50');
        renderRoleHome('courier', 'home');
    }
}


// --- ADMIN LOGIC ---
function renderAdminView(view) {
    const container = document.getElementById('admin-views');
    if (view === 'home') {
        ui.setHeader('Control Center', false);
        const orderCount = db.orders.length;
        const totalVolume = db.orders.reduce((sum, o) => {
            return sum + o.items.reduce((s, it) => s + (db.products.find(p=>p.id===it.id)?.price * it.qty || 0), 0);
        }, 0);

        container.innerHTML = `
            <div class="p-4 bg-gray-50 h-full">
                <div class="grid grid-cols-2 gap-4 mb-6">
                    <div class="bg-black text-white p-4">
                        <p class="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Total Orders</p>
                        <p class="text-3xl font-bold">${orderCount}</p>
                    </div>
                    <div class="border-2 border-black p-4 bg-white">
                        <p class="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Volume</p>
                        <p class="text-2xl font-bold">$${totalVolume.toFixed(2)}</p>
                    </div>
                </div>
                
                <h3 class="font-bold uppercase tracking-wide mb-3 text-sm border-b border-black pb-1">System Health</h3>
                <div class="space-y-3">
                    <div class="flex justify-between items-center text-sm">
                        <span class="font-semibold text-gray-600">Active Drivers</span>
                        <span class="font-bold border border-black px-2">${db.users.courier.online ? '1' : '0'}</span>
                    </div>
                    <div class="flex justify-between items-center text-sm">
                        <span class="font-semibold text-gray-600">Base Commission</span>
                        <span class="font-bold border border-black px-2" onclick="editCommission()">${db.users.admin.commissionRate}% <i class="ph ph-pencil-simple ml-1 text-gray-400"></i></span>
                    </div>
                </div>
            </div>
        `;
    } else if (view === 'users') {
        ui.setHeader('Users', false);
        let usersHTML = Object.values(db.users).map(u => `
            <div class="border border-black p-4 mb-4 flex justify-between items-center bg-white">
                <div>
                    <h4 class="font-bold text-lg uppercase tracking-wider">${u.name}</h4>
                    <p class="text-xs font-bold text-gray-500 tracking-widest uppercase mt-1">ID: ${u.id}</p>
                </div>
                <div class="w-10 h-10 rounded-full border border-black flex items-center justify-center"><i class="ph ph-user"></i></div>
            </div>
        `).join('');

        container.innerHTML = `
            <div class="p-4 bg-gray-50 h-full overflow-y-auto">
                <h3 class="font-bold uppercase tracking-wide mb-4 text-sm border-b border-black pb-2">Registered Accounts</h3>
                ${usersHTML}
            </div>
        `;
    } else if (view === 'settings') {
        ui.setHeader('Settings', false);
        container.innerHTML = `
            <div class="p-4 bg-gray-50 h-full overflow-y-auto pb-24">
                <div class="bg-white border text-center border-black p-6 mb-4 cursor-pointer hover:bg-black hover:text-white transition" onclick="editCommission()">
                    <i class="ph ph-money text-3xl mb-2 block"></i>
                    <h3 class="font-bold uppercase tracking-widest text-sm">Base Commission</h3>
                    <p class="text-sm mt-1">${db.users.admin.commissionRate}% currently</p>
                </div>
                
                <div class="bg-white border text-center border-black p-6 mb-4 cursor-pointer hover:bg-black hover:text-white transition" onclick="ui.showAlert('System', 'Database backup complete.')">
                    <i class="ph ph-database text-3xl mb-2 block"></i>
                    <h3 class="font-bold uppercase tracking-widest text-sm">Backup Database</h3>
                </div>
                
                <div class="bg-white border text-center text-red-600 border-red-600 p-6 mb-4 cursor-pointer hover:bg-red-600 hover:text-white transition" onclick="resetDB()">
                    <i class="ph ph-warning-circle text-3xl mb-2 block"></i>
                    <h3 class="font-bold uppercase tracking-widest text-sm">Reset App Data</h3>
                </div>
            </div>
        `;
    }
}

function resetDB() {
    if(confirm('Are you sure you want to completely reset all data?')) {
        localStorage.removeItem(DB_KEY);
        window.location.reload();
    }
}

function editCommission() {
    let sheetContent = `
        <h3 class="font-bold text-lg mb-4 uppercase">Update Commission</h3>
        <p class="text-sm text-gray-500 mb-4">Set platform-wide vendor commission rate.</p>
        <div class="flex items-center gap-4 mb-6">
            <input type="number" id="comm-input" value="${db.users.admin.commissionRate}" class="border-2 border-black p-3 font-bold text-xl w-24 text-center">
            <span class="text-xl font-bold">%</span>
        </div>
        <button onclick="saveCommission()" class="w-full bg-black text-white p-4 font-bold uppercase tracking-widest">Apply Change</button>
    `;
    ui.showBottomSheet(sheetContent);
}

function saveCommission() {
    const val = document.getElementById('comm-input').value;
    db.users.admin.commissionRate = parseInt(val, 10);
    saveDB();
    ui.closeBottomSheet();
    ui.showAlert('System Updated', 'Commission rate modified globally.');
    renderRoleHome('admin', 'home');
}

// initialization
window.onload = () => {
    initDB();
    // check if role was previously set, or stay on selector
    if (db.currentRole) {
        // can auto-route for dev, but let's keep selector active for prototype demo purposes
        // switchRole(db.currentRole); 
    }
};
