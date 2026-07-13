import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, getDoc, doc, setDoc, deleteDoc, updateDoc, writeBatch } from "firebase/firestore";
import { Service, Master, Booking, Stats } from "./src/types";

const app = express();
const PORT = 3000;

// Body parser
app.use(express.json());

// Fallback DB definition (pre-seeded defaults)
const DB_FILE = path.join(process.cwd(), "db.json");
const HARDCODED_DEFAULTS = {
  services: [
    {
      id: "s1",
      name: "Мужская стрижка",
      price: 35,
      duration: 45,
      description: "Классическая или современная стрижка, мытье головы премиальным шампунем, укладка премиум-стайлингом и легкий массаж головы."
    },
    {
      id: "s2",
      name: "Стрижка бороды и усов",
      price: 20,
      duration: 30,
      description: "Оформление бороды ножницами и триммером, создание четких контуров с помощью шейвера или бритвы, уход за кожей фирменным маслом."
    },
    {
      id: "s3",
      name: "Стрижка + Уход за бородой",
      price: 50,
      duration: 75,
      description: "Полный комплекс услуг по уходу за волосами и бородой. Идеальный выбор для поддержания стиля. Выгодная стоимость на комбо."
    },
    {
      id: "s4",
      name: "Королевское бритье бритвой",
      price: 40,
      duration: 50,
      description: "Традиционный премиум-ритуал бритья опасным лезвием с распаривающими горячими компрессами, пеной высокого качества и кремами."
    },
    {
      id: "s5",
      name: "Комплексный уход лица (Black Mask)",
      price: 25,
      duration: 40,
      description: "Глубокое очищение пор, удаление загрязнений, увлажнение кожи лица горячим паром и профессиональными средствами мужского ухода."
    }
  ] as Service[],
  masters: [
    {
      id: "m1",
      name: "Алекс Вайб",
      title: "Арт-директор / Топ-мастер",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=400",
      rating: 4.9,
      reviewsCount: 142,
      workingDays: [1, 3, 4, 5, 6, 0], // Closed on Tuesdays (2)
      workingHours: { start: "10:00", end: "20:00" },
      services: ["s1", "s2", "s3", "s4", "s5"],
      customServices: [
        { serviceId: "s1", price: 35, duration: 45, enabled: true },
        { serviceId: "s2", price: 20, duration: 30, enabled: true },
        { serviceId: "s3", price: 50, duration: 75, enabled: true },
        { serviceId: "s4", price: 40, duration: 50, enabled: true },
        { serviceId: "s5", price: 25, duration: 40, enabled: true }
      ]
    },
    {
      id: "m2",
      name: "Дэн Миллер",
      title: "Старший барбер",
      avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=400",
      rating: 4.8,
      reviewsCount: 98,
      workingDays: [1, 3, 4, 5, 6], // Mon, Wed, Thu, Fri, Sat
      workingHours: { start: "11:00", end: "20:00" },
      services: ["s1", "s2", "s3"],
      customServices: [
        { serviceId: "s1", price: 32, duration: 40, enabled: true },
        { serviceId: "s2", price: 18, duration: 25, enabled: true },
        { serviceId: "s3", price: 45, duration: 60, enabled: true }
      ]
    },
    {
      id: "m3",
      name: "Макс Круз",
      title: "Младший барбер",
      avatar: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&q=80&w=400",
      rating: 4.7,
      reviewsCount: 54,
      workingDays: [3, 4, 5, 6, 0], // Wed, Thu, Fri, Sat, Sun
      workingHours: { start: "10:00", end: "19:00" },
      services: ["s1", "s2", "s5"],
      customServices: [
        { serviceId: "s1", price: 28, duration: 45, enabled: true },
        { serviceId: "s2", price: 15, duration: 30, enabled: true },
        { serviceId: "s5", price: 20, duration: 35, enabled: true }
      ]
    }
  ] as Master[],
  bookings: [] as Booking[],
  telegramSubscribers: [] as any[],
  telegramSettings: {
    notifyNewBookings: true,
    notifyCancellations: true,
    autoConfirmEmails: true
  }
};

let defaultDb = { ...HARDCODED_DEFAULTS };

if (fs.existsSync(DB_FILE)) {
  try {
    const fileContent = fs.readFileSync(DB_FILE, "utf-8");
    if (fileContent.trim()) {
      defaultDb = JSON.parse(fileContent);
    }
  } catch (err) {
    console.error("Error reading db.json, falling back to defaults:", err);
  }
}

// Defensive initialization for new properties
if (!defaultDb.telegramSubscribers) {
  defaultDb.telegramSubscribers = [];
}
if (!defaultDb.telegramSettings) {
  defaultDb.telegramSettings = {
    notifyNewBookings: true,
    notifyCancellations: true,
    autoConfirmEmails: true
  };
}

function saveLocalDb() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(defaultDb, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing db.json:", err);
  }
}

// Firestore Initialization Helper
let firestoreDb: any = null;

