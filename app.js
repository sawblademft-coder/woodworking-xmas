(() => {
  const cfg = window.APP_CONFIG || { ENTRY_PASSWORD: "0", GAS_API_URL: "" };
  const AUTH_SESSION_KEY = "ww_xmas_auth_v1";

  const state = {
    items: [],
    filtered: [],
    selectedIds: new Set(),
    quantities: new Map(),
    activeCategory: "__ALL__",
    catSearch: "",
    search: "",
    lastCheckedIndex: null,
    lightboxIndex: -1,
  };

  const els = {
    authGate: document.getElementById("authGate"),
    authForm: document.getElementById("authForm"),
    authInput: document.getElementById("authInput"),
    authError: document.getElementById("authError"),
    statsLine: document.getElementById("statsLine"),
    catSearch: document.getElementById("catSearch"),
    categoryList: document.getElementById("categoryList"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    sizeSwitcher: document.getElementById("sizeSwitcher"),
    selectAllBtn: document.getElementById("selectAllBtn"),
    clearSelBtn: document.getElementById("clearSelBtn"),
    orderBtn: document.getElementById("orderBtn"),
    totalBadge: document.getElementById("totalBadge"),
    selectedCount: document.getElementById("selectedCount"),
    breadcrumb: document.getElementById("breadcrumb"),
    visibleCount: document.getElementById("visibleCount"),
    iconGrid: document.getElementById("iconGrid"),
    emptyState: document.getElementById("emptyState"),
    lightbox: document.getElementById("lightbox"),
    lbClose: document.getElementById("lbClose"),
    lbImg: document.getElementById("lbImg"),
    lbTitle: document.getElementById("lbTitle"),
    lbInfo: document.getElementById("lbInfo"),
    lbDownloadOne: document.getElementById("lbDownloadOne"),
    lbToggleSelect: document.getElementById("lbToggleSelect"),
    orderModal: document.getElementById("orderModal"),
    orderClose: document.getElementById("orderClose"),
    orderSummaryText: document.getElementById("orderSummaryText"),
    orderFormWrap: document.getElementById("orderFormWrap"),
    orderItemsList: document.getElementById("orderItemsList"),
    orderForm: document.getElementById("orderForm"),
    customerName: document.getElementById("customerName"),
    shipDate: document.getElementById("shipDate"),
    orderError: document.getElementById("orderError"),
    orderBackBtn: document.getElementById("orderBackBtn"),
    submitOrderBtn: document.getElementById("submitOrderBtn"),
    orderSuccess: document.getElementById("orderSuccess"),
    orderSuccessInfo: document.getElementById("orderSuccessInfo"),
    orderDoneBtn: document.getElementById("orderDoneBtn"),
    toast: document.getElementById("toast"),
  };

  function showToast(msg, durationMs = 2800) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(showToast._timer);
    if (durationMs > 0) {
      showToast._timer = setTimeout(() => { els.toast.hidden = true; }, durationMs);
    }
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function initAuth() {
    if (sessionStorage.getItem(AUTH_SESSION_KEY) === "1") {
      els.authGate.hidden = true;
      return;
    }
    els.authGate.hidden = false;
    els.authForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (els.authInput.value === String(cfg.ENTRY_PASSWORD)) {
        sessionStorage.setItem(AUTH_SESSION_KEY, "1");
        els.authGate.hidden = true;
        els.authError.hidden = true;
      } else {
        els.authError.hidden = false;
        els.authInput.select();
      }
    });
  }

  function applyFilters() {
    const q = state.search.trim().toLowerCase();
    state.filtered = state.items.filter((item) => {
      if (state.activeCategory !== "__ALL__" && item.category !== state.activeCategory) return false;
      if (q) {
        const hay = `${item.name} ${item.rel_path}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    renderCategories();
    renderGrid();
    updateSelectionUI();
  }

  function renderCategories() {
    const counts = new Map();
    for (const item of state.items) {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    }

    const catQ = state.catSearch.trim().toLowerCase();
    const sortedCats = Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], "zh-Hant"));
    const frag = document.createDocumentFragment();

    const makeRow = (key, label, count) => {
      const div = document.createElement("div");
      div.className = "cat-item" + (state.activeCategory === key ? " active" : "");
      div.title = label;

      const nameSpan = document.createElement("span");
      nameSpan.className = "cat-name";
      nameSpan.textContent = label;

      const countSpan = document.createElement("span");
      countSpan.className = "cat-count";
      countSpan.textContent = String(count);

      div.appendChild(nameSpan);
      div.appendChild(countSpan);
      div.addEventListener("click", () => {
        state.activeCategory = key;
        state.lastCheckedIndex = null;
        els.breadcrumb.textContent = key === "__ALL__" ? "全部資料夾" : label;
        applyFilters();
      });
      return div;
    };

    if (!catQ) frag.appendChild(makeRow("__ALL__", "全部資料夾", state.items.length));
    for (const [cat, count] of sortedCats) {
      if (catQ && !cat.toLowerCase().includes(catQ)) continue;
      frag.appendChild(makeRow(cat, cat, count));
    }
    els.categoryList.replaceChildren(frag);
  }

  function renderGrid() {
    els.visibleCount.textContent = `${state.filtered.length} 張`;
    if (state.filtered.length === 0) {
      els.iconGrid.replaceChildren();
      els.emptyState.hidden = false;
      return;
    }
    els.emptyState.hidden = true;

    const frag = document.createDocumentFragment();
    state.filtered.forEach((item, idx) => {
      const card = document.createElement("div");
      card.className = "icon-card" + (state.selectedIds.has(item.id) ? " selected" : "");
      card.dataset.id = item.id;
      card.title = `${item.rel_path}\n${item.width}x${item.height} (${formatBytes(item.size)})`;

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "card-check";
      cb.checked = state.selectedIds.has(item.id);

      const qtyBar = document.createElement("div");
      qtyBar.className = "card-qty-bar";
      qtyBar.hidden = !cb.checked;

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "qty-step-btn";
      decBtn.textContent = "−";
      const qtyInput = document.createElement("input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.max = "99999";
      qtyInput.className = "card-qty-input";
      qtyInput.value = String(state.quantities.get(item.id) || 1);
      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "qty-step-btn";
      incBtn.textContent = "+";

      const setCardQty = (val) => {
        const v = Math.max(1, parseInt(val || "1", 10) || 1);
        state.quantities.set(item.id, v);
        qtyInput.value = String(v);
        updateSelectionUI();
      };
      qtyBar.addEventListener("click", (e) => e.stopPropagation());
      decBtn.addEventListener("click", () => setCardQty((state.quantities.get(item.id) || 1) - 1));
      incBtn.addEventListener("click", () => setCardQty((state.quantities.get(item.id) || 1) + 1));
      qtyInput.addEventListener("input", () => setCardQty(qtyInput.value));

      qtyBar.appendChild(decBtn);
      qtyBar.appendChild(qtyInput);
      qtyBar.appendChild(incBtn);

      cb.addEventListener("click", (e) => {
        e.stopPropagation();
        if (e.shiftKey && state.lastCheckedIndex !== null) {
          const start = Math.min(state.lastCheckedIndex, idx);
          const end = Math.max(state.lastCheckedIndex, idx);
          const targetState = cb.checked;
          for (let i = start; i <= end; i++) {
            const targetId = state.filtered[i].id;
            if (targetState) {
              state.selectedIds.add(targetId);
              if (!state.quantities.has(targetId)) state.quantities.set(targetId, 1);
            } else {
              state.selectedIds.delete(targetId);
            }
          }
          syncGridCheckboxes();
        } else {
          if (cb.checked) {
            state.selectedIds.add(item.id);
            if (!state.quantities.has(item.id)) state.quantities.set(item.id, 1);
          } else {
            state.selectedIds.delete(item.id);
          }
          card.classList.toggle("selected", cb.checked);
          qtyBar.hidden = !cb.checked;
          qtyInput.value = String(state.quantities.get(item.id) || 1);
        }
        state.lastCheckedIndex = idx;
        updateSelectionUI();
      });
      card.appendChild(cb);
      card.appendChild(qtyBar);

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "thumb-wrap";
      thumbWrap.addEventListener("click", () => openLightbox(idx));

      const img = document.createElement("img");
      img.src = `./thumbs/${item.id}.webp`;
      img.alt = item.name;
      img.loading = "lazy";
      thumbWrap.appendChild(img);

      const nameDiv = document.createElement("div");
      nameDiv.className = "card-name";
      nameDiv.textContent = item.name;

      card.appendChild(thumbWrap);
      card.appendChild(nameDiv);
      frag.appendChild(card);
    });

    els.iconGrid.replaceChildren(frag);
  }

  function syncGridCheckboxes() {
    for (const card of els.iconGrid.querySelectorAll(".icon-card")) {
      const id = card.dataset.id;
      const checked = state.selectedIds.has(id);
      card.classList.toggle("selected", checked);
      const cb = card.querySelector(".card-check");
      if (cb) cb.checked = checked;
      const qtyBar = card.querySelector(".card-qty-bar");
      if (qtyBar) qtyBar.hidden = !checked;
      const qtyInput = card.querySelector(".card-qty-input");
      if (qtyInput) qtyInput.value = String(state.quantities.get(id) || 1);
    }
  }

  function updateSelectionUI() {
    const n = state.selectedIds.size;
    let totalQty = 0;
    for (const id of state.selectedIds) {
      totalQty += Math.max(1, parseInt(state.quantities.get(id) || 1, 10) || 1);
    }
    els.selectedCount.textContent = String(n);
    if (els.totalBadge) {
      els.totalBadge.innerHTML = `已選 <strong>${n}</strong> 款 ｜ 總數量 <strong>${totalQty}</strong>`;
    }
    els.orderBtn.disabled = n === 0;
    els.clearSelBtn.disabled = n === 0;
  }

  function openLightbox(index) {
    if (index < 0 || index >= state.filtered.length) return;
    state.lightboxIndex = index;
    const item = state.filtered[index];
    const rawUrl = `./jpgs/${item.id}.jpg`;
    els.lbImg.src = rawUrl;
    els.lbTitle.textContent = item.name;
    els.lbInfo.textContent = `${item.rel_path} · ${item.width}x${item.height} · ${formatBytes(item.size)}`;
    els.lbDownloadOne.href = rawUrl;
    els.lbDownloadOne.download = item.name;
    els.lbToggleSelect.textContent = state.selectedIds.has(item.id) ? "取消勾選" : "加入勾選";
    els.lightbox.hidden = false;
  }

  function closeLightbox() {
    els.lightbox.hidden = true;
    els.lbImg.src = "";
    state.lightboxIndex = -1;
  }

  function renderOrderModalItems() {
    const byId = new Map(state.items.map((x) => [x.id, x]));
    const selectedItems = Array.from(state.selectedIds).map((id) => byId.get(id)).filter(Boolean);

    els.orderSummaryText.textContent = `共 ${selectedItems.length} 項圖稿`;
    const frag = document.createDocumentFragment();

    for (const item of selectedItems) {
      const qty = state.quantities.get(item.id) || 1;
      state.quantities.set(item.id, qty);

      const row = document.createElement("div");
      row.className = "order-item-row";

      const img = document.createElement("img");
      img.className = "order-item-thumb";
      img.src = `./thumbs/${item.id}.webp`;
      img.alt = item.name;

      const meta = document.createElement("div");
      meta.className = "order-item-meta";
      const nm = document.createElement("div");
      nm.className = "order-item-name";
      nm.textContent = item.name;
      const cat = document.createElement("div");
      cat.className = "order-item-cat";
      cat.textContent = item.category;
      meta.appendChild(nm);
      meta.appendChild(cat);

      const qtyWrap = document.createElement("label");
      qtyWrap.className = "order-qty-wrap";
      qtyWrap.textContent = "數量";
      const qtyInput = document.createElement("input");
      qtyInput.type = "number";
      qtyInput.min = "1";
      qtyInput.max = "99999";
      qtyInput.value = String(qty);
      qtyInput.className = "order-qty-input";
      qtyInput.addEventListener("input", () => {
        const v = Math.max(1, parseInt(qtyInput.value || "1", 10) || 1);
        state.quantities.set(item.id, v);
      });
      qtyWrap.appendChild(qtyInput);

      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "order-remove-btn";
      rmBtn.title = "移除此項";
      rmBtn.innerHTML = "&times;";
      rmBtn.addEventListener("click", () => {
        state.selectedIds.delete(item.id);
        state.quantities.delete(item.id);
        syncGridCheckboxes();
        updateSelectionUI();
        if (state.selectedIds.size === 0) {
          closeOrderModal();
        } else {
          renderOrderModalItems();
        }
      });

      row.appendChild(img);
      row.appendChild(meta);
      row.appendChild(qtyWrap);
      row.appendChild(rmBtn);
      frag.appendChild(row);
    }

    els.orderItemsList.replaceChildren(frag);
  }

  function openOrderModal() {
    if (state.selectedIds.size === 0) return;
    els.orderFormWrap.hidden = false;
    els.orderSuccess.hidden = true;
    els.orderError.hidden = true;
    els.submitOrderBtn.disabled = false;
    els.submitOrderBtn.textContent = "完成送出";
    if (!els.shipDate.value) {
      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, "0");
      const dd = String(today.getDate()).padStart(2, "0");
      els.shipDate.min = `${yyyy}-${mm}-${dd}`;
    }
    renderOrderModalItems();
    els.orderModal.hidden = false;
  }

  function closeOrderModal() {
    els.orderModal.hidden = true;
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    els.orderError.hidden = true;

    const customerName = els.customerName.value.trim();
    const shipDate = els.shipDate.value;
    if (!customerName) {
      els.orderError.textContent = "請填寫人名";
      els.orderError.hidden = false;
      els.customerName.focus();
      return;
    }
    if (!shipDate) {
      els.orderError.textContent = "請選擇出貨日期";
      els.orderError.hidden = false;
      els.shipDate.focus();
      return;
    }

    const byId = new Map(state.items.map((x) => [x.id, x]));
    const itemsPayload = Array.from(state.selectedIds).map((id) => {
      const it = byId.get(id);
      return {
        id: it.id,
        name: it.name,
        category: it.category,
        rel_path: it.rel_path,
        qty: Math.max(1, parseInt(state.quantities.get(id) || 1, 10) || 1),
      };
    });

    if (itemsPayload.length === 0) {
      els.orderError.textContent = "請至少勾選一項圖稿";
      els.orderError.hidden = false;
      return;
    }

    if (!cfg.GAS_API_URL) {
      els.orderError.textContent = "尚未設定 GAS 網址（請在 config.js 填入 GAS_API_URL）";
      els.orderError.hidden = false;
      return;
    }

    els.submitOrderBtn.disabled = true;
    els.submitOrderBtn.textContent = "送出中...";

    try {
      const resp = await fetch(cfg.GAS_API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          customerName,
          shipDate,
          items: itemsPayload,
        }),
      });
      const result = await resp.json();
      if (!result || !result.ok) {
        throw new Error((result && result.error) || "伺服器未回傳成功狀態");
      }

      const totalQty = itemsPayload.reduce((s, x) => s + x.qty, 0);
      els.orderSuccessInfo.textContent = `人名：${customerName} ｜ 出貨日期：${shipDate} ｜ 共 ${itemsPayload.length} 款（合計 ${totalQty} 件）`;
      els.orderFormWrap.hidden = true;
      els.orderSuccess.hidden = false;

      state.selectedIds.clear();
      state.quantities.clear();
      els.orderForm.reset();
      syncGridCheckboxes();
      updateSelectionUI();
    } catch (err) {
      els.orderError.textContent = `送出失敗：${err.message}`;
      els.orderError.hidden = false;
      els.submitOrderBtn.disabled = false;
      els.submitOrderBtn.textContent = "完成送出";
    }
  }

  function bindEvents() {
    els.catSearch.addEventListener("input", () => {
      state.catSearch = els.catSearch.value;
      renderCategories();
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      els.clearSearchBtn.hidden = !state.search;
      applyFilters();
    });

    els.clearSearchBtn.addEventListener("click", () => {
      els.searchInput.value = "";
      state.search = "";
      els.clearSearchBtn.hidden = true;
      applyFilters();
    });

    els.sizeSwitcher.addEventListener("click", (e) => {
      const btn = e.target.closest(".size-btn");
      if (!btn) return;
      els.sizeSwitcher.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.documentElement.style.setProperty("--icon-size", `${btn.dataset.size}px`);
    });

    els.selectAllBtn.addEventListener("click", () => {
      for (const item of state.filtered) state.selectedIds.add(item.id);
      syncGridCheckboxes();
      updateSelectionUI();
    });

    els.clearSelBtn.addEventListener("click", () => {
      state.selectedIds.clear();
      state.quantities.clear();
      syncGridCheckboxes();
      updateSelectionUI();
    });

    els.orderBtn.addEventListener("click", openOrderModal);
    els.orderClose.addEventListener("click", closeOrderModal);
    els.orderBackBtn.addEventListener("click", closeOrderModal);
    els.orderDoneBtn.addEventListener("click", closeOrderModal);
    els.orderModal.addEventListener("click", (e) => { if (e.target === els.orderModal) closeOrderModal(); });
    els.orderForm.addEventListener("submit", handleOrderSubmit);

    els.lbClose.addEventListener("click", closeLightbox);
    els.lightbox.addEventListener("click", (e) => { if (e.target === els.lightbox) closeLightbox(); });

    els.lbToggleSelect.addEventListener("click", () => {
      if (state.lightboxIndex < 0) return;
      const item = state.filtered[state.lightboxIndex];
      if (state.selectedIds.has(item.id)) state.selectedIds.delete(item.id);
      else state.selectedIds.add(item.id);
      els.lbToggleSelect.textContent = state.selectedIds.has(item.id) ? "取消勾選" : "加入勾選";
      syncGridCheckboxes();
      updateSelectionUI();
    });

    document.addEventListener("keydown", (e) => {
      if (!els.lightbox.hidden) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowRight" && state.lightboxIndex < state.filtered.length - 1) openLightbox(state.lightboxIndex + 1);
        else if (e.key === "ArrowLeft" && state.lightboxIndex > 0) openLightbox(state.lightboxIndex - 1);
      } else if (!els.orderModal.hidden && e.key === "Escape") {
        closeOrderModal();
      }
    });
  }

  async function init() {
    initAuth();
    bindEvents();
    const resp = await fetch("./catalog.json");
    const data = await resp.json();
    state.items = data.items || [];
    els.statsLine.textContent = `純黑白完稿 ${state.items.length} 張`;
    applyFilters();
  }

  init();
})();
