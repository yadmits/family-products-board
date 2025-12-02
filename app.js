// Конфиг Firebase — ЗАМЕНИТЕ значениями из своей консоли Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBCBoSBfICXw39voIILy9xHnsq6El0PVac",
    authDomain: "wasted-88.firebaseapp.com",
    databaseURL: "https://wasted-88-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "wasted-88",
    storageBucket: "wasted-88.firebasestorage.app",
    messagingSenderId: "297310849040",
    appId: "1:297310849040:web:e811d743018083400d2295",
    measurementId: "G-26RCNYKJZS"
  };

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  push,
  update,
  remove,
  onValue,
  set,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const itemsRef = ref(db, "items");

const listEl = document.getElementById("items-list");
const addBtn = document.getElementById("add-item-btn");
const clearAllBtn = document.getElementById("clear-all-btn");
const lastUpdatedEl = document.getElementById("last-updated");

function formatDateTime(ts) {
  if (!ts) return "Обновлено —";
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `Обновлено ${dd}.${mm} в ${hh}:${min}`;
}

function renderItems(snapshot) {
  const data = snapshot.val() || {};
  const entries = Object.entries(data);

  entries.sort(([, a], [, b]) => (a.order || 0) - (b.order || 0));

  listEl.innerHTML = "";

  let lastTs = 0;

  for (const [id, rawItem] of entries) {
    const item = {
      present: rawItem.present !== false,
      ...rawItem,
    };

    const li = document.createElement("li");
    li.className = "item" + (item.present ? "" : " item--missing");

    const textSpan = document.createElement("span");
    textSpan.className = "item-text";
    textSpan.textContent = item.text || "";
    textSpan.addEventListener("click", () => startEditText(id, item, textSpan));

    const toggleBtn = document.createElement("button");
    toggleBtn.className = "toggle" + (item.present ? " toggle--on" : "");
    toggleBtn.setAttribute("aria-label", "Переключить статус");
    toggleBtn.addEventListener("click", () => toggleItem(id, item));

    const knob = document.createElement("span");
    knob.className = "toggle-knob";
    toggleBtn.appendChild(knob);

    li.appendChild(textSpan);
    li.appendChild(toggleBtn);
    listEl.appendChild(li);

    if (item.updatedAt && item.updatedAt > lastTs) {
      lastTs = item.updatedAt;
    }
  }

  lastUpdatedEl.textContent = formatDateTime(lastTs || Date.now());
}

function startEditText(id, item, el) {
  const original = item.text || "";
  el.contentEditable = "true";
  el.focus();

  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);

  function finish(save) {
    el.removeEventListener("blur", onBlur);
    el.removeEventListener("keydown", onKeyDown);
    el.contentEditable = "false";

    if (!save) {
      el.textContent = original;
      return;
    }

    const text = (el.textContent || "").trim();
    if (!text) {
      // Пустой текст — удаляем элемент
      remove(ref(db, `items/${id}`));
    } else if (text !== original) {
      update(ref(db, `items/${id}`), {
        text,
        updatedAt: Date.now(),
      });
    }
  }

  function onBlur() {
    finish(true);
  }

  function onKeyDown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      finish(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      finish(false);
    }
  }

  el.addEventListener("blur", onBlur);
  el.addEventListener("keydown", onKeyDown);
}

function toggleItem(id, item) {
  const currentPresent = item.present !== false;
  const newPresent = !currentPresent;
  update(ref(db, `items/${id}`), {
    present: newPresent,
    updatedAt: Date.now(),
  });
}

addBtn.addEventListener("click", () => {
  const newItemRef = push(itemsRef);
  const order = Date.now();
  set(newItemRef, {
    text: "Продукт",
    present: true,
    order,
    updatedAt: Date.now(),
  });
});

clearAllBtn.addEventListener("click", () => {
  if (confirm("Удалить все продукты?")) {
    set(itemsRef, null);
  }
});

onValue(itemsRef, renderItems);

// Регистрация service worker для режима «на главный экран»
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // молча игнорируем ошибки регистрации
    });
  });
}