function getFirestoreDb() {
  if (!firestoreDb) {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      try {
        const config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
        const app = initializeApp({
          apiKey: config.apiKey,
          authDomain: config.authDomain,
          projectId: config.projectId,
          storageBucket: config.storageBucket,
          messagingSenderId: config.messagingSenderId,
          appId: config.appId
        });
        firestoreDb = getFirestore(app, config.firestoreDatabaseId);
        console.log("[Firestore] Connected successfully with Database ID:", config.firestoreDatabaseId);
      } catch (err) {
        console.error("[Firestore] Initialization error:", err);
      }
    } else {
      console.warn("[Firestore] firebase-applet-config.json not found!");
    }
  }
  return firestoreDb;
}

// Ensure database is seeded with defaults if collections are empty
async function ensureDbSeeded() {
  const fDb = getFirestoreDb();
  if (!fDb) return;

  try {
    // 1. Seed services if empty
    const servicesRef = collection(fDb, "services");
    const servicesSnap = await getDocs(servicesRef);
    if (servicesSnap.empty) {
      console.log("[Firestore] Seeding default services...");
      const batch = writeBatch(fDb);
      for (const service of defaultDb.services) {
        batch.set(doc(fDb, "services", service.id), service);
      }
      await batch.commit();
    }

    // 2. Seed masters if empty
    const mastersRef = collection(fDb, "masters");
    const mastersSnap = await getDocs(mastersRef);
    if (mastersSnap.empty) {
      console.log("[Firestore] Seeding default masters...");
      const batch = writeBatch(fDb);
      for (const master of defaultDb.masters) {
        batch.set(doc(fDb, "masters", master.id), master);
      }
      await batch.commit();
    }
    console.log("[Firestore] Seeding verification complete.");
  } catch (err) {
    console.error("[Firestore] Seeding failed:", err);
  }
}

// Database query helpers
async function getMasters(): Promise<Master[]> {
  const fDb = getFirestoreDb();
  if (!fDb) return defaultDb.masters;
  try {
    const snap = await getDocs(collection(fDb, "masters"));
    const list: Master[] = [];
    snap.forEach((docSnap: any) => {
      list.push(docSnap.data() as Master);
    });
    return list;
  } catch (err) {
    console.error("Error loading masters from Firestore:", err);
    return defaultDb.masters;
  }
}

async function saveMaster(master: Master): Promise<void> {
  const index = defaultDb.masters.findIndex(m => m.id === master.id);
  if (index !== -1) {
    defaultDb.masters[index] = master;
  } else {
    defaultDb.masters.push(master);
  }
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await setDoc(doc(fDb, "masters", master.id), master, { merge: true });
    } catch (err) {
      console.error("[Firestore] Error saving master, fell back to local store:", err);
    }
  }
}

async function deleteMaster(id: string): Promise<void> {
  defaultDb.masters = defaultDb.masters.filter(m => m.id !== id);
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await deleteDoc(doc(fDb, "masters", id));
    } catch (err) {
      console.error("[Firestore] Error deleting master, fell back to local store:", err);
    }
  }
}

async function getServices(): Promise<Service[]> {
  const fDb = getFirestoreDb();
  if (!fDb) return defaultDb.services;
  try {
    const snap = await getDocs(collection(fDb, "services"));
    const list: Service[] = [];
    snap.forEach((docSnap: any) => {
      list.push(docSnap.data() as Service);
    });
    return list;
  } catch (err) {
    console.error("Error loading services from Firestore:", err);
    return defaultDb.services;
  }
}

async function saveService(service: Service): Promise<void> {
  const index = defaultDb.services.findIndex(s => s.id === service.id);
  if (index !== -1) {
    defaultDb.services[index] = service;
  } else {
    defaultDb.services.push(service);
  }
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await setDoc(doc(fDb, "services", service.id), service, { merge: true });
    } catch (err) {
      console.error("[Firestore] Error saving service, fell back to local store:", err);
    }
  }
}

async function deleteService(id: string): Promise<void> {
  defaultDb.services = defaultDb.services.filter(s => s.id !== id);
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await deleteDoc(doc(fDb, "services", id));
    } catch (err) {
      console.error("[Firestore] Error deleting service, fell back to local store:", err);
    }
  }
}

async function getBookings(): Promise<Booking[]> {
  const fDb = getFirestoreDb();
  if (!fDb) return defaultDb.bookings;
  try {
    const snap = await getDocs(collection(fDb, "bookings"));
    const list: Booking[] = [];
    snap.forEach((docSnap: any) => {
      list.push(docSnap.data() as Booking);
    });
    return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  } catch (err) {
    console.error("Error loading bookings from Firestore:", err);
    return defaultDb.bookings;
  }
}

async function saveBooking(booking: Booking): Promise<void> {
  defaultDb.bookings.push(booking);
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await setDoc(doc(fDb, "bookings", booking.id), booking);
    } catch (err) {
      console.error("[Firestore] Error saving booking, fell back to local store:", err);
    }
  }
}

async function updateBookingStatus(id: string, status: string): Promise<Booking | null> {
  const b = defaultDb.bookings.find(x => x.id === id);
  if (b) {
    b.status = status as any;
    saveLocalDb();
  }

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      const ref = doc(fDb, "bookings", id);
      await updateDoc(ref, { status });
    } catch (err) {
      console.error("[Firestore] Error updating booking status, fell back to local store:", err);
    }
  }
  return b;
}

