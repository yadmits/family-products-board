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
const categoriesRef = ref(db, "categories");

const SYSTEM_CATEGORIES = {
  ALL: "all",
  OTHER: "other",
};

let currentCategoryId = SYSTEM_CATEGORIES.ALL;
let categoriesData = {};
let itemsData = {};

const listEl = document.getElementById("items-list");
const addBtn = document.getElementById("add-item-btn");
const clearItemsBtn = document.getElementById("clear-items-btn");
const deleteCategoryBtn = document.getElementById("delete-category-btn");
const lastUpdatedEl = document.getElementById("last-updated");
const categoriesListEl = document.getElementById("categories-list");

// Инициализация системных категорий
function ensureSystemCategories() {
  const updates = {};
  if (!categoriesData[SYSTEM_CATEGORIES.ALL]) {
    updates[`categories/${SYSTEM_CATEGORIES.ALL}`] = {
      name: "Все",
      isSystem: true,
      order: 0,
    };
  }
  if (!categoriesData[SYSTEM_CATEGORIES.OTHER]) {
    updates[`categories/${SYSTEM_CATEGORIES.OTHER}`] = {
      name: "Другое",
      isSystem: true,
      order: 1,
    };
  }
  if (Object.keys(updates).length > 0) {
    update(ref(db), updates);
  }
}

function formatDateTime(ts) {
  if (!ts) return "Обновлено —";
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `Обновлено ${dd}.${mm} в ${hh}:${min}`;
}

function renderCategories() {
  categoriesListEl.innerHTML = "";

  const categories = Object.entries(categoriesData)
    .map(([id, cat]) => ({ id, ...cat }))
    .sort((a, b) => {
      // "Другое" всегда в конце
      if (a.id === SYSTEM_CATEGORIES.OTHER) return 1;
      if (b.id === SYSTEM_CATEGORIES.OTHER) return -1;
      return (a.order || 0) - (b.order || 0);
    });

  for (const category of categories) {
    const btn = document.createElement("button");
    btn.className =
      "category-btn" + (category.id === currentCategoryId ? " category-btn--active" : "");
    btn.textContent = category.name;
    btn.addEventListener("click", () => switchCategory(category.id));
    categoriesListEl.appendChild(btn);
  }

  const addCategoryBtn = document.createElement("button");
  addCategoryBtn.className = "add-category-btn";
  addCategoryBtn.textContent = "+ Добавить";
  addCategoryBtn.addEventListener("click", addNewCategory);
  categoriesListEl.appendChild(addCategoryBtn);

  updateFooterButtons();
}

function switchCategory(categoryId) {
  currentCategoryId = categoryId;
  renderCategories();
  renderItems();
}

function addNewCategory() {
  const name = prompt("Введите название категории:");
  if (!name || !name.trim()) return;

  const newCategoryRef = push(categoriesRef);
  const order = Date.now();
  set(newCategoryRef, {
    name: name.trim(),
    isSystem: false,
    order,
  });
}

function updateFooterButtons() {
  const isAllCategory = currentCategoryId === SYSTEM_CATEGORIES.ALL;
  const isSystemCategory =
    currentCategoryId === SYSTEM_CATEGORIES.ALL ||
    currentCategoryId === SYSTEM_CATEGORIES.OTHER;
  const currentCategory = categoriesData[currentCategoryId];

  clearItemsBtn.disabled = isAllCategory;
  clearItemsBtn.style.opacity = isAllCategory ? "0.2" : "1";

  deleteCategoryBtn.disabled = isSystemCategory || !currentCategory;
  deleteCategoryBtn.style.opacity = isSystemCategory || !currentCategory ? "0.2" : "1";
}

function getFilteredItems() {
  if (currentCategoryId === SYSTEM_CATEGORIES.ALL) {
    return Object.entries(itemsData);
  }

  if (currentCategoryId === SYSTEM_CATEGORIES.OTHER) {
    return Object.entries(itemsData).filter(([, item]) => {
      const itemCategoryId = item.categoryId || SYSTEM_CATEGORIES.OTHER;
      return (
        !categoriesData[itemCategoryId] ||
        categoriesData[itemCategoryId].isSystem ||
        itemCategoryId === SYSTEM_CATEGORIES.OTHER
      );
    });
  }

  return Object.entries(itemsData).filter(
    ([, item]) => (item.categoryId || SYSTEM_CATEGORIES.OTHER) === currentCategoryId
  );
}

