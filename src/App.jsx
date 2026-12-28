import React, { useMemo, useState, useEffect } from "react";
import {
  LayoutDashboard, Grid2X2, Award, ClipboardList, UserRound, Search,
  MapPin, Bell, ChevronDown, ArrowRight, Star, ShieldCheck, Truck,
  Package, ShoppingBasket, SlidersHorizontal, Menu, X, Clock3,
  MapPinned, TrendingDown, CircleHelp, MessageCircle
} from "lucide-react";
import ChatList from "./components/ChatList";
import ChatWindow from "./components/ChatWindow";
import NotificationBell from "./components/NotificationBell";

const suppliers = [
  {
    id: 1, name: "PT Sari Rasa Bahari", type: "Supplier Bahan Baku Makanan",
    rating: 4.8, reviews: 120, distance: 5, verified: true, delivery: "1–2 hari",
    product: "Tepung Terigu Premium", category: "Bahan Baku", unit: "kg",
    price: 11000, moq: 50, shipping: 0, image: "🌾",
    description: "Tepung terigu untuk kebutuhan produksi roti dan makanan."
  },
  {
    id: 2, name: "CV Makmur Jaya", type: "Supplier Kemasan & Bahan Baku",
    rating: 4.7, reviews: 95, distance: 8, verified: true, delivery: "2–2 hari",
    product: "Cup Plastik 16 oz", category: "Kemasan", unit: "pack",
    price: 85000, moq: 100, shipping: 235000, image: "🥤",
    description: "Kemasan minuman untuk usaha kuliner dan UMKM."
  },
  {
    id: 3, name: "Prima Kemasan", type: "Distributor Kemasan",
    rating: 4.6, reviews: 78, distance: 12, verified: true, delivery: "2–4 hari",
    product: "Box Makanan Kraft", category: "Kemasan", unit: "pack",
    price: 150000, moq: 50, shipping: 200000, image: "📦",
    description: "Kotak makanan kraft untuk takeaway dan katering."
  },
  {
    id: 4, name: "Berkah Pangan", type: "Grosir Bahan Makanan",
    rating: 4.5, reviews: 64, distance: 3, verified: false, delivery: "1–2 hari",
    product: "Gula Pasir", category: "Bahan Baku", unit: "kg",
    price: 14500, moq: 25, shipping: 50000, image: "🧂",
    description: "Gula pasir untuk kebutuhan produksi harian."
  },
  {
    id: 5, name: "Sentosa Packaging", type: "Distributor Kemasan",
    rating: 4.8, reviews: 110, distance: 18, verified: true, delivery: "3–4 hari",
    product: "Cup Plastik 16 oz", category: "Kemasan", unit: "pack",
    price: 79000, moq: 100, shipping: 120000, image: "🥤",
    description: "Pilihan cup plastik untuk minuman dingin."
  }
];

const rupiah = (value) => new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0
}).format(value);

const currentUser = {
  id: "current-user",
  name: "Viola / Nama UMKM",
  avatar: "👤",
  online: true
};

const initialConversations = [
  {
    id: "conv-1",
    participants: [
      currentUser,
      { id: "supplier-1", name: "PT Sari Rasa Bahari", avatar: "🌾", online: true }
    ],
    messages: [
      {
        id: "msg-1",
        senderId: "supplier-1",
        content: "Halo! Terima kasih telah menghubungi kami. Ada yang bisa kami bantu?",
        timestamp: new Date(Date.now() - 3600000),
        type: "text",
        status: "read"
      },
      {
        id: "msg-2",
        senderId: "current-user",
        content: "Halo, saya ingin menanyakan ketersediaan tepung terigu premium untuk pesanan 200 kg.",
        timestamp: new Date(Date.now() - 3500000),
        type: "text",
        status: "read"
      },
      {
        id: "msg-3",
        senderId: "supplier-1",
        content: "Tepung terigu premium kami masih tersedia. Harga untuk 200 kg adalah Rp 2.200.000 (termasuk ongkir).",
        timestamp: new Date(Date.now() - 3400000),
        type: "text",
        status: "delivered"
      }
    ],
    lastMessage: {
      content: "Tepung terigu premium kami masih tersedia. Harga untuk 200 kg adalah Rp 2.200.000 (termasuk ongkir).",
      timestamp: new Date(Date.now() - 3400000)
    },
    unreadCount: 0
  },
  {
    id: "conv-2",
    participants: [
      currentUser,
      { id: "supplier-2", name: "CV Makmur Jaya", avatar: "🥤", online: false }
    ],
    messages: [
      {
        id: "msg-4",
        senderId: "current-user",
        content: "Apakah cup plastik 16 oz masih tersedia untuk order besar?",
        timestamp: new Date(Date.now() - 7200000),
        type: "text",
        status: "read"
      },
      {
        id: "msg-5",
        senderId: "supplier-2",
        content: "Ya, masih tersedia. MOQ kami 100 pack. Harga Rp 85.000 per pack.",
        timestamp: new Date(Date.now() - 7000000),
        type: "text",
        status: "read"
      }
    ],
    lastMessage: {
      content: "Ya, masih tersedia. MOQ kami 100 pack. Harga Rp 85.000 per pack.",
      timestamp: new Date(Date.now() - 7000000)
    },
    unreadCount: 1
  }
];

