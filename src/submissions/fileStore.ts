const DATABASE_NAME = "conference-demo-files";
const STORE_NAME = "submission-files";

function openDatabase(): Promise<IDBDatabase> {
  if (!("indexedDB" in window))
    return Promise.reject(
      new Error("В этом браузере нельзя сохранить файл локально."),
    );
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("Не удалось открыть хранилище файлов."));
  });
}

function fileKey(userId: string, submissionId: string, version: number) {
  return userId + ":" + submissionId + ":v" + version;
}

export async function saveSubmissionFile(
  userId: string,
  submissionId: string,
  version: number,
  file: File,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction
        .objectStore(STORE_NAME)
        .put(file, fileKey(userId, submissionId, version));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(
          new Error(
            "Не удалось сохранить файл. Освободите место в браузере и повторите.",
          ),
        );
      transaction.onabort = () =>
        reject(new Error("Сохранение файла отменено браузером."));
    });
  } finally {
    database.close();
  }
}

export async function deleteSubmissionFile(
  userId: string,
  submissionId: string,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const prefix = userId + ":" + submissionId + ":";
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (String(cursor.key).startsWith(prefix)) cursor.delete();
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(new Error("Не удалось удалить файлы черновика."));
    });
  } finally {
    database.close();
  }
}

export async function getSubmissionFile(
  userId: string,
  submissionId: string,
  version: number,
): Promise<Blob | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get(fileKey(userId, submissionId, version));
      request.onsuccess = () => resolve(request.result as Blob | undefined);
      request.onerror = () => reject(new Error("Не удалось прочитать файл."));
    });
  } finally {
    database.close();
  }
}

export async function deleteSubmissionFileVersion(
  userId: string,
  submissionId: string,
  version: number,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction
        .objectStore(STORE_NAME)
        .delete(fileKey(userId, submissionId, version));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(new Error("Не удалось удалить временный файл черновика."));
    });
  } finally {
    database.close();
  }
}