function renderItems() {
  const filteredEntries = getFilteredItems();

  filteredEntries.sort(([, a], [, b]) => (a.order || 0) - (b.order || 0));

  listEl.innerHTML = "";

  let lastTs = 0;

  for (const [id, rawItem] of filteredEntries) {
    const item = {
      present: rawItem.present !== false,
      ...rawItem,
    };

    const li = document.createElement("li");
    li.className = "item" + (item.present ? "" : " item--missing");
    li.setAttribute("data-item-id", id);

    const textSpan = document.createElement("span");
    textSpan.className = "item-text";
    if (item.text) {
      textSpan.textContent = item.text;
    } else {
      textSpan.textContent = "Продукт";
      textSpan.classList.add("item-text--placeholder");
    }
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

    // Если это новый товар, сразу запускаем редактирование
    if (pendingNewItemId === id) {
      pendingNewItemId = null;
      setTimeout(() => {
        startEditText(id, item, textSpan, true);
      }, 50);
    }

    if (item.updatedAt && item.updatedAt > lastTs) {
      lastTs = item.updatedAt;
    }
  }

  lastUpdatedEl.textContent = formatDateTime(lastTs || Date.now());
}

function startEditText(id, item, el, isNew = false) {
  const original = item.text || "";
  const isPlaceholder = el.classList.contains("item-text--placeholder");
  el.contentEditable = "true";
  el.classList.remove("item-text--placeholder");
  
  if (isPlaceholder || isNew) {
    el.textContent = "";
  }
  
  el.focus();

  // Для мобильных устройств открываем клавиатуру
  if (isNew && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
    setTimeout(() => {
      el.focus();
    }, 300);
  }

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
      if (original) {
        el.textContent = original;
      } else {
        el.textContent = "Продукт";
        el.classList.add("item-text--placeholder");
      }
      return;
    }

    const text = (el.textContent || "").trim();
    if (!text) {
      remove(ref(db, `items/${id}`));
    } else {
      if (text !== original) {
        update(ref(db, `items/${id}`), {
          text,
          updatedAt: Date.now(),
        });
      }
      el.textContent = text;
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

let pendingNewItemId = null;

addBtn.addEventListener("click", () => {
  const newItemRef = push(itemsRef);
  const order = Date.now();
  const categoryId =
    currentCategoryId === SYSTEM_CATEGORIES.ALL
      ? SYSTEM_CATEGORIES.OTHER
      : currentCategoryId;
  const newItemId = newItemRef.key;
  pendingNewItemId = newItemId;
  set(newItemRef, {
    text: "",
    present: true,
    categoryId,
    order,
    updatedAt: Date.now(),
  });
});

clearItemsBtn.addEventListener("click", () => {
  if (currentCategoryId === SYSTEM_CATEGORIES.ALL) return;
  if (!confirm("Удалить все товары в этой категории?")) return;

  const filteredEntries = getFilteredItems();
  const updates = {};
  for (const [id] of filteredEntries) {
    updates[`items/${id}`] = null;
  }
  update(ref(db), updates);
});

deleteCategoryBtn.addEventListener("click", () => {
  const category = categoriesData[currentCategoryId];
  if (!category || category.isSystem) return;
  if (!confirm(`Удалить категорию "${category.name}"?`)) return;

  // Перемещаем товары в "Другое"
  const filteredEntries = getFilteredItems();
  const updates = {};
  for (const [id] of filteredEntries) {
    updates[`items/${id}/categoryId`] = SYSTEM_CATEGORIES.OTHER;
  }
  if (Object.keys(updates).length > 0) {
    update(ref(db), updates);
  }

  // Удаляем категорию
  remove(ref(db, `categories/${currentCategoryId}`));

  // Переключаемся на "Все"
  switchCategory(SYSTEM_CATEGORIES.ALL);
});

// Слушаем изменения категорий
onValue(categoriesRef, (snapshot) => {
  categoriesData = snapshot.val() || {};
  ensureSystemCategories();
  renderCategories();
});

// Слушаем изменения товаров
onValue(itemsRef, (snapshot) => {
  itemsData = snapshot.val() || {};
  renderItems();
});

// Регистрация service worker для режима «на главный экран»
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // молча игнорируем ошибки регистрации
    });
  });
}