async function deleteBooking(id: string): Promise<void> {
  defaultDb.bookings = defaultDb.bookings.filter(b => b.id !== id);
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await deleteDoc(doc(fDb, "bookings", id));
    } catch (err) {
      console.error("[Firestore] Error deleting booking, fell back to local store:", err);
    }
  }
}

async function clearAllBookings(): Promise<void> {
  defaultDb.bookings = [];
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      const snap = await getDocs(collection(fDb, "bookings"));
      const promises: any[] = [];
      snap.forEach((docSnap: any) => {
        promises.push(deleteDoc(docSnap.ref));
      });
      await Promise.all(promises);
    } catch (err) {
      console.error("[Firestore] Error clearing bookings collection:", err);
    }
  }
}

// API Routes

// 1. Masters (Barbers)
app.get("/api/masters", async (req, res) => {
  const list = await getMasters();
  res.json(list);
});

app.post("/api/masters", async (req, res) => {
  const updatedMaster: Master = req.body;
  if (!updatedMaster.id) {
    updatedMaster.id = "m_" + Date.now();
  }
  await saveMaster(updatedMaster);
  res.json(updatedMaster);
});

app.delete("/api/masters/:id", async (req, res) => {
  const { id } = req.params;
  await deleteMaster(id);
  res.json({ success: true });
});

// 2. Services
app.get("/api/services", async (req, res) => {
  const list = await getServices();
  res.json(list);
});

app.post("/api/services", async (req, res) => {
  const service: Service = req.body;
  if (!service.name || !service.price) {
    res.status(400).json({ error: "Service name and price are required" });
    return;
  }
  const isNew = !service.id;
  if (!service.id) {
    service.id = "s_" + Date.now();
    service.enabled = true;
  }
  await saveService(service);

  // Telegram notification for new services disabled per barber requests

  res.json(service);
});

app.delete("/api/services/:id", async (req, res) => {
  const { id } = req.params;
  await deleteService(id);
  res.json({ success: true });
});

// 3. Bookings
app.get("/api/bookings", async (req, res) => {
  const list = await getBookings();
  res.json(list);
});

app.post("/api/bookings", async (req, res) => {
  const { masterId, serviceId, clientName, clientPhone, clientEmail, clientTelegram, date, time } = req.body;
  
  if (!masterId || !serviceId || !clientName || !clientPhone || !date || !time) {
    res.status(400).json({ error: "Все обязательные поля (Мастер, Услуга, Имя, Телефон, Дата, Время) должны быть заполнены" });
    return;
  }

  const masters = await getMasters();
  const services = await getServices();
  const master = masters.find(m => m.id === masterId);
  const service = services.find(s => s.id === serviceId);

  if (!master || !service) {
    res.status(404).json({ error: "Выбранный мастер или услуга не найдены" });
    return;
  }

  let finalPrice = service.price;
  let finalDuration = service.duration;
  if (master.customServices) {
    const override = master.customServices.find(cs => cs.serviceId === serviceId);
    if (override && override.enabled) {
      if (override.price !== undefined && override.price !== null) {
        finalPrice = override.price;
      }
      if (override.duration !== undefined && override.duration !== null) {
        finalDuration = override.duration;
      }
    }
  }

  const newBooking: Booking = {
    id: "b_" + Math.random().toString(36).substring(2, 9),
    masterId,
    masterName: master.name,
    serviceId,
    serviceName: service.name,
    servicePrice: finalPrice,
    clientName,
    clientPhone: clientPhone || "",
    clientEmail: clientEmail || "",
    clientTelegram: clientTelegram || "",
    date,
    time,
    createdAt: new Date().toISOString(),
    status: "confirmed"
  };

  await saveBooking(newBooking);

  // Send Telegram Notification
  const notifyMsg = `🆕 <b>Новая запись!</b>\n\n👤 <b>Клиент:</b> ${newBooking.clientName}\n📞 <b>Телефон:</b> ${newBooking.clientPhone || "не указан"}\n💈 <b>Услуга:</b> ${newBooking.serviceName} (${newBooking.servicePrice}€)\n📅 <b>Дата:</b> ${newBooking.date}\n🕒 <b>Время:</b> ${newBooking.time}\n✂️ <b>Мастер:</b> ${newBooking.masterName}`;
  sendTelegramNotification('booking', notifyMsg, undefined, newBooking.masterId);

  res.status(201).json(newBooking);
});

