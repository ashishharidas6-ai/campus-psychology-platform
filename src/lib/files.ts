const DB_NAME = "campus_care_files_v2";
const STORE_NAME = "pdf_files";
const DB_VERSION = 1;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface StoredFileRecord {
  id: string;
  name: string;
  type: string;
  size: number;
  data: ArrayBuffer;
  createdAt: string;
}

function openFileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function validatePdfSignature(file: File): Promise<void> {
  if (file.size === 0) {
    throw new Error("File is empty.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("File exceeds the 10 MB limit.");
  }
  const headerBuffer = await file.slice(0, 5).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  // %PDF- = 0x25, 0x50, 0x44, 0x46, 0x2D
  const isPdfSignature =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  if (!isPdfSignature) {
    throw new Error("Invalid file format: file does not have a valid %PDF- signature.");
  }
}

export async function savePdfFile(file: File): Promise<string> {
  await validatePdfSignature(file);
  const data = await file.arrayBuffer();
  const id = crypto.randomUUID ? crypto.randomUUID() : `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const record: StoredFileRecord = {
      id,
      name: file.name,
      type: "application/pdf",
      size: file.size,
      data,
      createdAt: new Date().toISOString(),
    };
    const req = store.put(record);
    req.onsuccess = () => resolve(id);
    req.onerror = () => reject(req.error ?? new Error("Failed to store PDF file"));
  });
}

export async function getPdfFile(fileRefId: string): Promise<StoredFileRecord | null> {
  try {
    const db = await openFileDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(fileRefId);
      req.onsuccess = () => resolve((req.result as StoredFileRecord) ?? null);
      req.onerror = () => reject(req.error ?? new Error("Failed to read PDF file"));
    });
  } catch {
    return null;
  }
}

export async function deletePdfFile(fileRefId: string): Promise<void> {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(fileRefId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Failed to delete PDF file"));
  });
}

export async function clearAllPdfFiles(): Promise<void> {
  try {
    const db = await openFileDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error("Failed to clear PDF files"));
    });
  } catch {
    // Ignore if IndexedDB is unavailable
  }
}