const initialNotifications = [
  {
    id: "notif-1",
    type: "message",
    title: "Pesan baru dari CV Makmur Jaya",
    message: "Ya, masih tersedia. MOQ kami 100 pack. Harga Rp 85.000 per pack.",
    timestamp: new Date(Date.now() - 7000000),
    read: false,
    action: () => {}
  },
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

function getRecommendationScore(item, maxTotal, maxDistance) {
  // Bobot awal: 70% total biaya dan 30% jarak. Dapat disesuaikan setelah uji pengguna.
  const costScore = maxTotal ? item.total / maxTotal : 0;
  const distanceScore = maxDistance ? item.distance / maxDistance : 0;
  return (costScore * 0.7) + (distanceScore * 0.3);
}

export default function App() {
  const [active, setActive] = useState("recommendations");
  const [location, setLocation] = useState("Bandar Lampung");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [quantity, setQuantity] = useState(100);
  const [selected, setSelected] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [conversations, setConversations] = useState(initialConversations);
  const [activeConversation, setActiveConversation] = useState(null);
  const [chatSearchQuery, setChatSearchQuery] = useState("");
  const [notifications, setNotifications] = useState(initialNotifications);
  const [showChat, setShowChat] = useState(false);
  const [showChatList, setShowChatList] = useState(true);

  const computed = useMemo(() => {
    const rows = suppliers
      .filter(s => category === "Semua" || s.category === category)
      .filter(s => `${s.name} ${s.product} ${s.type}`.toLowerCase().includes(search.toLowerCase()))
      .filter(s => quantity >= s.moq)
      .map(s => ({ ...s, subtotal: s.price * quantity, total: (s.price * quantity) + s.shipping }));
    const maxTotal = Math.max(...rows.map(r => r.total), 1);
    const maxDistance = Math.max(...rows.map(r => r.distance), 1);
    return rows
      .map(r => ({ ...r, score: getRecommendationScore(r, maxTotal, maxDistance) }))
      .sort((a, b) => a.score - b.score);
  }, [category, search, quantity]);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const handleSendMessage = (conversationId, content) => {
    const newMessage = {
      id: `msg-${Date.now()}`,
      senderId: currentUser.id,
      content,
      timestamp: new Date(),
      type: "text",
      status: "sent"
    };

    setConversations(prev => prev.map(conv => {
      if (conv.id === conversationId) {
        return {
          ...conv,
          messages: [...(conv.messages || []), newMessage],
          lastMessage: {
            content,
            timestamp: new Date()
          }
        };
      }
      return conv;
    }));

    // Simulasi balasan dari supplier setelah 2 detik
    setTimeout(() => {
      const conversation = conversations.find(c => c.id === conversationId);
      const otherUser = conversation?.participants.find(p => p.id !== currentUser.id);
      
      if (!otherUser) return;

      const supplierReply = {
        id: `msg-${Date.now()}-reply`,
        senderId: otherUser.id,
        content: `Terima kasih atas pesannya! Kami akan segera merespons.`,
        timestamp: new Date(),
        type: "text",
        status: "delivered"
      };

      setConversations(prev => prev.map(conv => {
        if (conv.id === conversationId) {
          return {
            ...conv,
            messages: [...(conv.messages || []), supplierReply],
            lastMessage: {
              content: supplierReply.content,
              timestamp: new Date()
            },
            unreadCount: conv.id === activeConversation?.id ? 0 : (conv.unreadCount || 0) + 1
          };
        }
        return conv;
      }));

      // Tambahkan notifikasi
      setNotifications(prev => [{
        id: `notif-${Date.now()}`,
        type: "message",
        title: `Pesan baru dari ${otherUser.name}`,
        message: supplierReply.content,
        timestamp: new Date(),
        read: false,
        action: () => {
          const conv = conversations.find(c => c.id === conversationId);
          if (conv) {
            handleSelectConversation(conv);
            setActive("chat");
          }
        }
      }, ...prev]);
    }, 2000);
  };

  const handleMarkNotificationAsRead = (notificationId) => {
    setNotifications(prev => prev.map(n => 
      n.id === notificationId ? { ...n, read: true } : n
    ));
  };

  const handleClearAllNotifications = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleSelectConversation = (conversation) => {
    setActiveConversation(conversation);
    setConversations(prev => prev.map(conv => 
      conv.id === conversation.id ? { ...conv, unreadCount: 0 } : conv
    ));
    setShowChatList(false); // Sembunyikan list di mobile saat memilih percakapan
  };

  const nav = [
    { id: "home", label: "Beranda", icon: LayoutDashboard },
    { id: "catalog", label: "Katalog", icon: Grid2X2 },
    { id: "recommendations", label: "Rekomendasi Supplier", icon: Award },
    { id: "orders", label: "Pesanan", icon: ClipboardList },
    { id: "chat", label: "Pesan", icon: MessageCircle },
    { id: "profile", label: "Profil", icon: UserRound }
  ];

  const pageTitle = nav.find(n => n.id === active)?.label || "Rekomendasi Supplier";

  function chooseSupplier(supplier) {
    setSelected(supplier);
    setActive("recommendations");
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Package size={30} strokeWidth={2.5} /></div>
          <span>Supply<span>Link</span></span>
          <button className="close-menu" onClick={() => setMobileMenu(false)}><X /></button>
        </div>
        <nav className="side-nav">
          {nav.map(item => {
            const Icon = item.icon;
            return <button key={item.id} className={`nav-item ${active === item.id ? "active" : ""}`}
              onClick={() => { setActive(item.id); setMobileMenu(false); setSelected(null); }}>
              <Icon size={19} /><span>{item.label}</span>
            </button>;
          })}
        </nav>
        <div className="supplier-promo">
          <div className="promo-illustration">🏪 🚚</div>
          <strong>Bergabung sebagai Supplier!</strong>
          <p>Tampilkan produk Anda kepada lebih banyak pelanggan UMKM.</p>
          <button onClick={() => notify("Formulir pendaftaran supplier akan dikembangkan pada tahap berikutnya.")}>
            Daftar Sekarang <ArrowRight size={15} />
          </button>
        </div>
        <button className="help-card" onClick={() => notify("Hubungi: support@supplylink.id (kontak contoh)")}>
          <CircleHelp size={20} /><span><b>Butuh Bantuan?</b><small>Hubungi kami</small></span><ArrowRight size={16} />
        </button>
        <div className="sidebar-foot">SupplyLink Prototype · 2026</div>
      </aside>

      {mobileMenu && <button className="mobile-backdrop" onClick={() => setMobileMenu(false)} aria-label="Tutup menu" />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileMenu(true)}><Menu /></button>
          <div className="global-search">
            <Search size={19} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari bahan baku atau kemasan..." />
          </div>
          <label className="location-select"><MapPin size={18} />
            <input aria-label="Lokasi pengguna" value={location} onChange={e => setLocation(e.target.value)} />
            <ChevronDown size={16} />
          </label>
          <NotificationBell
            notifications={notifications}
            onMarkAsRead={handleMarkNotificationAsRead}
            onClearAll={handleClearAllNotifications}
          />
          <button className="avatar" onClick={() => setActive("profile")}>V</button>
        </header>

        <section className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">MARKETPLACE B2B UNTUK UMKM</div>
              <h1>{pageTitle}</h1>
              <p>Temukan kebutuhan usaha dengan lebih praktis dan efisien.</p>
            </div>
            <div className="heading-chip"><MapPinned size={17} /> Lokasi: {location || "Belum diatur"}</div>
          </div>

          {active === "recommendations" && (
            <>
              <section className="recommend-banner">
                <div className="trophy">🏆</div>
                <div className="banner-copy">
                  <h2>Supplier rekomendasi untuk Anda!</h2>
                  <p>Diurutkan berdasarkan kombinasi estimasi total biaya dan jarak dari lokasi Anda.</p>
                </div>
                <div className="criteria">
                  <div><MapPin size={22} /><span><small>Lokasi Anda</small><b>{location || "Belum diatur"}</b></span></div>
                  <div><TrendingDown size={22} /><span><small>Kriteria utama</small><b>Harga + Jarak</b></span></div>
                </div>
              </section>

              <div className="toolbar">
                <div className="toolbar-title"><h2>Hasil rekomendasi</h2><span>{computed.length} supplier tersedia</span></div>
                <div className="filters">
                  <label className="quantity-control">Jumlah
                    <input type="number" min="1" value={quantity} onChange={e => setQuantity(Math.max(1, Number(e.target.value) || 1))} />
                  </label>
                  <label className="category-control"><SlidersHorizontal size={16} />
                    <select value={category} onChange={e => setCategory(e.target.value)}>
                      <option>Semua</option><option>Bahan Baku</option><option>Kemasan</option>
                    </select>
                  </label>
                </div>
              </div>

              {computed.length === 0 ? <div className="empty-state">
                <ShoppingBasket size={34} /><h3>Belum ada supplier yang sesuai</h3>
                <p>Coba ubah kata pencarian, kategori, atau jumlah pembelian (MOQ).</p>
              </div> : <div className="supplier-list">
                {computed.map((s, index) => (
                  <article className={`supplier-card ${index === 0 ? "top-recommendation" : ""}`} key={s.id}>
                    {index === 0 && <div className="recommend-label"><Star size={14} fill="currentColor" /> REKOMENDASI UTAMA</div>}
                    <div className="supplier-info">
                      <div className="supplier-logo">{s.image}</div>
                      <div className="supplier-name">
                        <h3>{s.name} {s.verified && <ShieldCheck className="verified" size={17} fill="#16864d" />}</h3>
                        <p>{s.type}</p>
                        <div className="meta"><span className="rating"><Star size={14} fill="currentColor" /> {s.rating} ({s.reviews} ulasan)</span></div>
                        <div className="meta"><MapPin size={14} /> ± {s.distance} km dari Anda</div>
                        <span className={`verified-pill ${s.verified ? "" : "unverified"}`}>
                          <ShieldCheck size={13} /> {s.verified ? "Profil terverifikasi (simulasi)" : "Belum diverifikasi"}
                        </span>
                      </div>
                    </div>
                    <div className="product-info">
                      <div className="product-image">{s.image}</div>
                      <div><h3>{s.product}</h3><strong>{rupiah(s.price)} <small>/{s.unit}</small></strong><p>MOQ: {s.moq} {s.unit}</p></div>
                    </div>
                    <div className="cost-info">
                      <div className="total-box"><small>Total estimasi ({quantity} {s.unit})</small><b>{rupiah(s.total)}</b><span>Barang {rupiah(s.subtotal)} + Ongkir {rupiah(s.shipping)}</span></div>
                      <div className="delivery"><Truck size={18} /><span><small>Estimasi pengiriman</small><b>{s.delivery}</b></span></div>
                    </div>
                    <div className="supplier-action">
                      <button className={index === 0 ? "primary-button" : "outline-button"} onClick={() => chooseSupplier(s)}>
                        {index === 0 ? "Lihat Detail" : "Pilih Supplier"} <ArrowRight size={16} />
                      </button>
                      <button 
                        className="chat-button" 
                        onClick={() => {
                          // Cari atau buat percakapan dengan supplier ini
                          const existingConv = conversations.find(c => 
                            c.participants.some(p => p.id === `supplier-${s.id}`)
                          );
                          if (existingConv) {
                            handleSelectConversation(existingConv);
                            setActive("chat");
                          } else {
                            const newConv = {
                              id: `conv-${Date.now()}`,
                              participants: [
                                currentUser,
                                { id: `supplier-${s.id}`, name: s.name, avatar: s.image, online: true }
                              ],
                              messages: [],
                              lastMessage: null,
                              unreadCount: 0
                            };
                            setConversations(prev => [newConv, ...prev]);
                            // Tunggu sebentar untuk memastikan state terupdate
                            setTimeout(() => {
                              handleSelectConversation(newConv);
                              setActive("chat");
                            }, 0);
                          }
                        }}
                        title="Chat dengan supplier"
                      >
                        <MessageCircle size={18} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>}

              <div className="tip-box"><div className="tip-icon">💡</div><div><b>Tips untuk Anda</b><p>Perhatikan total biaya barang dan ongkir, jarak supplier, MOQ, serta estimasi pengiriman sebelum memilih.</p></div></div>
              <p className="disclaimer">* Data supplier, harga, jarak, ongkir, ulasan, dan estimasi pengiriman pada prototipe ini merupakan data simulasi, bukan penawaran nyata.</p>
            </>
          )}

          {active === "home" && <div className="welcome-panel">
            <div><span className="eyebrow">SELAMAT DATANG DI SUPPLYLINK</span><h2>Pengadaan bahan usaha jadi lebih mudah.</h2><p>Cari bahan baku dan kemasan, lalu temukan supplier yang sesuai dengan kebutuhan dan lokasi usaha Anda.</p>
              <button className="primary-button" onClick={() => setActive("recommendations")}>Lihat rekomendasi supplier <ArrowRight size={16} /></button></div>
            <div className="welcome-art">📦 🌱</div>
          </div>}

          {active === "catalog" && <section className="simple-panel"><h2>Katalog Produk</h2><p>Pilih kategori produk atau gunakan kolom pencarian di bagian atas.</p><div className="catalog-grid">
            {suppliers.map(s => <button className="catalog-card" key={s.id} onClick={() => { setSearch(s.product); setActive("recommendations"); }}>
              <span>{s.image}</span><b>{s.product}</b><small>{s.category} · mulai {rupiah(s.price)}/{s.unit}</small></button>)}
          </div></section>}

          {active === "orders" && <section className="simple-panel"><h2>Daftar Pesanan</h2><div className="empty-state"><ClipboardList size={34}/><h3>Belum ada pesanan</h3><p>Fitur pemesanan akan diaktifkan pada pengembangan berikutnya.</p><button className="primary-button" onClick={() => setActive("recommendations")}>Cari supplier</button></div></section>}

          {active === "profile" && <section className="simple-panel profile-panel"><h2>Profil Pengguna</h2><div className="profile-avatar">V</div><h3>Viola / Nama UMKM</h3><p>Pengaturan profil dan alamat usaha akan tersedia pada versi selanjutnya.</p><label>Lokasi usaha<input value={location} onChange={e => setLocation(e.target.value)} /></label><button className="primary-button" onClick={() => notify("Lokasi prototipe berhasil diperbarui.")}>Simpan lokasi</button></section>}

          {active === "chat" && (
            <div className="chat-container">
              <div className={`chat-list ${showChatList ? "mobile-visible" : ""}`}>
                <ChatList
                  conversations={conversations}
                  activeConversation={activeConversation}
                  onSelectConversation={handleSelectConversation}
                  searchQuery={chatSearchQuery}
                  onSearchChange={setChatSearchQuery}
                  currentUser={currentUser}
                />
              </div>
              <div className="chat-window-wrapper">
                {activeConversation && (
                  <button 
                    className="chat-back-btn" 
                    onClick={() => setShowChatList(true)}
                    title="Kembali ke daftar pesan"
                  >
                    ← Kembali
                  </button>
                )}
                <ChatWindow
                  conversation={activeConversation}
                  onSendMessage={handleSendMessage}
                  currentUser={currentUser}
                />
              </div>
            </div>
          )}
        </section>
      </main>

      {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}>
        <section className="detail-modal" onClick={e => e.stopPropagation()}>
          <button className="modal-close" onClick={() => setSelected(null)}><X /></button>
          <div className="modal-product-icon">{selected.image}</div>
          <span className="eyebrow">DETAIL SUPPLIER</span>
          <h2>{selected.name}</h2><p>{selected.description}</p>
          <div className="detail-grid">
            <div><small>Produk</small><b>{selected.product}</b></div>
            <div><small>Harga satuan</small><b>{rupiah(selected.price)}/{selected.unit}</b></div>
            <div><small>Jarak</small><b>± {selected.distance} km</b></div>
            <div><small>MOQ minimum</small><b>{selected.moq} {selected.unit}</b></div>
            <div><small>Ongkos kirim</small><b>{rupiah(selected.shipping)}</b></div>
            <div><small>Pengiriman</small><b>{selected.delivery}</b></div>
          </div>
          <div className="modal-total"><span>Total estimasi untuk {quantity} {selected.unit}</span><b>{rupiah(selected.total)}</b></div>
          <button className="primary-button full-button" onClick={() => { setSelected(null); notify("Permintaan penawaran (RFQ) simulasi berhasil dibuat."); }}>Ajukan permintaan penawaran <ArrowRight size={16}/></button>
          <p className="disclaimer">Tombol ini hanya simulasi. Belum mengirim transaksi atau menghubungi supplier sungguhan.</p>
        </section>
      </div>}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