app.patch("/api/bookings/:id", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const booking = await updateBookingStatus(id, status);
  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  // Send Telegram Notification
  const statusIcon = status === 'confirmed' ? '🟢' : status === 'cancelled' ? '🔴' : status === 'completed' ? '🔵' : '🟡';
  const statusName = status === 'confirmed' ? 'подтверждена' : status === 'cancelled' ? 'отменена' : status === 'completed' ? 'завершена' : status;
  const notifyMsg = `${statusIcon} <b>Статус записи изменен!</b>\n\n👤 <b>Клиент:</b> ${booking.clientName}\n📞 <b>Телефон:</b> ${booking.clientPhone || "не указан"}\n💈 <b>Услуга:</b> ${booking.serviceName}\n📅 <b>Дата:</b> ${booking.date}\n🕒 <b>Время:</b> ${booking.time}\n✂️ <b>Мастер:</b> ${booking.masterName}\n⚡️ <b>Новый статус:</b> ${statusName}`;
  sendTelegramNotification('booking', notifyMsg, undefined, booking.masterId);

  res.json(booking);
});

app.delete("/api/bookings/:id", async (req, res) => {
  const { id } = req.params;
  await deleteBooking(id);
  res.json({ success: true });
});

app.post("/api/bookings/clear", async (req, res) => {
  await clearAllBookings();
  res.json({ success: true });
});

// 4. Stats
app.get("/api/stats", async (req, res) => {
  const bookings = await getBookings();
  const masters = await getMasters();
  const totalBookings = bookings.length;
  const totalRevenue = bookings
    .filter(b => b.status === "confirmed" || b.status === "completed")
    .reduce((sum, b) => sum + b.servicePrice, 0);
  const activeMasters = masters.length;
  const pendingBookings = bookings.filter(b => b.status === "pending").length;

  res.json({
    totalBookings,
    totalRevenue,
    activeMasters,
    pendingBookings
  });
});

interface TelegramSubscriber {
  chatId: number;
  username?: string;
  firstName?: string;
  notifyNewServices: boolean;
  notifyBookings: boolean;
  selectedMasterId?: string;
}

async function getTelegramSubscribers(): Promise<TelegramSubscriber[]> {
  const fDb = getFirestoreDb();
  if (!fDb) {
    return defaultDb.telegramSubscribers || [];
  }
  try {
    const snap = await getDocs(collection(fDb, "telegram_subscribers"));
    const list: TelegramSubscriber[] = [];
    snap.forEach((docSnap: any) => {
      list.push(docSnap.data() as TelegramSubscriber);
    });
    return list;
  } catch (err) {
    console.error("Error loading subscribers from Firestore:", err);
    return defaultDb.telegramSubscribers || [];
  }
}

async function saveTelegramSubscriber(sub: TelegramSubscriber): Promise<void> {
  if (!defaultDb.telegramSubscribers) {
    defaultDb.telegramSubscribers = [];
  }
  const idx = defaultDb.telegramSubscribers.findIndex(s => s.chatId === sub.chatId);
  if (idx !== -1) {
    defaultDb.telegramSubscribers[idx] = sub;
  } else {
    defaultDb.telegramSubscribers.push(sub);
  }
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await setDoc(doc(fDb, "telegram_subscribers", sub.chatId.toString()), sub, { merge: true });
    } catch (err) {
      console.error("[Firestore] Error saving subscriber:", err);
    }
  }
}

async function getTelegramSettings() {
  const fDb = getFirestoreDb();
  if (!fDb) {
    return defaultDb.telegramSettings;
  }
  try {
    const docSnap = await getDoc(doc(fDb, "settings", "telegram"));
    if (docSnap.exists()) {
      return docSnap.data();
    }
  } catch (err) {
    console.error("Error reading telegram settings from Firestore:", err);
  }
  return defaultDb.telegramSettings;
}

async function saveTelegramSettings(settings: any) {
  defaultDb.telegramSettings = settings;
  saveLocalDb();

  const fDb = getFirestoreDb();
  if (fDb) {
    try {
      await setDoc(doc(fDb, "settings", "telegram"), settings, { merge: true });
    } catch (err) {
      console.error("[Firestore] Error saving telegram settings:", err);
    }
  }
}

async function sendTelegramNotification(type: 'new_service' | 'booking', text: string, replyMarkup?: any, masterId?: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;

  try {
    const subs = await getTelegramSubscribers();
    const targets = subs.filter(s => {
      if (type === 'new_service') return s.notifyNewServices;
      if (type === 'booking') {
        if (!s.notifyBookings) return false;
        if (s.selectedMasterId && s.selectedMasterId !== 'all' && masterId && s.selectedMasterId !== masterId) {
          return false;
        }
        return true;
      }
      return false;
    });

    for (const target of targets) {
      await callTelegram(token, 'sendMessage', {
        chat_id: target.chatId,
        text: text,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      });
    }
  } catch (err) {
    console.error("[Telegram Notification] Failed to send notification:", err);
  }
}

async function callTelegram(token: string, method: string, body: any): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      console.error(`[Telegram API Error] Method: ${method}, Status: ${res.status}`);
      const errJson = await res.json().catch(() => ({}));
      console.error(`[Telegram API Error Details]:`, errJson);
    }
    return res.ok;
  } catch (err) {
    console.error(`[Telegram API Exception] Method: ${method}, Error:`, err);
    return false;
  }
}

let tgBotOffset = 0;
let tgBotActive = false;

