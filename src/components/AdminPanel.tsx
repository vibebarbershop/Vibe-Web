import React, { useState, useEffect, useRef } from "react";
import { 
  TrendingUp, Users, Calendar, AlertCircle, Check, X, RefreshCw, Clock, 
  Settings, Bot, ShieldAlert, ListPlus, ToggleLeft, UserCheck, Trash2, 
  Plus, Edit2, Send, CheckCircle
} from "lucide-react";
import { Master, Service, Booking, Stats } from "../types";

interface AdminPanelProps {
  masters: Master[];
  services: Service[];
  bookings: Booking[];
  refreshData: () => void;
}

const WEEKDAYS = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAYS_FULL = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

export default function AdminPanel({ masters, services, bookings, refreshData }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'bookings' | 'masters' | 'services' | 'telegram'>('dashboard');
  
  // Revenue filtering states
  const [revenuePeriod, setRevenuePeriod] = useState<'all' | '7' | '30' | 'custom'>('all');
  const [customDays, setCustomDays] = useState<number>(14);

  // Helper to dynamically filter stats based on selected period
  const getFilteredStats = () => {
    const eligibleBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'completed');
    
    if (revenuePeriod === 'all') {
      const revenue = eligibleBookings.reduce((sum, b) => sum + b.servicePrice, 0);
      return { revenue, count: eligibleBookings.length };
    }

    const days = revenuePeriod === '7' ? 7 : revenuePeriod === '30' ? 30 : customDays;
    const validDays = isNaN(days) || days < 0 ? 0 : days;

    const cutoffDate = new Date();
    // Use local time cutoff
    cutoffDate.setDate(cutoffDate.getDate() - validDays);
    cutoffDate.setHours(0, 0, 0, 0);

    const filtered = eligibleBookings.filter(b => {
      const bDate = new Date(b.date);
      bDate.setHours(0, 0, 0, 0);
      return bDate >= cutoffDate;
    });

    const revenue = filtered.reduce((sum, b) => sum + b.servicePrice, 0);
    return { revenue, count: filtered.length };
  };

  const filteredStats = getFilteredStats();

  // Dashboard stats
  const [stats, setStats] = useState<Stats>({
    totalBookings: 0,
    totalRevenue: 0,
    activeMasters: 0,
    pendingBookings: 0
  });

  // Emails and Telegram settings states
  const [emails, setEmails] = useState<any[]>([]);
  const [tgSettings, setTgSettings] = useState({
    notifyNewBookings: true,
    notifyCancellations: true,
    autoConfirmEmails: true
  });

  // Masters local state for editing
  const [selectedMasterId, setSelectedMasterId] = useState<string>("");
  const [editingMaster, setEditingMaster] = useState<Master | null>(null);
  const [tempImageSrc, setTempImageSrc] = useState<string | null>(null);
  const [deletingMasterId, setDeletingMasterId] = useState<string | null>(null);
  
  // Services local state for adding/editing
  const [editingService, setEditingService] = useState<Partial<Service> | null>(null);
  
  // Telegram config status
  const [tgConfig, setTgConfig] = useState<{ botToken: string; chatId: string; appUrl: string }>({
    botToken: "missing",
    chatId: "missing",
    appUrl: ""
  });
  const [tgTestStatus, setTgTestStatus] = useState<{ type: 'success' | 'error' | ''; msg: string }>({ type: '', msg: '' });
  const [isTestingTg, setIsTestingTg] = useState<boolean>(false);
  const [isSavingMaster, setIsSavingMaster] = useState<boolean>(false);
  const [isSavingService, setIsSavingService] = useState<boolean>(false);
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);
  const [isClearingBookings, setIsClearingBookings] = useState<boolean>(false);
  const [confirmClearAllBookings, setConfirmClearAllBookings] = useState<boolean>(false);
  const [deletingBookingId, setDeletingBookingId] = useState<string | null>(null);

  // Load stats and telegram configs on load
  useEffect(() => {
    fetchStats();
    fetchTelegramConfig();
    fetchEmailsAndSettings();
  }, [bookings, masters]);

  const fetchEmailsAndSettings = async () => {
    try {
      const [resEmails, resSettings] = await Promise.all([
        fetch("/api/emails"),
        fetch("/api/telegram-settings")
      ]);
      const emailsData = await resEmails.json();
      const settingsData = await resSettings.json();
      setEmails(emailsData);
      setTgSettings(settingsData);
    } catch (err) {
      console.error("Failed to load emails and settings:", err);
    }
  };

  const handleToggleSetting = async (key: string) => {
    const updated = { ...tgSettings, [key]: !(tgSettings as any)[key] };
    setTgSettings(updated);
    try {
      await fetch("/api/telegram-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      });
    } catch (err) {
      console.error("Failed to save telegram settings:", err);
    }
  };

  const handleSendEmailNow = async (emailId: string) => {
    try {
      const res = await fetch("/api/emails/send-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: emailId })
      });
      if (res.ok) {
        fetchEmailsAndSettings();
      }
    } catch (err) {
      console.error("Failed to trigger email send:", err);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/stats");
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error("Failed to load stats:", err);
    }
  };

  const fetchTelegramConfig = async () => {
    try {
      const res = await fetch("/api/telegram-config");
      const data = await res.json();
      setTgConfig(data);
    } catch (err) {
      console.error("Failed to load Telegram configurations:", err);
    }
  };

  // Handle booking status change
  const handleUpdateBookingStatus = async (bookingId: string, newStatus: 'confirmed' | 'cancelled' | 'completed') => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        refreshData();
      }
    } catch (err) {
      console.error("Failed to update booking status:", err);
    }
  };

  // Masters Edit flow
  const selectMasterForEdit = (master: Master) => {
    setSelectedMasterId(master.id);
    setEditingMaster(JSON.parse(JSON.stringify(master))); // Deep clone
  };

  const handleCreateMasterInit = () => {
    setSelectedMasterId("new");
    setEditingMaster({
      id: "",
      name: "",
      title: "",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400",
      rating: 5.0,
      reviewsCount: 0,
      workingDays: [1, 2, 3, 4, 5],
      workingHours: { start: "10:00", end: "20:00" },
      services: services.map(s => s.id),
      customServices: services.map(s => ({
        serviceId: s.id,
        price: s.price,
        duration: s.duration,
        enabled: true
      }))
    });
  };

  const handleDeleteMaster = async (masterId: string) => {
    try {
      const res = await fetch(`/api/masters/${masterId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setDeletingMasterId(null);
        if (selectedMasterId === masterId) {
          setSelectedMasterId("");
          setEditingMaster(null);
        }
        refreshData();
      }
    } catch (err) {
      console.error("Error deleting master:", err);
    }
  };

  const toggleMasterDay = (dayIndex: number) => {
    if (!editingMaster) return;
    const currentDays = [...editingMaster.workingDays];
    const index = currentDays.indexOf(dayIndex);
    if (index !== -1) {
      // Remove day
      setEditingMaster({
        ...editingMaster,
        workingDays: currentDays.filter(d => d !== dayIndex)
      });
    } else {
      // Add day
      setEditingMaster({
        ...editingMaster,
        workingDays: [...currentDays, dayIndex].sort()
      });
    }
  };

  const handleSaveMaster = async () => {
    if (!editingMaster) return;
    setIsSavingMaster(true);
    try {
      const res = await fetch("/api/masters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingMaster)
      });
      if (res.ok) {
        setEditingMaster(null);
        setSelectedMasterId("");
        refreshData();
      }
    } catch (err) {
      console.error("Error saving master details:", err);
    } finally {
      setIsSavingMaster(false);
    }
  };

  // Service Edit/Create flow
  const handleEditService = (service: Service) => {
    setEditingService(service);
  };

  const handleCreateServiceInit = () => {
    setEditingService({
      name: "",
      price: 1500,
      duration: 45,
      description: ""
    });
  };

  const handleSaveService = async () => {
    if (!editingService?.name || !editingService?.price) return;
    setIsSavingService(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingService)
      });
      if (res.ok) {
        setEditingService(null);
        refreshData();
      }
    } catch (err) {
      console.error("Error saving service details:", err);
    } finally {
      setIsSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    try {
      const res = await fetch(`/api/services/${serviceId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setDeletingServiceId(null);
        refreshData();
      }
    } catch (err) {
      console.error("Error deleting service:", err);
    }
  };

  const handleDeleteBooking = async (bookingId: string) => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setDeletingBookingId(null);
        refreshData();
      }
    } catch (err) {
      console.error("Error deleting booking:", err);
    }
  };

  const handleClearAllBookings = async () => {
    setIsClearingBookings(true);
    try {
      const res = await fetch("/api/bookings/clear", {
        method: "POST"
      });
      if (res.ok) {
        setConfirmClearAllBookings(false);
        refreshData();
      }
    } catch (err) {
      console.error("Error clearing bookings:", err);
    } finally {
      setIsClearingBookings(false);
    }
  };

  const handleToggleServiceStatus = async (service: Service) => {
    const updated = { ...service, enabled: service.enabled === false ? true : false };
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      });
      if (res.ok) {
        refreshData();
      }
    } catch (err) {
      console.error("Failed to toggle service state:", err);
    }
  };

  // Test Telegram Bot
  const handleTestTelegram = async () => {
    setIsTestingTg(true);
    setTgTestStatus({ type: '', msg: '' });
    try {
      const res = await fetch("/api/telegram-config/test", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setTgTestStatus({ type: "success", msg: data.message });
      } else {
        setTgTestStatus({ type: "error", msg: data.error });
      }
    } catch (err) {
      setTgTestStatus({ type: "error", msg: "Ошибка подключения к серверу API" });
    } finally {
      setIsTestingTg(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-950 text-white font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10" id="admin-panel-container">
        
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-stone-900 pb-8 mb-8" id="admin-header">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight">
              Панель Администратора
            </h1>
            <p className="text-stone-500 text-sm mt-1">
              Управление заказами, графиком мастеров и интеграциями Vibe Barbershop.
            </p>
          </div>
          <button 
            onClick={refreshData}
            className="mt-4 sm:mt-0 flex items-center space-x-2 bg-stone-900 hover:bg-stone-850 border border-stone-800 text-xs font-mono font-semibold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-all"
            id="btn-admin-refresh"
          >
            <RefreshCw className="w-4.5 h-4.5 text-amber-400" />
            <span>Обновить данные</span>
          </button>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-stone-900 pb-4 mb-8" id="admin-tabs">
          {[
            { id: 'dashboard', label: 'Обзор', icon: TrendingUp },
            { id: 'bookings', label: 'Записи клиентов', icon: Calendar },
            { id: 'masters', label: 'Настройка мастеров', icon: Users },
            { id: 'services', label: 'Каталог услуг', icon: ListPlus },
            { id: 'telegram', label: 'Интеграция Telegram', icon: Bot },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center space-x-2 px-5 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all ${
                  activeTab === tab.id 
                    ? "bg-amber-500 text-black shadow-lg shadow-amber-500/10" 
                    : "bg-stone-900/40 hover:bg-stone-900 border border-stone-900 hover:border-stone-800 text-stone-400 hover:text-white"
                }`}
                id={`tab-btn-${tab.id}`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8" id="admin-tab-dashboard">
            {/* Quick Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              
              <div className="bg-stone-900/30 border border-stone-900 p-6 rounded-2xl flex flex-col justify-between min-h-[160px]">
                <div>
                  <span className="text-xs font-mono text-stone-500 uppercase tracking-widest block">Общая выручка</span>
                  
                  {/* Period selector buttons */}
                  <div className="flex flex-wrap gap-1 mt-2 mb-2">
                    {[
                      { id: 'all', label: 'Всё' },
                      { id: '7', label: '7д' },
                      { id: '30', label: '30д' },
                      { id: 'custom', label: 'Свой' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setRevenuePeriod(p.id as any)}
                        className={`px-2 py-1 text-[9px] font-mono font-bold rounded uppercase transition-all ${
                          revenuePeriod === p.id
                            ? 'bg-amber-500 text-black'
                            : 'bg-stone-800 text-stone-400 hover:text-white hover:bg-stone-700'
                        }`}
                        title={p.label}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {revenuePeriod === 'custom' && (
                    <div className="mb-2 transition-all">
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        value={customDays}
                        onChange={(e) => setCustomDays(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full bg-stone-950 border border-stone-800 text-white rounded px-2 py-0.5 text-xs font-mono focus:outline-none focus:border-amber-500"
                        placeholder="Кол-во дней"
                      />
                    </div>
                  )}
                </div>

                <div className="mt-2">
                  <span className="text-3xl font-display font-black text-white block">
                    {filteredStats.revenue.toLocaleString()} €
                  </span>
                  <p className="text-[10px] text-emerald-400 font-mono mt-1">
                    ▲ {filteredStats.count} визит(ов)
                  </p>
                </div>
              </div>

              <div className="bg-stone-900/30 border border-stone-900 p-6 rounded-2xl">
                <span className="text-xs font-mono text-stone-500 uppercase tracking-widest block">Всего бронирований</span>
                <span className="text-3xl font-display font-black text-white block mt-2">
                  {stats.totalBookings}
                </span>
                <p className="text-[10px] text-stone-500 font-mono mt-1">Историческая база визитов</p>
              </div>

              <div className="bg-stone-900/30 border border-stone-900 p-6 rounded-2xl">
                <span className="text-xs font-mono text-stone-500 uppercase tracking-widest block">Ожидают подтверждения</span>
                <span className={`text-3xl font-display font-black block mt-2 ${stats.pendingBookings > 0 ? "text-amber-400" : "text-stone-400"}`}>
                  {stats.pendingBookings}
                </span>
                <p className="text-[10px] text-stone-500 font-mono mt-1">Требуют внимания в боте/панели</p>
              </div>

              <div className="bg-stone-900/30 border border-stone-900 p-6 rounded-2xl">
                <span className="text-xs font-mono text-stone-500 uppercase tracking-widest block">Активные мастера</span>
                <span className="text-3xl font-display font-black text-white block mt-2">
                  {stats.activeMasters}
                </span>
                <p className="text-[10px] text-stone-500 font-mono mt-1">Доступны для бронирования</p>
              </div>

            </div>

            {/* Recent Bookings and System Status */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              <div className="lg:col-span-8 bg-stone-900/20 border border-stone-900 p-6 rounded-2xl space-y-4">
                <h3 className="font-display text-lg font-bold">Последние записи клиентов</h3>
                <div className="w-10 h-0.5 bg-amber-500 rounded-full" />
                
                {/* List of recent bookings */}
                <div className="space-y-3 pt-2">
                  {bookings.length === 0 ? (
                    <p className="text-stone-500 text-sm font-light">В системе пока нет записей.</p>
                  ) : (
                    <div className="divide-y divide-stone-900">
                      {bookings.slice(-4).reverse().map((b) => (
                        <div key={b.id} className="py-3 flex items-center justify-between text-sm">
                          <div>
                            <span className="font-semibold text-white block">{b.clientName} {b.clientPhone ? `(${b.clientPhone})` : ''}</span>
                            <span className="text-stone-500 text-xs block font-light">
                              {b.serviceName} • {b.masterName} • {b.date} в {b.time}
                            </span>
                          </div>
                          
                          <span className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase shrink-0 ${
                            b.status === 'confirmed' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                            b.status === 'cancelled' ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                            b.status === 'completed' ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                            "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`}>
                            {b.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* Server Details */}
              <div className="lg:col-span-4 bg-stone-900/30 border border-stone-900 p-6 rounded-2xl space-y-4 text-sm font-mono text-stone-400">
                <h3 className="font-display font-bold text-white text-base">Статус Системы</h3>
                <div className="w-8 h-0.5 bg-amber-500 rounded-full" />
                
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span>ХОСТИНГ:</span>
                    <span className="text-stone-300 font-semibold">Google Cloud Run</span>
                  </div>
                  <div className="flex justify-between">
                    <span>БАЗА ДАННЫХ:</span>
                    <span className="text-amber-400 font-semibold">Google Cloud Firestore</span>
                  </div>
                  <div className="flex justify-between">
                    <span>СТАТУС API:</span>
                    <span className="text-emerald-400 font-semibold">АКТИВЕН</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ВРЕМЯ СЕРВЕРА:</span>
                    <span className="text-stone-300 font-semibold">{new Date().toLocaleTimeString()}</span>
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TAB 2: BOOKINGS LOG */}
        {activeTab === 'bookings' && (
          <div className="space-y-6" id="admin-tab-bookings">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="font-display text-xl font-bold">Журнал Записей клиентов</h3>
                <p className="text-stone-500 text-sm mt-0.5">Список всех бронирований в системе.</p>
              </div>

              {bookings.length > 0 && (
                <div>
                  {confirmClearAllBookings ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleClearAllBookings}
                        disabled={isClearingBookings}
                        className="flex items-center space-x-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold font-mono uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all shadow-md animate-pulse"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Точно удалить ВСЕ записи?</span>
                      </button>
                      <button
                        onClick={() => setConfirmClearAllBookings(false)}
                        className="bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold px-3 py-2 rounded-xl transition-all"
                      >
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmClearAllBookings(true)}
                      className="flex items-center space-x-1.5 bg-red-950/20 hover:bg-red-900/30 border border-red-900/40 hover:border-red-500 text-red-400 hover:text-white text-xs font-bold font-mono uppercase tracking-wider px-3.5 py-2 rounded-xl transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Очистить все записи</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {bookings.length === 0 ? (
              <div className="text-center p-12 border border-stone-900 rounded-2xl bg-stone-900/10">
                <p className="text-stone-400">Пока записей клиентов не обнаружено.</p>
              </div>
            ) : (
              <div className="bg-stone-900/10 border border-stone-900 rounded-2xl overflow-hidden overflow-x-auto" id="bookings-table-container">
                <table className="w-full text-left border-collapse" id="bookings-table">
                  <thead>
                    <tr className="bg-stone-900 border-b border-stone-850 text-xs font-mono uppercase tracking-wider text-stone-400">
                      <th className="p-4">Клиент</th>
                      <th className="p-4">Услуга</th>
                      <th className="p-4">Мастер</th>
                      <th className="p-4">Дата и Время</th>
                      <th className="p-4">Статус</th>
                      <th className="p-4 text-right">Действия</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-900 text-sm text-stone-300">
                    {bookings.slice().reverse().map((b) => (
                      <tr key={b.id} className="hover:bg-stone-900/20" id={`booking-row-${b.id}`}>
                        <td className="p-4">
                          <div className="font-semibold text-white">{b.clientName}</div>
                          <div className="text-xs text-stone-500 mt-0.5 font-mono">
                            {b.clientPhone && <span className="block">{b.clientPhone}</span>}
                            {b.clientEmail && <span className="block text-[11px] text-stone-400 mt-0.5">{b.clientEmail}</span>}
                          </div>
                          {b.clientTelegram && (
                            <span className="inline-block text-[10px] text-amber-400 bg-amber-500/5 px-1.5 py-0.5 rounded font-mono mt-1">
                              @{b.clientTelegram}
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="font-medium">{b.serviceName}</div>
                          <div className="text-xs text-stone-500 font-mono mt-0.5">{b.servicePrice} €</div>
                        </td>
                        <td className="p-4 text-stone-400 font-medium">{b.masterName}</td>
                        <td className="p-4">
                          <div className="font-semibold">{b.date}</div>
                          <div className="text-xs text-amber-400 font-mono mt-0.5">{b.time}</div>
                        </td>
                        <td className="p-4">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                            b.status === 'confirmed' ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                            b.status === 'cancelled' ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                            b.status === 'completed' ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                            "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          }`} id={`booking-status-badge-${b.id}`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2 items-center">
                            {/* Cancellation Controls */}
                            {cancellingBookingId === b.id ? (
                              <div className="flex gap-1.5 items-center">
                                <button
                                  onClick={() => {
                                    handleUpdateBookingStatus(b.id, 'cancelled');
                                    setCancellingBookingId(null);
                                  }}
                                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all animate-pulse"
                                >
                                  Да, отменить
                                </button>
                                <button
                                  onClick={() => setCancellingBookingId(null)}
                                  className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-lg text-xs font-bold transition-all"
                                >
                                  Нет
                                </button>
                              </div>
                            ) : b.status === 'confirmed' ? (
                              <button
                                onClick={() => setCancellingBookingId(b.id)}
                                className="flex items-center space-x-1 px-3 py-1.5 bg-red-500/10 hover:bg-red-500 border border-red-500/20 hover:text-black rounded-lg text-red-400 text-xs font-semibold font-sans tracking-wide transition-all"
                                id={`btn-cancel-${b.id}`}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Отменить</span>
                              </button>
                            ) : null}

                            {/* Complete Deletion Controls */}
                            {deletingBookingId === b.id ? (
                              <div className="flex gap-1.5 items-center">
                                <button
                                  onClick={() => handleDeleteBooking(b.id)}
                                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-bold transition-all animate-pulse"
                                  title="Удалить навсегда"
                                >
                                  Удалить?
                                </button>
                                <button
                                  onClick={() => setDeletingBookingId(null)}
                                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs font-semibold transition-all"
                                >
                                  Нет
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeletingBookingId(b.id)}
                                className="p-1.5 bg-stone-950 hover:bg-red-950/40 border border-stone-850 hover:border-red-900/40 text-stone-400 hover:text-red-400 rounded-lg transition-all animate-fade-in"
                                title="Удалить запись навсегда из базы"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MASTERS SCHEDULER */}
        {activeTab === 'masters' && (
          <div className="space-y-6" id="admin-tab-masters">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
              <div>
                <h3 className="font-display text-xl font-bold">Управление Расписанием и Профилями Мастеров</h3>
                <p className="text-stone-500 text-sm mt-0.5">Настраивайте личную информацию, смены, рабочие дни, а также индивидуальные цены и услуги для каждого барбера.</p>
              </div>
              
              <button
                onClick={handleCreateMasterInit}
                className="flex items-center space-x-2 bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold font-mono uppercase tracking-wider px-4 py-2.5 rounded-xl transition-all shadow-md self-start sm:self-auto"
                id="btn-create-master-init"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить мастера</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Masters List */}
              <div className="lg:col-span-4 space-y-3">
                <label className="text-xs font-mono uppercase tracking-wider text-stone-500 block">Выберите мастера</label>
                {masters.map((master) => (
                  <button
                    key={master.id}
                    onClick={() => selectMasterForEdit(master)}
                    className={`w-full flex items-center p-3 rounded-2xl border transition-all text-left ${
                      selectedMasterId === master.id
                        ? "border-amber-500 bg-amber-500/5 text-white"
                        : "border-stone-900 bg-stone-900/10 hover:border-stone-850 text-stone-400"
                    }`}
                    id={`master-select-btn-${master.id}`}
                  >
                    <img src={master.avatar} alt={master.name} className="w-10 h-10 object-cover rounded-xl border border-stone-800 mr-3" />
                    <div>
                      <span className="block font-medium text-white text-sm">{master.name}</span>
                      <span className="block text-xs text-stone-500">{master.title}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Master Editing Board */}
              <div className="lg:col-span-8">
                {editingMaster ? (
                  <div className="bg-stone-900/20 border border-stone-900 p-6 rounded-2xl space-y-6" id="master-edit-form">
                    <h4 className="text-lg font-bold flex items-center gap-2 border-b border-stone-900 pb-3">
                      <Settings className="w-5 h-5 text-amber-400" />
                      Редактировать профиль: <strong className="text-amber-300 font-medium">{editingMaster.name}</strong>
                    </h4>

                    {/* Barber Details */}
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-mono text-stone-400 block">ИМЯ БАРБЕРА *</label>
                          <input 
                            type="text" 
                            required
                            value={editingMaster.name}
                            onChange={(e) => setEditingMaster({ ...editingMaster, name: e.target.value })}
                            className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-3 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                            placeholder="Алекс Вайб"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-mono text-stone-400 block">КВАЛИФИКАЦИЯ / ДОЛЖНОСТЬ *</label>
                          <input 
                            type="text" 
                            required
                            value={editingMaster.title}
                            onChange={(e) => setEditingMaster({ ...editingMaster, title: e.target.value })}
                            className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-3 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                            placeholder="Арт-директор / Топ-мастер"
                          />
                        </div>
                      </div>

                      <div className="space-y-3 pt-2">
                        <label className="text-xs font-mono text-stone-400 block">ФОТОГРАФИЯ / АВАТАР БАРБЕРА *</label>
                        <div className="flex flex-col sm:flex-row items-center gap-4 bg-stone-950 p-4 rounded-xl border border-stone-850">
                          <img 
                            src={editingMaster.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150"} 
                            alt={editingMaster.name} 
                            className="w-20 h-20 object-cover rounded-2xl border-2 border-stone-800 shrink-0 shadow-lg" 
                          />
                          <div className="space-y-2 w-full">
                            <div className="flex flex-wrap gap-2">
                              <label className="cursor-pointer bg-amber-500 hover:bg-amber-600 text-black px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center space-x-1">
                                <span>Выбрать фото с устройства</span>
                                <input 
                                  type="file" 
                                  accept="image/*" 
                                  className="hidden" 
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      const reader = new FileReader();
                                      reader.onload = () => {
                                        setTempImageSrc(reader.result as string);
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                            <p className="text-[10px] text-stone-500 leading-normal">Рекомендуется квадратное фото. Обрезчик с ручным масштабированием откроется автоматически при выборе файла.</p>
                            <input 
                              type="text" 
                              required
                              value={editingMaster.avatar}
                              onChange={(e) => setEditingMaster({ ...editingMaster, avatar: e.target.value })}
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-3 py-1.5 text-stone-300 focus:outline-none focus:border-amber-500/50 text-[11px] font-mono"
                              placeholder="Или вставьте прямую ссылку на фото..."
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Work Hours Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-stone-900 pt-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-mono text-stone-400 block">НАЧАЛО СМЕНЫ *</label>
                        <input 
                          type="time" 
                          required
                          value={editingMaster.workingHours.start}
                          onChange={(e) => setEditingMaster({
                            ...editingMaster,
                            workingHours: { ...editingMaster.workingHours, start: e.target.value }
                          })}
                          className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-3 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                          id="master-time-start"
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-xs font-mono text-stone-400 block">ЗАВЕРШЕНИЕ СМЕНЫ *</label>
                        <input 
                          type="time" 
                          required
                          value={editingMaster.workingHours.end}
                          onChange={(e) => setEditingMaster({
                            ...editingMaster,
                            workingHours: { ...editingMaster.workingHours, end: e.target.value }
                          })}
                          className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-3 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                          id="master-time-end"
                        />
                      </div>
                    </div>

                    {/* Days Selection */}
                    <div className="space-y-3 border-t border-stone-900 pt-4">
                      <label className="text-xs font-mono text-stone-400 block">РАБОЧИЕ ДНИ СМЕНЫ</label>
                      <div className="flex flex-wrap gap-2" id="days-toggles">
                        {[1, 2, 3, 4, 5, 6, 0].map((dayIndex) => {
                          const isActive = editingMaster.workingDays.includes(dayIndex);
                          return (
                            <button
                              type="button"
                              key={dayIndex}
                              onClick={() => toggleMasterDay(dayIndex)}
                              className={`px-3 py-2 rounded-xl text-xs font-mono font-bold border transition-all ${
                                isActive 
                                  ? "bg-amber-500 border-amber-500 text-black shadow-lg" 
                                  : "bg-stone-950 border-stone-900 hover:border-stone-800 text-stone-400"
                              }`}
                              id={`day-toggle-${dayIndex}`}
                            >
                              {WEEKDAYS_FULL[dayIndex]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Services & Custom Overrides Section */}
                    <div className="space-y-4 pt-4 border-t border-stone-900">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-mono text-stone-400 block uppercase tracking-wider">Услуги и индивидуальные цены мастера</label>
                        <span className="text-[10px] text-stone-500 font-mono">Настройте цены и время для этого барбера</span>
                      </div>

                      <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1" id="master-service-overrides">
                        {services.map((service) => {
                          const overrides = editingMaster.customServices || [];
                          const existingOverride = overrides.find(o => o.serviceId === service.id);
                          const isEnabled = existingOverride ? existingOverride.enabled : editingMaster.services.includes(service.id);
                          const currentPrice = existingOverride && existingOverride.price !== undefined ? existingOverride.price : service.price;
                          const currentDuration = existingOverride && existingOverride.duration !== undefined ? existingOverride.duration : service.duration;

                          const handleToggleService = (checked: boolean) => {
                            let updatedOverrides = [...overrides];
                            const idx = updatedOverrides.findIndex(o => o.serviceId === service.id);
                            if (idx !== -1) {
                              updatedOverrides[idx] = { ...updatedOverrides[idx], enabled: checked };
                            } else {
                              updatedOverrides.push({ serviceId: service.id, price: service.price, duration: service.duration, enabled: checked });
                            }

                            let updatedServicesList = [...editingMaster.services];
                            if (checked) {
                              if (!updatedServicesList.includes(service.id)) {
                                updatedServicesList.push(service.id);
                              }
                            } else {
                              updatedServicesList = updatedServicesList.filter(id => id !== service.id);
                            }

                            setEditingMaster({
                              ...editingMaster,
                              services: updatedServicesList,
                              customServices: updatedOverrides
                            });
                          };

                          const handlePriceOverrideChange = (val: number) => {
                            let updatedOverrides = [...overrides];
                            const idx = updatedOverrides.findIndex(o => o.serviceId === service.id);
                            if (idx !== -1) {
                              updatedOverrides[idx] = { ...updatedOverrides[idx], price: val };
                            } else {
                              updatedOverrides.push({ serviceId: service.id, price: val, duration: service.duration, enabled: isEnabled });
                            }
                            setEditingMaster({
                              ...editingMaster,
                              customServices: updatedOverrides
                            });
                          };

                          const handleDurationOverrideChange = (val: number) => {
                            let updatedOverrides = [...overrides];
                            const idx = updatedOverrides.findIndex(o => o.serviceId === service.id);
                            if (idx !== -1) {
                              updatedOverrides[idx] = { ...updatedOverrides[idx], duration: val };
                            } else {
                              updatedOverrides.push({ serviceId: service.id, price: service.price, duration: val, enabled: isEnabled });
                            }
                            setEditingMaster({
                              ...editingMaster,
                              customServices: updatedOverrides
                            });
                          };

                          return (
                            <div key={service.id} className="p-3 bg-stone-950/60 border border-stone-900 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-center space-x-3">
                                <input 
                                  type="checkbox"
                                  checked={isEnabled}
                                  onChange={(e) => handleToggleService(e.target.checked)}
                                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                                  id={`override-checkbox-${service.id}`}
                                />
                                <div className="space-y-0.5">
                                  <span className={`text-xs font-bold block ${isEnabled ? 'text-white' : 'text-stone-500 line-through'}`}>{service.name}</span>
                                  <span className="text-[10px] text-stone-500 block font-mono">Базовая цена: {service.price} € ({service.duration} мин.)</span>
                                </div>
                              </div>

                              {isEnabled && (
                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="flex items-center space-x-1">
                                    <span className="text-[10px] text-stone-500 font-mono">Цена:</span>
                                    <input 
                                      type="number"
                                      value={currentPrice}
                                      onChange={(e) => handlePriceOverrideChange(parseInt(e.target.value) || 0)}
                                      className="w-16 bg-stone-900 border border-stone-800 focus:border-amber-500/50 focus:outline-none rounded-lg px-2 py-1 text-xs font-mono font-bold text-center text-amber-400"
                                    />
                                    <span className="text-[10px] text-stone-400">€</span>
                                  </div>

                                  <div className="flex items-center space-x-1">
                                    <span className="text-[10px] text-stone-500 font-mono">Время:</span>
                                    <input 
                                      type="number"
                                      value={currentDuration}
                                      onChange={(e) => handleDurationOverrideChange(parseInt(e.target.value) || 0)}
                                      className="w-14 bg-stone-900 border border-stone-800 focus:border-amber-500/50 focus:outline-none rounded-lg px-2 py-1 text-xs font-mono font-bold text-center text-stone-300"
                                    />
                                    <span className="text-[10px] text-stone-500 font-mono">мин</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Submit Actions */}
                    <div className="flex flex-col sm:flex-row justify-between gap-4 pt-4 border-t border-stone-900">
                      <div>
                        {editingMaster.id && (
                          deletingMasterId === editingMaster.id ? (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteMaster(editingMaster.id)}
                                className="flex items-center justify-center bg-red-600 hover:bg-red-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all animate-pulse"
                              >
                                <span>Точно удалить мастера?</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingMasterId(null)}
                                className="flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-300 px-3 py-2.5 rounded-xl text-xs font-bold transition-all"
                              >
                                <span>Отмена</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingMasterId(editingMaster.id)}
                              className="flex items-center justify-center gap-1.5 bg-red-950/20 hover:bg-red-500 hover:text-black border border-red-900/30 rounded-xl text-red-400 px-4 py-2.5 text-xs font-bold transition-all"
                              id="btn-delete-master-id"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Удалить мастера</span>
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex gap-3 justify-end">
                        <button
                          type="button"
                          onClick={() => { setEditingMaster(null); setSelectedMasterId(""); setDeletingMasterId(null); }}
                          className="bg-stone-950 hover:bg-stone-900 border border-stone-850 hover:border-stone-800 text-stone-400 hover:text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase transition-all"
                          id="btn-cancel-master-edit"
                        >
                          Отмена
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleSaveMaster}
                          disabled={isSavingMaster}
                          className="bg-amber-500 hover:bg-amber-600 disabled:bg-stone-800 text-black px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wide transition-all"
                          id="btn-save-master-edit"
                        >
                          {isSavingMaster ? "Сохранение..." : (editingMaster.id ? "Сохранить изменения" : "Создать профиль")}
                        </button>
                      </div>
                    </div>

                  </div>
                ) : (
                  <div className="bg-stone-900/10 border border-stone-900 p-8 rounded-2xl text-center">
                    <p className="text-stone-500">Выберите мастера из списка слева, чтобы отредактировать график его работы, личные данные или прайс-лист.</p>
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* TAB 4: SERVICES CATALOGUE */}
        {activeTab === 'services' && (
          <div className="space-y-6" id="admin-tab-services">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-display text-xl font-bold">Каталог Услуг барбершопа</h3>
                <p className="text-stone-500 text-sm mt-0.5 font-light">Добавляйте и редактируйте услуги, цены и их длительность.</p>
              </div>
              
              <button
                onClick={handleCreateServiceInit}
                className="flex items-center space-x-2 bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold font-mono uppercase tracking-wider px-4 py-2.5 rounded-xl transition-all shadow-md"
                id="btn-create-service-init"
              >
                <Plus className="w-4 h-4" />
                <span>Добавить услугу</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Service forms */}
              <div className="lg:col-span-8 space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  {services.map((service) => (
                    <div 
                      key={service.id}
                      className="flex flex-col sm:flex-row justify-between sm:items-center p-5 bg-stone-900/20 border border-stone-900 hover:border-stone-850 rounded-2xl gap-4 transition-all"
                      id={`service-row-${service.id}`}
                    >
                      <div className="space-y-1">
                        <span className="font-bold text-white text-base block">{service.name}</span>
                        <span className="text-stone-400 text-xs block font-light leading-relaxed max-w-xl">{service.description}</span>
                        
                        <div className="flex items-center space-x-4 pt-1 text-xs font-mono text-stone-500">
                          <span>Длительность: <b>{service.duration} мин.</b></span>
                          <span>•</span>
                          <span>Стоимость: <b>{service.price} €</b></span>
                        </div>
                      </div>

                      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-end gap-3 shrink-0">
                        {/* Toggle switch */}
                        <div className="flex items-center space-x-2">
                          <span className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${service.enabled !== false ? 'text-emerald-400' : 'text-stone-500'}`}>
                            {service.enabled !== false ? 'Активна' : 'Выкл'}
                          </span>
                          <button
                            onClick={() => handleToggleServiceStatus(service)}
                            className={`relative inline-flex h-5.5 w-9.5 shrink-0 cursor-pointer rounded-full border border-stone-800 transition-colors duration-150 ease-in-out focus:outline-none ${service.enabled !== false ? 'bg-emerald-500/20 border-emerald-500/30' : 'bg-stone-950'}`}
                            title={service.enabled !== false ? "Деактивировать услугу" : "Активировать услугу"}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full shadow ring-0 transition duration-150 ease-in-out ${service.enabled !== false ? 'bg-emerald-400 translate-x-4' : 'bg-stone-600 translate-x-0.5'}`}
                              style={{ marginTop: '0.5px' }}
                            />
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditService(service)}
                            className="flex items-center justify-center gap-1 bg-stone-950 hover:bg-stone-900 border border-stone-850 hover:border-stone-800 text-stone-300 hover:text-amber-400 px-3 py-2 rounded-xl text-xs font-bold transition-all"
                            id={`btn-edit-service-id-${service.id}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Правка</span>
                          </button>
                          
                          {deletingServiceId === service.id ? (
                            <div className="flex gap-1">
                              <button
                                onClick={() => handleDeleteService(service.id)}
                                className="flex items-center justify-center bg-red-600 hover:bg-red-700 text-white px-2.5 py-2 rounded-xl text-xs font-bold transition-all animate-pulse"
                                title="Действительно удалить услугу?"
                              >
                                <span>Точно</span>
                              </button>
                              <button
                                onClick={() => setDeletingServiceId(null)}
                                className="flex items-center justify-center bg-stone-800 hover:bg-stone-700 text-stone-300 px-2 rounded-xl text-xs font-bold transition-all"
                              >
                                <span>Отмена</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setDeletingServiceId(service.id)}
                              className="flex items-center justify-center gap-1 bg-red-950/10 hover:bg-red-500 hover:text-black border border-red-950/20 rounded-xl text-red-400 px-3 py-2 text-xs font-bold transition-all"
                              id={`btn-delete-service-id-${service.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Удалить</span>
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              </div>

              {/* Service Create/Edit details bar */}
              <div className="lg:col-span-4">
                {editingService ? (
                  <div className="bg-stone-900/20 border border-stone-900 p-6 rounded-2xl space-y-4" id="service-edit-box">
                    <h4 className="text-sm font-mono tracking-wider uppercase text-amber-400 border-b border-stone-900 pb-2.5">
                      {editingService.id ? "Редактировать услугу" : "Добавить услугу"}
                    </h4>

                    <div className="space-y-4 text-sm">
                      <div className="space-y-1.5">
                        <label className="text-xs text-stone-400 block font-mono">НАЗВАНИЕ УСЛУГИ *</label>
                        <input
                          type="text"
                          required
                          value={editingService.name || ""}
                          onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                          placeholder="Мужская стрижка ножницами"
                          className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-2.5 text-stone-200 placeholder-stone-700 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                          id="edit-service-name"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs text-stone-400 block font-mono">ЦЕНА (€) *</label>
                          <input
                            type="number"
                            required
                            value={editingService.price || 0}
                            onChange={(e) => setEditingService({ ...editingService, price: parseInt(e.target.value) || 0 })}
                            className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-2.5 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                            id="edit-service-price"
                          />
                        </div>
                        
                        <div className="space-y-1.5">
                          <label className="text-xs text-stone-400 block font-mono">ВРЕМЯ (МИН) *</label>
                          <input
                            type="number"
                            required
                            value={editingService.duration || 0}
                            onChange={(e) => setEditingService({ ...editingService, duration: parseInt(e.target.value) || 0 })}
                            className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-2.5 text-stone-200 focus:outline-none focus:border-amber-500/50 text-sm font-semibold"
                            id="edit-service-duration"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-stone-400 block font-mono">ОПИСАНИЕ УСЛУГИ</label>
                        <textarea
                          rows={3}
                          value={editingService.description || ""}
                          onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                          placeholder="Короткое описание процедуры для карточки..."
                          className="w-full bg-stone-950 border border-stone-850 rounded-xl px-4 py-2.5 text-stone-200 placeholder-stone-700 focus:outline-none focus:border-amber-500/50 text-xs leading-relaxed"
                          id="edit-service-desc"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2.5 justify-end pt-3 border-t border-stone-900">
                      <button
                        onClick={() => setEditingService(null)}
                        className="bg-stone-950 hover:bg-stone-900 border border-stone-850 text-stone-400 hover:text-white px-4 py-2 rounded-xl text-xs uppercase font-bold"
                        id="btn-cancel-service"
                      >
                        Отмена
                      </button>
                      
                      <button
                        onClick={handleSaveService}
                        disabled={isSavingService || !editingService.name || !editingService.price}
                        className="bg-amber-500 hover:bg-amber-600 disabled:bg-stone-850 text-black px-5 py-2 rounded-xl text-xs uppercase font-bold tracking-wide"
                        id="btn-save-service"
                      >
                        {isSavingService ? "..." : "Сохранить"}
                      </button>
                    </div>

                  </div>
                ) : (
                  <div className="bg-stone-900/10 border border-stone-900 p-6 rounded-2xl text-center">
                    <p className="text-stone-500 text-xs font-light">Выберите услугу из списка или нажмите кнопку «Добавить», чтобы настроить параметры.</p>
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {activeTab === 'telegram' && (
          <div className="space-y-6" id="admin-tab-telegram">
            <div>
              <h3 className="font-display text-xl font-bold">Интеграция с Telegram</h3>
              <p className="text-stone-500 text-sm mt-0.5 font-light font-display">Настройка и тестирование интерактивного Telegram-бота для администраторов.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Settings list */}
              <div className="lg:col-span-8 space-y-6">
                <div className="bg-stone-900/20 border border-stone-900 p-6 rounded-3xl space-y-6">
                  <h4 className="font-display font-bold text-white text-base">Оповещения в Телеграм</h4>
                  <div className="w-8 h-0.5 bg-amber-500 rounded-full" />
                  
                  <div className="space-y-4">
                    {/* Toggle: notifyNewBookings */}
                    <div className="flex items-center justify-between p-5 bg-stone-950/60 rounded-2xl border border-stone-900">
                      <div>
                        <span className="font-bold text-white text-sm block">Оповещать о новых записях</span>
                        <span className="text-stone-500 text-xs font-light mt-0.5 block leading-relaxed">Отправлять мгновенные карточки клиентов при бронировании на сайте</span>
                      </div>
                      <button
                        onClick={() => handleToggleSetting('notifyNewBookings')}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-stone-800 transition-colors duration-150 ease-in-out focus:outline-none ${tgSettings.notifyNewBookings ? 'bg-amber-500/20 border-amber-500/30' : 'bg-stone-900'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow ring-0 transition duration-150 ease-in-out ${tgSettings.notifyNewBookings ? 'bg-amber-400 translate-x-5.5' : 'bg-stone-600 translate-x-0.5'}`}
                          style={{ marginTop: '3px' }}
                        />
                      </button>
                    </div>

                    {/* Toggle: notifyCancellations */}
                    <div className="flex items-center justify-between p-5 bg-stone-950/60 rounded-2xl border border-stone-900">
                      <div>
                        <span className="font-bold text-white text-sm block">Оповещать об отменах и правках</span>
                        <span className="text-stone-500 text-xs font-light mt-0.5 block leading-relaxed">Отправлять уведомления об изменении статуса или удалении записи</span>
                      </div>
                      <button
                        onClick={() => handleToggleSetting('notifyCancellations')}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-stone-800 transition-colors duration-150 ease-in-out focus:outline-none ${tgSettings.notifyCancellations ? 'bg-amber-500/20 border-amber-500/30' : 'bg-stone-900'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow ring-0 transition duration-150 ease-in-out ${tgSettings.notifyCancellations ? 'bg-amber-400 translate-x-5.5' : 'bg-stone-600 translate-x-0.5'}`}
                          style={{ marginTop: '3px' }}
                        />
                      </button>
                    </div>

                    {/* Toggle: autoConfirmEmails */}
                    <div className="flex items-center justify-between p-5 bg-stone-950/60 rounded-2xl border border-stone-900">
                      <div>
                        <span className="font-bold text-white text-sm block">Автоматически подтверждать по Email</span>
                        <span className="text-stone-500 text-xs font-light mt-0.5 block leading-relaxed">Автоматическая отправка писем подтверждения записей</span>
                      </div>
                      <button
                        onClick={() => handleToggleSetting('autoConfirmEmails')}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-stone-800 transition-colors duration-150 ease-in-out focus:outline-none ${tgSettings.autoConfirmEmails ? 'bg-amber-500/20 border-amber-500/30' : 'bg-stone-900'}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow ring-0 transition duration-150 ease-in-out ${tgSettings.autoConfirmEmails ? 'bg-amber-400 translate-x-5.5' : 'bg-stone-600 translate-x-0.5'}`}
                          style={{ marginTop: '3px' }}
                        />
                      </button>
                    </div>
                  </div>
                </div>

              </div>

              {/* Bot status / Testing connection */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-stone-900/20 border border-stone-900 p-6 rounded-3xl space-y-4">
                  <h4 className="font-display font-bold text-white text-sm uppercase tracking-wider text-amber-400">Параметры Бота</h4>
                  <div className="w-8 h-0.5 bg-amber-400 rounded-full" />
                  
                  <div className="space-y-4 text-xs font-mono text-stone-400">
                    <div>
                      <span className="text-stone-500 block">ТОКЕН БОТА:</span>
                      <span className="text-white font-semibold break-all">{tgConfig.botToken}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">DEFAULT CHAT ID:</span>
                      <span className="text-white font-semibold">{tgConfig.chatId}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">URL ПРИЛОЖЕНИЯ:</span>
                      <span className="text-amber-500 break-all">{tgConfig.appUrl || "не задан (локальный режим)"}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-stone-900">
                    <button
                      onClick={handleTestTelegram}
                      disabled={isTestingTg}
                      className="w-full flex items-center justify-center space-x-2 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-800 text-black py-3 rounded-2xl font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/10 transition-all"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>{isTestingTg ? "Проверка..." : "Тестировать бота"}</span>
                    </button>

                    {tgTestStatus.msg && (
                      <div className={`mt-4 p-3 rounded-xl border text-xs font-light leading-relaxed ${
                        tgTestStatus.type === 'success' 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                          : 'bg-red-500/10 text-red-400 border-red-500/20'
                      }`}>
                        {tgTestStatus.msg}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}



        {tempImageSrc && editingMaster && (
          <AvatarCropper 
            imageSrc={tempImageSrc}
            onCrop={(croppedBase64) => {
              setEditingMaster({ ...editingMaster, avatar: croppedBase64 });
              setTempImageSrc(null);
            }}
            onCancel={() => setTempImageSrc(null)}
          />
        )}

      </div>
    </div>
  );
}

interface AvatarCropperProps {
  imageSrc: string;
  onCrop: (croppedBase64: string) => void;
  onCancel: () => void;
}

function AvatarCropper({ imageSrc, onCrop, onCancel }: AvatarCropperProps) {
  const [box, setBox] = useState({ x: 60, y: 60, size: 200 });
  const [activeHandle, setActiveHandle] = useState<'move' | 'se' | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const handleMouseDown = (e: React.MouseEvent, type: 'move' | 'se') => {
    e.preventDefault();
    setActiveHandle(type);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!activeHandle || !containerRef.current) return;
    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;
    const containerRect = containerRef.current.getBoundingClientRect();

    if (activeHandle === 'move') {
      setBox(prev => {
        let newX = prev.x + deltaX;
        let newY = prev.y + deltaY;
        // Keep within bounds of container
        newX = Math.max(0, Math.min(newX, containerRect.width - prev.size));
        newY = Math.max(0, Math.min(newY, containerRect.height - prev.size));
        return { ...prev, x: newX, y: newY };
      });
    } else if (activeHandle === 'se') {
      setBox(prev => {
        // Square aspect ratio crop: increase size by the maximum of deltaX and deltaY
        const delta = Math.max(deltaX, deltaY);
        let newSize = prev.size + delta;
        newSize = Math.max(60, Math.min(newSize, containerRect.width - prev.x, containerRect.height - prev.y));
        return { ...prev, size: newSize };
      });
    }
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setActiveHandle(null);
  };

  useEffect(() => {
    if (activeHandle) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [activeHandle, dragStart]);

  const handleApply = () => {
    if (!imgRef.current || !containerRef.current) return;
    const img = imgRef.current;
    
    // Create virtual canvas
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Compute original image dimensions and rendering proportions
    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;
    const renderWidth = img.clientWidth;
    const renderHeight = img.clientHeight;

    const scaleX = naturalWidth / renderWidth;
    const scaleY = naturalHeight / renderHeight;

    // Crop box coordinates relative to original natural image dimensions
    const cropSourceX = box.x * scaleX;
    const cropSourceY = box.y * scaleY;
    const cropSourceSize = box.size * scaleX;

    ctx.drawImage(
      img,
      cropSourceX,
      cropSourceY,
      cropSourceSize,
      cropSourceSize,
      0,
      0,
      300,
      300
    );

    const croppedBase64 = canvas.toDataURL('image/jpeg', 0.9);
    onCrop(croppedBase64);
  };

  return (
    <div className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4">
      <div className="bg-stone-900 border border-stone-800 rounded-3xl p-6 max-w-md w-full space-y-6 shadow-2xl">
        <div className="text-center">
          <h3 className="font-display text-lg font-bold text-white">Редактирование Аватарки</h3>
          <p className="text-xs text-stone-400 mt-1 leading-relaxed">
            Перетаскивайте рамку за центр, чтобы выбрать область. Тяните за золотой угол <b>(↘)</b> внизу справа, чтобы изменить размер.
          </p>
        </div>

        {/* Workspace Canvas Container */}
        <div 
          ref={containerRef}
          className="relative w-[320px] h-[320px] mx-auto bg-stone-950 overflow-hidden border border-stone-800 rounded-2xl select-none"
        >
          <img 
            ref={imgRef}
            src={imageSrc} 
            alt="Original Upload" 
            className="w-full h-full object-contain pointer-events-none"
          />

          {/* Dark Overlay mask around crop frame */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute bg-black/75" style={{ left: 0, top: 0, right: 0, height: `${box.y}px` }} />
            <div className="absolute bg-black/75" style={{ left: 0, bottom: 0, right: 0, height: `${320 - box.y - box.size}px` }} />
            <div className="absolute bg-black/75" style={{ left: 0, top: `${box.y}px`, width: `${box.x}px`, height: `${box.size}px` }} />
            <div className="absolute bg-black/75" style={{ right: 0, top: `${box.y}px`, width: `${320 - box.x - box.size}px`, height: `${box.size}px` }} />
          </div>

          {/* Crop Draggable frame */}
          <div 
            className="absolute border-2 border-amber-500 shadow-2xl cursor-move touch-none"
            style={{ 
              left: `${box.x}px`, 
              top: `${box.y}px`, 
              width: `${box.size}px`, 
              height: `${box.size}px` 
            }}
            onMouseDown={(e) => handleMouseDown(e, 'move')}
          >
            {/* Grid helper lines */}
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-20 pointer-events-none">
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-white" />
              <div className="border-r border-white" />
              <div className="border-none" />
            </div>

            {/* Corner Resize Handle */}
            <div 
              className="absolute bottom-0 right-0 w-7 h-7 bg-amber-500 rounded-bl-lg cursor-se-resize flex items-center justify-center border-t border-l border-amber-600 shadow-lg"
              onMouseDown={(e) => {
                e.stopPropagation();
                handleMouseDown(e, 'se');
              }}
              title="Тяните для изменения размера"
            >
              <span className="text-[10px] text-black font-extrabold select-none">↘</span>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-stone-950 hover:bg-stone-850 border border-stone-800 text-stone-400 hover:text-white py-3 rounded-xl text-xs font-bold uppercase transition-all"
          >
            Отмена
          </button>
          
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 bg-amber-500 hover:bg-amber-600 text-black py-3 rounded-xl text-xs font-bold uppercase tracking-wide transition-all shadow-md shadow-amber-500/10"
          >
            Применить
          </button>
        </div>
      </div>
    </div>
  );
}
