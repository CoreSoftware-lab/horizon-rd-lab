// IndexedDB storage for offline-first document caching
const DB_NAME = "flagship-workbench";
const DB_VERSION = 1;
const STORE_DOCS = "documents";
const STORE_MODELS = "models";

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => { db = req.result; resolve(db); };
    req.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(STORE_DOCS)) {
        database.createObjectStore(STORE_DOCS, { keyPath: "id", autoIncrement: true });
      }
      if (!database.objectStoreNames.contains(STORE_MODELS)) {
        database.createObjectStore(STORE_MODELS, { keyPath: "id" });
      }
    };
  });
}

async function ensureDB() {
  if (!db) await openDB();
  return db;
}

export async function saveDocument(id, fileData, fileName, fileSize, type) {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_DOCS, "readwrite");
    const store = tx.objectStore(STORE_DOCS);
    const req = store.put({ id, fileData, fileName, fileSize, type, savedAt: Date.now() });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getDocument(id) {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_DOCS, "readonly");
    const req = tx.objectStore(STORE_DOCS).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listDocuments() {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_DOCS, "readonly");
    const req = tx.objectStore(STORE_DOCS).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveModel(id, modelData) {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_MODELS, "readwrite");
    const store = tx.objectStore(STORE_MODELS);
    const req = store.put({ id, modelData, savedAt: Date.now() });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getModel(id) {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_MODELS, "readonly");
    const req = tx.objectStore(STORE_MODELS).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listModels() {
  const database = await ensureDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_MODELS, "readonly");
    const req = tx.objectStore(STORE_MODELS).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export { STORE_DOCS, STORE_MODELS };