async function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.warn("[Telegram Bot] TELEGRAM_BOT_TOKEN is not defined in .env. Bot will not run.");
    return;
  }

  // Clear webhook first to avoid getUpdates conflicts
  console.log("[Telegram Bot] Clearing webhook before starting polling...");
  await callTelegram(token, 'deleteWebhook', { drop_pending_updates: true });

  tgBotActive = true;
  console.log("[Telegram Bot] Starting long polling...");
  runTelegramPolling(token);
}

async function runTelegramPolling(token: string) {
  while (tgBotActive) {
    try {
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${tgBotOffset}&timeout=15`;
      const response = await fetch(url);
      if (!response.ok) {
        if (response.status === 409) {
          console.warn("[Telegram Bot] Polling conflict (409). Clearing webhook and retrying in 5s...");
          await callTelegram(token, 'deleteWebhook', { drop_pending_updates: true });
          await new Promise(resolve => setTimeout(resolve, 5000));
          continue;
        }
        console.error(`[Telegram Bot] Error fetching updates: ${response.status} ${response.statusText}`);
        await new Promise(resolve => setTimeout(resolve, 10000));
        continue;
      }
      const data = await response.json();
      if (data.ok && data.result && data.result.length > 0) {
        for (const update of data.result) {
          tgBotOffset = update.update_id + 1;
          await handleTelegramUpdate(token, update);
        }
      }
    } catch (err) {
      console.error("[Telegram Bot] Error in polling loop:", err);
      await new Promise(resolve => setTimeout(resolve, 10000));
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

function formatDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizeDate(dStr: string): string {
  if (!dStr) return "";
  const cleaned = dStr.trim();
  // If format is DD.MM.YYYY (e.g. 16.07.2026)
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length === 3) {
      const day = parts[0].padStart(2, '0');
      const month = parts[1].padStart(2, '0');
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  // If format is YYYY-MM-DD (e.g. 2026-07-16)
  if (cleaned.includes('-')) {
    const parts = cleaned.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const month = parts[1].padStart(2, '0');
      const day = parts[2].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }
  return cleaned;
}

async function getTodayStats(selectedMasterId: string = 'all'): Promise<string> {
  const allBookings = await getBookings();
  const todayStr = formatDateStr(new Date());
  
  let todayBookings = allBookings.filter(b => normalizeDate(b.date) === normalizeDate(todayStr));
  if (selectedMasterId !== 'all') {
    todayBookings = todayBookings.filter(b => b.masterId === selectedMasterId);
  }

  const confirmed = todayBookings.filter(b => b.status === 'confirmed').length;
  const cancelled = todayBookings.filter(b => b.status === 'cancelled').length;
  const completed = todayBookings.filter(b => b.status === 'completed').length;
  const total = todayBookings.length;
  
  const activeBookings = todayBookings.filter(b => b.status === 'confirmed' || b.status === 'completed');
  const revenue = activeBookings.reduce((sum, b) => sum + (b.servicePrice || 0), 0);
  
  // Format Russian date nicely
  const parts = todayStr.split('-');
  const formattedDate = parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : todayStr;

  let text = '';
  if (selectedMasterId !== 'all') {
    const masters = await getMasters();
    const m = masters.find(ma => ma.id === selectedMasterId);
    const mName = m ? m.name : "мастера";
    text = `📈 <b>Ваша статистика на сегодня (${formattedDate}) – ${mName}:</b>\n\n`;
  } else {
    text = `📈 <b>Статистика салона на сегодня (${formattedDate}):</b>\n\n`;
  }
  
  text += `• Всего записей: <b>${total}</b>\n`;
  text += `• Ожидают визита: 🟢 <b>${confirmed}</b>\n`;
  text += `• Завершено: 🔵 <b>${completed}</b>\n`;
  text += `• Отменено: 🔴 <b>${cancelled}</b>\n`;
  text += `• Ожидаемая выручка: 💰 <b>${revenue}€</b>\n\n`;
  
  if (selectedMasterId === 'all') {
    // Break down by master
    const mastersData: { [name: string]: { count: number, rev: number } } = {};
    activeBookings.forEach(b => {
      const name = b.masterName || "Неизвестно";
      if (!mastersData[name]) {
        mastersData[name] = { count: 0, rev: 0 };
      }
      mastersData[name].count += 1;
      mastersData[name].rev += b.servicePrice || 0;
    });
    
    if (Object.keys(mastersData).length > 0) {
      text += `<b>По мастерам:</b>\n`;
      for (const [mName, mStats] of Object.entries(mastersData)) {
        text += `💈 <b>${mName}</b>: ${mStats.count} зап. (💰 ${mStats.rev}€)\n`;
      }
    } else {
      text += `<i>Записей у мастеров на сегодня пока нет.</i>`;
    }
  }
  
  return text;
}

async function sendStats(token: string, chatId: number, messageId?: number) {
  const subs = await getTelegramSubscribers();
  const sub = subs.find(s => s.chatId === chatId);
  const selectedMasterId = sub?.selectedMasterId || 'all';

  const text = await getTodayStats(selectedMasterId);
  const keyboard = {
    inline_keyboard: [
      [
        { text: "🔄 Обновить", callback_data: "menu_stats" },
        { text: "⬅️ Главное меню", callback_data: "menu_back" }
      ]
    ]
  };
  
  if (messageId) {
    await callTelegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else {
    await callTelegram(token, 'sendMessage', {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  }
}

async function handleTelegramUpdate(token: string, update: any) {
  if (update.message) {
    const chatId = update.message.chat.id;
    const text = update.message.text || '';
    const from = update.message.from || {};
    const username = from.username;
    const firstName = from.first_name;

    const subs = await getTelegramSubscribers();
    let sub = subs.find(s => s.chatId === chatId);
    if (!sub) {
      sub = {
        chatId,
        username: username || "",
        firstName: firstName || "",
        notifyNewServices: false,
        notifyBookings: true,
        selectedMasterId: 'all'
      };
      await saveTelegramSubscriber(sub);
    }

    if (text.startsWith('/start')) {
      const welcomeText = `👋 <b>Привет, ${firstName || 'барбер'}!</b>\n\nДобро пожаловать в Telegram-бот Vibe Barbershop.\n\nЗдесь ты можешь получать мгновенные уведомления о новых записях с возможностью подтвердить/отклонить их, смотреть расписание на любой день и видеть аналитику по выручке.`;
      const keyboard = {
        inline_keyboard: [
          [
            { text: "⚙️ Настройки", callback_data: "menu_settings" },
            { text: "📊 Статистика", callback_data: "menu_stats" }
          ],
          [
            { text: "📋 Записи на сегодня", callback_data: "menu_list" },
            { text: "📅 Выбрать день", callback_data: "menu_bookings" }
          ]
        ]
      };
      await callTelegram(token, 'sendMessage', {
        chat_id: chatId,
        text: welcomeText,
        parse_mode: 'HTML',
        reply_markup: keyboard
      });
    } else if (text.startsWith('/settings')) {
      await sendSettingsMenu(token, chatId, sub);
    } else if (text.startsWith('/list')) {
      await sendBookingsForDay(token, chatId, formatDateStr(new Date()));
    } else if (text.startsWith('/bookings')) {
      await sendBookingsMenu(token, chatId);
    } else if (text.startsWith('/stats')) {
      await sendStats(token, chatId);
    } else {
      const helpText = `❔ <b>Доступные команды:</b>\n\n/start - Главное меню\n/settings - Настройки уведомлений\n/list - Записи на сегодня\n/bookings - Просмотр записей по дням\n/stats - Статистика за сегодня`;
      await callTelegram(token, 'sendMessage', {
        chat_id: chatId,
        text: helpText,
        parse_mode: 'HTML'
      });
    }
  }

  if (update.callback_query) {
    const callbackId = update.callback_query.id;
    const chatId = update.callback_query.message.chat.id;
    const messageId = update.callback_query.message.message_id;
    const data = update.callback_query.data;
    const from = update.callback_query.from || {};

    const subs = await getTelegramSubscribers();
    let sub = subs.find(s => s.chatId === chatId);
    if (!sub) {
      sub = {
        chatId,
        username: from.username || "",
        firstName: from.first_name || "",
        notifyNewServices: false,
        notifyBookings: true,
        selectedMasterId: 'all'
      };
      await saveTelegramSubscriber(sub);
    }

    await callTelegram(token, 'answerCallbackQuery', { callback_query_id: callbackId });

    if (data === 'menu_settings') {
      await sendSettingsMenu(token, chatId, sub, messageId);
    } else if (data === 'menu_select_master') {
      await sendSelectMasterMenu(token, chatId, sub, messageId);
    } else if (data.startsWith('set_master:')) {
      const masterId = data.split(':')[1];
      sub.selectedMasterId = masterId;
      await saveTelegramSubscriber(sub);
      await sendSelectMasterMenu(token, chatId, sub, messageId);
    } else if (data === 'menu_list') {
      await sendBookingsForDay(token, chatId, formatDateStr(new Date()), messageId);
    } else if (data === 'menu_bookings') {
      await sendBookingsMenu(token, chatId, messageId);
    } else if (data === 'menu_stats') {
      await sendStats(token, chatId, messageId);
    } else if (data === 'menu_back') {
      const welcomeText = `👋 <b>Главное меню</b>\n\nДобро пожаловать в Telegram-бот Vibe Barbershop.`;
      const keyboard = {
        inline_keyboard: [
          [
            { text: "⚙️ Настройки", callback_data: "menu_settings" },
            { text: "📊 Статистика", callback_data: "menu_stats" }
          ],
          [
            { text: "📋 Записи на сегодня", callback_data: "menu_list" },
            { text: "📅 Выбрать день", callback_data: "menu_bookings" }
          ]
        ]
      };
      await callTelegram(token, 'editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: welcomeText,
        parse_mode: 'HTML',
        reply_markup: keyboard
      });
    } else if (data === 'toggle_bookings') {
      sub.notifyBookings = !sub.notifyBookings;
      await saveTelegramSubscriber(sub);
      await sendSettingsMenu(token, chatId, sub, messageId);
    } else if (data.startsWith('view_date:')) {
      const dateStr = data.split(':')[1];
      await sendBookingsForDay(token, chatId, dateStr, messageId);
    } else if (data.startsWith('confirm_booking:')) {
      const bookingId = data.split(':')[1];
      const b = await updateBookingStatus(bookingId, 'confirmed');
      if (b) {
        const text = `✅ <b>Запись подтверждена через Telegram-бот!</b>\n\n👤 <b>Клиент:</b> ${b.clientName}\n📞 <b>Телефон:</b> ${b.clientPhone || "не указан"}\n💈 <b>Услуга:</b> ${b.serviceName} (${b.servicePrice}€)\n📅 <b>Дата:</b> ${b.date}\n🕒 <b>Время:</b> ${b.time}\n✂️ <b>Мастер:</b> ${b.masterName}`;
        await callTelegram(token, 'editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          text: text,
          parse_mode: 'HTML'
        });
      }
    } else if (data.startsWith('cancel_booking:')) {
      const bookingId = data.split(':')[1];
      const b = await updateBookingStatus(bookingId, 'cancelled');
      if (b) {
        const text = `❌ <b>Запись отменена через Telegram-бот!</b>\n\n👤 <b>Клиент:</b> ${b.clientName}\n📞 <b>Телефон:</b> ${b.clientPhone || "не указан"}\n💈 <b>Услуга:</b> ${b.serviceName} (${b.servicePrice}€)\n📅 <b>Дата:</b> ${b.date}\n🕒 <b>Время:</b> ${b.time}\n✂️ <b>Мастер:</b> ${b.masterName}`;
        await callTelegram(token, 'editMessageText', {
          chat_id: chatId,
          message_id: messageId,
          text: text,
          parse_mode: 'HTML'
        });
      }
    }
  }
}

async function sendSettingsMenu(token: string, chatId: number, sub: TelegramSubscriber, messageId?: number) {
  const masters = await getMasters();
  const selectedMaster = sub.selectedMasterId && sub.selectedMasterId !== 'all'
    ? masters.find(m => m.id === sub.selectedMasterId)
    : null;
  const masterDisplayName = selectedMaster ? selectedMaster.name : "Все мастера";

  const text = `⚙️ <b>Настройки уведомлений</b>\n\nНастройте, какие оповещения вы хотите получать от Vibe Barbershop:\n\n• <b>Оповещения о записях:</b> ${sub.notifyBookings ? '🟢 ВКЛ' : '🔴 ВЫКЛ'}\n• <b>Выбранный мастер:</b> 💼 <b>${masterDisplayName}</b>\n\n<i>(Вы будете получать уведомления о новых записях и видеть расписание только для выбранного мастера)</i>`;
  
  const keyboard = {
    inline_keyboard: [
      [
        { text: `${sub.notifyBookings ? '🔴 Выключить' : '🟢 Включить'} Оповещения`, callback_data: "toggle_bookings" }
      ],
      [
        { text: "✂️ Выбрать мастера", callback_data: "menu_select_master" }
      ],
      [
        { text: "⬅️ Главное меню", callback_data: "menu_back" }
      ]
    ]
  };

  if (messageId) {
    await callTelegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else {
    await callTelegram(token, 'sendMessage', {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  }
}

async function sendSelectMasterMenu(token: string, chatId: number, sub: TelegramSubscriber, messageId?: number) {
  const masters = await getMasters();
  const text = `✂️ <b>Выбор мастера для фильтрации:</b>\n\nВыберите мастера, от которого вы хотите получать уведомления и чье расписание вы хотите видеть, либо выберите «Все мастера».`;
  
  const inline_keyboard: any[] = [];
  
  // "Все мастера" button
  const currentAll = !sub.selectedMasterId || sub.selectedMasterId === 'all';
  inline_keyboard.push([{
    text: `${currentAll ? '✅ ' : ''}Все мастера`,
    callback_data: 'set_master:all'
  }]);
  
  // Individual masters buttons
  for (const m of masters) {
    const isCurrent = sub.selectedMasterId === m.id;
    inline_keyboard.push([{
      text: `${isCurrent ? '✅ ' : ''}${m.name}`,
      callback_data: `set_master:${m.id}`
    }]);
  }
  
  // Back to settings button
  inline_keyboard.push([{
    text: "⬅️ Назад в настройки",
    callback_data: "menu_settings"
  }]);
  
  const keyboard = { inline_keyboard };
  
  if (messageId) {
    await callTelegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else {
    await callTelegram(token, 'sendMessage', {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  }
}

async function sendBookingsMenu(token: string, chatId: number, messageId?: number) {
  const text = `📅 <b>Выберите интересующий вас день:</b>\n\nНиже представлены доступные даты для просмотра записей:`;
  
  const inline_keyboard: any[] = [];
  for (let i = -1; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dateStr = formatDateStr(d);
    
    const dayNames = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
    const dayName = dayNames[d.getDay()];
    
    let labelPrefix = "";
    if (i === -1) labelPrefix = "⏪ Вчера – ";
    else if (i === 0) labelPrefix = "⭐️ Сегодня – ";
    else if (i === 1) labelPrefix = "⏩ Завтра – ";

    const formattedLabel = `${labelPrefix}${dayName} ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    
    inline_keyboard.push([{
      text: formattedLabel,
      callback_data: `view_date:${dateStr}`
    }]);
  }
  inline_keyboard.push([{ text: "⬅️ Главное меню", callback_data: "menu_back" }]);

  const keyboard = { inline_keyboard };

  if (messageId) {
    await callTelegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else {
    await callTelegram(token, 'sendMessage', {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  }
}

async function sendBookingsForDay(token: string, chatId: number, targetDate: string, messageId?: number) {
  const subs = await getTelegramSubscribers();
  const sub = subs.find(s => s.chatId === chatId);
  const selectedMasterId = sub?.selectedMasterId || 'all';

  const allBookings = await getBookings();
  const normTarget = normalizeDate(targetDate);
  const dayBookings = allBookings.filter(b => {
    const isDateMatch = normalizeDate(b.date) === normTarget;
    if (!isDateMatch) return false;
    if (selectedMasterId !== 'all' && b.masterId !== selectedMasterId) return false;
    return true;
  });
  
  let text = '';
  const parts = targetDate.split('-');
  const formattedDate = parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : targetDate;

  let header = `📅 <b>Записи на ${formattedDate}:</b>\n\n`;
  if (selectedMasterId !== 'all') {
    const masters = await getMasters();
    const m = masters.find(ma => ma.id === selectedMasterId);
    if (m) {
      header = `📅 <b>Ваши записи на ${formattedDate} (${m.name}):</b>\n\n`;
    }
  }

  if (dayBookings.length === 0) {
    text = `${header}Записей клиентов пока нет.`;
  } else {
    text = header;
    dayBookings.forEach((b, index) => {
      const statusIcon = b.status === 'confirmed' ? '🟢' : b.status === 'cancelled' ? '🔴' : b.status === 'completed' ? '🔵' : '🟡';
      const statusName = b.status === 'confirmed' ? 'подтверждена' : b.status === 'cancelled' ? 'отменена' : b.status === 'completed' ? 'завершена' : b.status;
      text += `<b>${index + 1}. ${b.time}</b> — ${b.clientName}\n`;
      text += `   💇‍♂️ <i>${b.serviceName}</i>\n`;
      text += `   ✂️ Мастер: ${b.masterName}\n`;
      text += `   Статус: ${statusIcon} ${statusName}\n\n`;
    });
  }

  const keyboard = {
    inline_keyboard: [
      [
        { text: "📅 Другой день", callback_data: "menu_bookings" },
        { text: "⬅️ Главное меню", callback_data: "menu_back" }
      ]
    ]
  };

  if (messageId) {
    await callTelegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  } else {
    await callTelegram(token, 'sendMessage', {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML',
      reply_markup: keyboard
    });
  }
}

// REST API routes
app.get("/api/emails", (req, res) => {
  res.json([]);
});

app.get("/api/telegram-settings", async (req, res) => {
  const settings = await getTelegramSettings();
  res.json(settings);
});

app.post("/api/telegram-settings", async (req, res) => {
  await saveTelegramSettings(req.body);
  res.json({ success: true });
});

app.get("/api/telegram-config", (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  res.json({
    botToken: token ? `${token.substring(0, 6)}...*****` : "missing",
    chatId: process.env.TELEGRAM_CHAT_ID || "missing",
    appUrl: process.env.APP_URL || ""
  });
});

app.post("/api/telegram-config/test", async (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    res.json({ success: false, error: "Укажите TELEGRAM_BOT_TOKEN в файле .env" });
    return;
  }

  try {
    const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const meData = await meRes.json();
    if (!meData.ok) {
      res.json({ success: false, error: `Неверный токен бота: ${meData.description}` });
      return;
    }

    const botUsername = meData.result.username;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    
    if (chatId) {
      const msgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `🔔 <b>Тестовое сообщение</b> от Vibe Barbershop!\n\nБот @${botUsername} успешно настроен и готов к работе.`,
          parse_mode: "HTML"
        })
      });
      const msgData = await msgRes.json();
      if (msgData.ok) {
        res.json({ 
          success: true, 
          message: `Успех! Бот @${botUsername} активен. Тестовое сообщение отправлено в чат ${chatId}.` 
        });
      } else {
        res.json({ 
          success: true, 
          message: `Бот @${botUsername} активен, но не удалось отправить сообщение в чат ${chatId} (${msgData.description}). Проверьте, запустил ли пользователь бота.` 
        });
      }
    } else {
      res.json({ 
        success: true, 
        message: `Бот @${botUsername} активен и готов к работе! Укажите TELEGRAM_CHAT_ID в .env для проверки отправки сообщений.` 
      });
    }
  } catch (err: any) {
    res.json({ success: false, error: `Ошибка связи с Telegram: ${err.message}` });
  }
});

// Vite Middleware & SPA serving
async function startServer() {
  // Ensure Firestore database is seeded before starting serving requests
  await ensureDbSeeded();

  // Start the Telegram bot loop
  startTelegramBot();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Vibe Server] Running on http://localhost:${PORT}`);
  });
}

startServer();
