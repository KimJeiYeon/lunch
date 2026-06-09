/* ==========================================================================
   서울 자운고등학교 급식 정보 - Core Engine (Vanilla JS)
   ========================================================================== */

// 1. Constants & Configurations
const ATPT_OFCDC_SC_CODE = "B10"; // 서울특별시교육청
const SD_SCHUL_CODE = "7010703";      // 자운고등학교
const API_BASE_URL = "https://open.neis.go.kr/hub/mealServiceDietInfo";

// 19 Standard Allergens Mapping
const ALLERGENS = {
  1: { name: "난류", emoji: "🥚" },
  2: { name: "우유", emoji: "🥛" },
  3: { name: "메밀", emoji: "🌾" },
  4: { name: "땅콩", emoji: "🥜" },
  5: { name: "대두", emoji: "🌱" },
  6: { name: "밀", emoji: "🍞" },
  7: { name: "고등어", emoji: "🐟" },
  8: { name: "게", emoji: "🦀" },
  9: { name: "새우", emoji: "🦐" },
  10: { name: "돼지고기", emoji: "🐷" },
  11: { name: "복숭아", emoji: "🍑" },
  12: { name: "토마토", emoji: "🍅" },
  13: { name: "아황산류", emoji: "🧪" },
  14: { name: "호두", emoji: "🌰" },
  15: { name: "닭고기", emoji: "🐔" },
  16: { name: "소고기", emoji: "🥩" },
  17: { name: "오징어", emoji: "🦑" },
  18: { name: "조개류", emoji: "🦪" }, // 굴, 전복, 홍합 포함
  19: { name: "잣", emoji: "🌲" }
};

// 2. State Variables
let currentDate = new Date(); // Start with today's date
let selectedAllergies = new Set();
let cachedMealData = null; // Cache raw rows of current date for quick filtering redraws
let viewMode = "tray"; // "tray" or "list"

// 3. Document Elements
const elCurrentDateText = document.getElementById("current-date-text");
const elHiddenDatePicker = document.getElementById("hidden-date-picker");
const elThemeToggle = document.getElementById("theme-toggle");
const elSettingsToggle = document.getElementById("settings-toggle");
const elApiModal = document.getElementById("api-modal");
const elModalClose = document.getElementById("modal-close");
const elApiKeyInput = document.getElementById("api-key-input");
const elSaveSettings = document.getElementById("save-settings");
const elPrevDay = document.getElementById("prev-day");
const elNextDay = document.getElementById("next-day");
const elGoToday = document.getElementById("go-today");
const elRetryBtn = document.getElementById("retry-btn");
const elCalendarBtn = document.getElementById("calendar-btn");

const elMealLoading = document.getElementById("meal-loading");
const elMealError = document.getElementById("meal-error");
const elMealEmpty = document.getElementById("meal-empty");
const elMealContentArea = document.getElementById("meal-content-area");
const elErrorMessage = document.getElementById("error-message");

const elLunchCard = document.getElementById("lunch-card");
const elLunchCalories = document.getElementById("lunch-calories");
const elLunchDishList = document.getElementById("lunch-dish-list");

const elDinnerCard = document.getElementById("dinner-card");
const elDinnerCalories = document.getElementById("dinner-calories");
const elDinnerDishList = document.getElementById("dinner-dish-list");

const elAllergyTags = document.getElementById("allergy-tags");
const elClearAllergiesBtn = document.getElementById("clear-allergies");
const elSelectCommonAllergiesBtn = document.getElementById("select-common-allergies");

const elNutritionGrid = document.getElementById("nutrition-grid");
const elOriginList = document.getElementById("origin-list");
const elOriginAccordionTrigger = document.getElementById("origin-accordion-trigger");
const elOriginCard = document.getElementById("origin-card");

const elViewModeTray = document.getElementById("view-mode-tray");
const elViewModeList = document.getElementById("view-mode-list");

// 4. Initialisation
document.addEventListener("DOMContentLoaded", () => {
  loadSettings();
  initTheme();
  setupAllergyUI();
  setupEventListeners();
  updateDateUI();
  fetchAndRenderMeals();
});

// 5. Setup & State Management Logic
function loadSettings() {
  const savedKey = localStorage.getItem("neis_api_key");
  if (savedKey) {
    elApiKeyInput.value = savedKey;
  }
  
  const savedAllergies = localStorage.getItem("selected_allergies");
  if (savedAllergies) {
    JSON.parse(savedAllergies).forEach(id => selectedAllergies.add(Number(id)));
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem("theme") || "dark";
  if (savedTheme === "light") {
    document.documentElement.classList.remove("dark");
    document.documentElement.classList.add("light");
    elThemeToggle.innerHTML = '<i class="fa-solid fa-sun text-warning"></i>';
  } else {
    document.documentElement.classList.remove("light");
    document.documentElement.classList.add("dark");
    elThemeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
  }
}

function toggleTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  if (isDark) {
    document.documentElement.classList.remove("dark");
    document.documentElement.classList.add("light");
    elThemeToggle.innerHTML = '<i class="fa-solid fa-sun text-warning"></i>';
    localStorage.setItem("theme", "light");
  } else {
    document.documentElement.classList.remove("light");
    document.documentElement.classList.add("dark");
    elThemeToggle.innerHTML = '<i class="fa-solid fa-moon"></i>';
    localStorage.setItem("theme", "dark");
  }
}

// Build Allergy Pill Selectors in Sidebar
function setupAllergyUI() {
  elAllergyTags.innerHTML = "";
  Object.keys(ALLERGENS).forEach(id => {
    const allergyId = Number(id);
    const item = ALLERGENS[allergyId];
    
    const label = document.createElement("label");
    label.className = `allergy-checkbox-label ${selectedAllergies.has(allergyId) ? "selected" : ""}`;
    label.dataset.id = allergyId;
    
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedAllergies.has(allergyId);
    
    checkbox.addEventListener("change", (e) => {
      if (checkbox.checked) {
        selectedAllergies.add(allergyId);
        label.classList.add("selected");
      } else {
        selectedAllergies.delete(allergyId);
        label.classList.remove("selected");
      }
      saveAllergies();
      renderActiveMeals(); // Re-render meals to update warnings immediately
    });
    
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(`${item.emoji} ${item.name}`));
    elAllergyTags.appendChild(label);
  });
}

function saveAllergies() {
  localStorage.setItem("selected_allergies", JSON.stringify(Array.from(selectedAllergies)));
}

// 6. UI Events Binding
function setupEventListeners() {
  elThemeToggle.addEventListener("click", toggleTheme);
  
  elSettingsToggle.addEventListener("click", () => {
    elApiModal.style.display = "flex";
  });
  
  elModalClose.addEventListener("click", () => {
    elApiModal.style.display = "none";
  });
  
  window.addEventListener("click", (e) => {
    if (e.target === elApiModal) {
      elApiModal.style.display = "none";
    }
  });
  
  elSaveSettings.addEventListener("click", () => {
    const keyVal = elApiKeyInput.value.trim();
    if (keyVal) {
      localStorage.setItem("neis_api_key", keyVal);
    } else {
      localStorage.removeItem("neis_api_key");
    }
    elApiModal.style.display = "none";
    fetchAndRenderMeals();
  });
  
  // Date Nav Arrows
  elPrevDay.addEventListener("click", () => {
    triggerSlideAnimation("animate-slide-left");
    currentDate.setDate(currentDate.getDate() - 1);
    updateDateUI();
    fetchAndRenderMeals();
  });
  
  elNextDay.addEventListener("click", () => {
    triggerSlideAnimation("animate-slide-right");
    currentDate.setDate(currentDate.getDate() + 1);
    updateDateUI();
    fetchAndRenderMeals();
  });
  
  elGoToday.addEventListener("click", () => {
    const today = new Date();
    if (currentDate.toDateString() !== today.toDateString()) {
      const isFuture = today > currentDate;
      triggerSlideAnimation(isFuture ? "animate-slide-right" : "animate-slide-left");
      currentDate = today;
      updateDateUI();
      fetchAndRenderMeals();
    }
  });
  
  // Custom Calendar click forwards to hidden input type="date"
  elCalendarBtn.addEventListener("click", () => {
    elHiddenDatePicker.showPicker();
  });
  
  elHiddenDatePicker.addEventListener("change", (e) => {
    if (e.target.value) {
      const selected = new Date(e.target.value);
      const isFuture = selected > currentDate;
      triggerSlideAnimation(isFuture ? "animate-slide-right" : "animate-slide-left");
      currentDate = selected;
      updateDateUI();
      fetchAndRenderMeals();
    }
  });
  
  elRetryBtn.addEventListener("click", fetchAndRenderMeals);
  
  // Allergy Sidebar Buttons
  elClearAllergiesBtn.addEventListener("click", () => {
    selectedAllergies.clear();
    saveAllergies();
    setupAllergyUI();
    renderActiveMeals();
  });
  
  elSelectCommonAllergiesBtn.addEventListener("click", () => {
    // Select common allergens (Egg-1, Milk-2, Wheat-6)
    [1, 2, 6].forEach(id => selectedAllergies.add(id));
    saveAllergies();
    setupAllergyUI();
    renderActiveMeals();
  });
  
  // Accordion Toggle
  elOriginAccordionTrigger.addEventListener("click", () => {
    elOriginCard.classList.toggle("open");
  });

  // View Switcher Tabs
  elViewModeTray.addEventListener("click", () => switchViewMode("tray"));
  elViewModeList.addEventListener("click", () => switchViewMode("list"));
}

function triggerSlideAnimation(className) {
  elMealContentArea.classList.remove("animate-slide-left", "animate-slide-right");
  // Trigger reflow
  void elMealContentArea.offsetWidth;
  elMealContentArea.classList.add(className);
}

function updateDateUI() {
  const yyyy = currentDate.getFullYear();
  const mm = String(currentDate.getMonth() + 1).padStart(2, "0");
  const dd = String(currentDate.getDate()).padStart(2, "0");
  
  const weekDays = ["일", "월", "화", "수", "목", "금", "토"];
  const dayName = weekDays[currentDate.getDay()];
  
  elCurrentDateText.textContent = `${yyyy}년 ${mm}월 ${dd}일 (${dayName})`;
  elHiddenDatePicker.value = `${yyyy}-${mm}-${dd}`;
}

// Convert Date Object to YYYYMMDD string format
function getFormattedDate(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

// 7. NEIS API Call Logic with CORS Fallback Proxy
async function fetchMealsFromNeis(dateStr) {
  const userKey = localStorage.getItem("neis_api_key") || "";
  let url = `${API_BASE_URL}?Type=json&ATPT_OFCDC_SC_CODE=${ATPT_OFCDC_SC_CODE}&SD_SCHUL_CODE=${SD_SCHUL_CODE}&MLSV_YMD=${dateStr}`;
  
  if (userKey) {
    url += `&KEY=${userKey}`;
  }

  // 1. Try Direct Fetch
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const data = await response.json();
    return data;
  } catch (directError) {
    console.warn("Direct fetch failed (likely CORS or network), trying allorigins.win fallback...", directError);
    
    // 2. Try proxy backup
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    try {
      const response = await fetch(proxyUrl);
      if (!response.ok) throw new Error(`Proxy response error! status: ${response.status}`);
      const outerData = await response.json();
      const innerData = JSON.parse(outerData.contents);
      return innerData;
    } catch (proxyError) {
      console.error("CORS proxy backup also failed:", proxyError);
      throw new Error("네이스 API 데이터를 불러올 수 없습니다. 일시적인 네트워크 장애이거나 학교 정보가 변경되었을 수 있습니다.");
    }
  }
}

// 8. Controller: Fetch & Handle States
async function fetchAndRenderMeals() {
  const dateStr = getFormattedDate(currentDate);
  
  // Set UI State: Loading
  elMealLoading.style.display = "flex";
  elMealError.style.display = "none";
  elMealEmpty.style.display = "none";
  elMealContentArea.style.display = "none";
  
  try {
    const data = await fetchMealsFromNeis(dateStr);
    
    // Check NEIS response status
    if (data.mealServiceDietInfo) {
      cachedMealData = data.mealServiceDietInfo[1].row;
      elMealLoading.style.display = "none";
      elMealContentArea.style.display = "block";
      renderActiveMeals();
    } else if (data.RESULT && data.RESULT.CODE === "INFO-200") {
      // INFO-200 means "No matching data found" (Weekends, holidays, vacation)
      cachedMealData = null;
      elMealLoading.style.display = "none";
      elMealEmpty.style.display = "flex";
      clearSideCards();
    } else {
      // Other error code
      const msg = data.RESULT ? data.RESULT.MESSAGE : "알 수 없는 응답 형식";
      throw new Error(msg);
    }
  } catch (err) {
    cachedMealData = null;
    console.error("Meal load error: ", err);
    elErrorMessage.textContent = err.message;
    elMealLoading.style.display = "none";
    elMealError.style.display = "flex";
    clearSideCards();
  }
}

// Clean sidebar details when there is no meal data
function clearSideCards() {
  elNutritionGrid.innerHTML = `
    <div class="nutrition-item" style="grid-column: span 2; text-align: center; color: var(--text-dim);">
      등록된 영양성분 정보가 없습니다.
    </div>
  `;
  elOriginList.innerHTML = `<div style="text-align: center; color: var(--text-dim);">원산지 정보가 존재하지 않습니다.</div>`;
}

// 9. Parsing Utilities
// Parses dish strings. Format: "요리명 (1.2.5.6.10)" or "요리명"
function parseDishString(dishStr) {
  // Replace br tags and clean whitespace
  const rawClean = dishStr.replace(/<br\s*\/?>/gi, "\n").trim();
  const lines = rawClean.split("\n").filter(line => line.trim() !== "");
  
  return lines.map(line => {
    // Regex matches the recipe name and allergy numbers inside parentheses at the end
    const allergenRegex = /\s*\((\d+(?:\.\d+)*)\)\s*$/;
    const match = line.match(allergenRegex);
    
    if (match) {
      const name = line.replace(allergenRegex, "").trim();
      const allergenIds = match[1].split(".").map(Number);
      return { name, allergens: allergenIds };
    } else {
      return { name: line.trim(), allergens: [] };
    }
  });
}

// Parses Nutrition info. Format: "탄수화물(g) : 140.6<br/>단백질(g) : 39.8"
function parseNutritionString(nutStr) {
  if (!nutStr) return [];
  const lines = nutStr.replace(/<br\s*\/?>/gi, "\n").split("\n");
  
  return lines.map(line => {
    const parts = line.split(":");
    if (parts.length >= 2) {
      const title = parts[0].trim();
      const value = parts[1].trim();
      
      // Match unit (e.g. g, mg, kcal, R.E)
      const unitRegex = /\(([^)]+)\)/;
      const unitMatch = title.match(unitRegex);
      const unit = unitMatch ? unitMatch[1] : "";
      const name = title.replace(unitRegex, "").trim();
      
      return { name, value, unit };
    }
    return null;
  }).filter(item => item !== null);
}

// Parses Origin information. Format: "쌀 : 국내산<br/>돼지고기 : 국내산"
function parseOriginString(originStr) {
  if (!originStr) return [];
  const lines = originStr.replace(/<br\s*\/?>/gi, "\n").split("\n");
  
  return lines.map(line => {
    const parts = line.split(":");
    if (parts.length >= 2) {
      return {
        ingredient: parts[0].trim(),
        origin: parts[1].trim()
      };
    }
    // Handle format "배추김치(국내산)" if colon is missing
    if (line.includes("(")) {
      const match = line.match(/([^(]+)\(([^)]+)\)/);
      if (match) {
        return {
          ingredient: match[1].trim(),
          origin: match[2].trim()
        };
      }
    }
    return { ingredient: line.trim(), origin: "상세 기재" };
  }).filter(item => item.ingredient !== "");
}

// 10. Renderer Functions
function renderActiveMeals() {
  if (!cachedMealData) return;

  // Initialize display settings
  elLunchCard.style.display = "none";
  elDinnerCard.style.display = "none";
  
  let nutritionData = "";
  let originData = "";
  
  // Toggle Visibility of Tray View vs List View in the cards
  const trayViews = document.querySelectorAll(".meal-tray-view");
  const listViews = document.querySelectorAll(".meal-list-view");
  if (viewMode === "tray") {
    trayViews.forEach(el => el.style.display = "block");
    listViews.forEach(el => el.style.display = "none");
  } else {
    trayViews.forEach(el => el.style.display = "none");
    listViews.forEach(el => el.style.display = "block");
  }

  // Render meals
  cachedMealData.forEach(row => {
    const mealCode = row.MMEAL_SC_CODE; // 2: Lunch, 3: Dinner
    const dishList = parseDishString(row.DDISH_NM);
    const cal = row.CAL_INFO;
    
    // Accumulate nutrition and origin info (usually attached to lunch, but merge just in case)
    if (row.NTR_INFO) nutritionData = row.NTR_INFO;
    if (row.ORPLC_INFO) originData = row.ORPLC_INFO;

    if (mealCode === "2") {
      // Lunch
      elLunchCard.style.display = "block";
      elLunchCalories.innerHTML = `<i class="fa-solid fa-fire text-warning"></i> ${cal}`;
      renderDishList(dishList, elLunchDishList);
      renderVisualTray("lunch", dishList);
    } else if (mealCode === "3") {
      // Dinner
      elDinnerCard.style.display = "block";
      elDinnerCalories.innerHTML = `<i class="fa-solid fa-fire text-warning"></i> ${cal}`;
      renderDishList(dishList, elDinnerDishList);
      renderVisualTray("dinner", dishList);
    }
  });
  
  // Render Sidebars
  renderNutrition(nutritionData);
  renderOrigin(originData);
}

function renderDishList(dishes, containerElement) {
  containerElement.innerHTML = "";
  
  dishes.forEach(dish => {
    const li = document.createElement("li");
    li.className = "dish-item";
    
    // Check if any of this dish's allergens are in the user's warning set
    const matchesAllergy = dish.allergens.some(id => selectedAllergies.has(id));
    if (matchesAllergy) {
      li.classList.add("allergy-warning");
    }
    
    const nameSpan = document.createElement("span");
    nameSpan.className = "dish-name";
    nameSpan.textContent = dish.name;
    li.appendChild(nameSpan);
    
    const badgesDiv = document.createElement("div");
    badgesDiv.className = "dish-allergens";
    
    dish.allergens.forEach(allergenId => {
      const allergen = ALLERGENS[allergenId];
      if (allergen) {
        const span = document.createElement("span");
        // Apply special match design if the user is allergic to it
        const isMatched = selectedAllergies.has(allergenId);
        span.className = `allergen-badge ${isMatched ? "allergy-match" : ""}`;
        span.title = allergen.name;
        span.textContent = `${allergen.emoji} ${allergen.name}`;
        badgesDiv.appendChild(span);
      }
    });
    
    li.appendChild(badgesDiv);
    containerElement.appendChild(li);
  });
}

function renderNutrition(nutStr) {
  elNutritionGrid.innerHTML = "";
  const parsed = parseNutritionString(nutStr);
  
  if (parsed.length === 0) {
    elNutritionGrid.innerHTML = `
      <div class="nutrition-item" style="grid-column: span 2; text-align: center; color: var(--text-dim);">
        영양 성분 데이터가 누락되었습니다.
      </div>
    `;
    return;
  }
  
  parsed.forEach(item => {
    const div = document.createElement("div");
    div.className = "nutrition-item";
    
    const nameSpan = document.createElement("span");
    nameSpan.className = "nutrition-name";
    nameSpan.textContent = item.name + (item.unit ? ` (${item.unit})` : "");
    
    const valueSpan = document.createElement("span");
    valueSpan.className = "nutrition-value";
    valueSpan.textContent = item.value;
    
    div.appendChild(nameSpan);
    div.appendChild(valueSpan);
    elNutritionGrid.appendChild(div);
  });
}

function renderOrigin(originStr) {
  elOriginList.innerHTML = "";
  const parsed = parseOriginString(originStr);
  
  if (parsed.length === 0) {
    elOriginList.innerHTML = `<div style="text-align: center; color: var(--text-dim);">상세 원산지 기재 사항이 없습니다.</div>`;
    return;
  }
  
  parsed.forEach(item => {
    const row = document.createElement("div");
    row.className = "origin-row";
    
    const ingredientSpan = document.createElement("span");
    ingredientSpan.textContent = item.ingredient;
    
    const originSpan = document.createElement("span");
    originSpan.textContent = item.origin;
    
    row.appendChild(ingredientSpan);
    row.appendChild(originSpan);
    elOriginList.appendChild(row);
  });
}

// 11. Visual Tray Subroutines
function switchViewMode(mode) {
  viewMode = mode;
  if (mode === "tray") {
    elViewModeTray.classList.add("active");
    elViewModeList.classList.remove("active");
  } else {
    elViewModeList.classList.add("active");
    elViewModeTray.classList.remove("active");
  }
  renderActiveMeals();
}

function categorizeDishes(dishes) {
  const tray = {
    rice: null,
    soup: null,
    side1: null,
    side2: null,
    side3: null,
    dessert: null
  };
  
  let sideCount = 1;
  
  dishes.forEach(dish => {
    const name = dish.name;
    const n = name.toLowerCase();
    
    // 1. Soup/Stew detection
    if (name.endsWith("국") || name.endsWith("탕") || name.endsWith("찌개") || name.includes("전골") || name.includes("수프") || name.includes("스프") || name.includes("샤브샤브")) {
      if (!tray.soup) {
        tray.soup = { ...dish, emoji: getEmojiForDish(name, "🍲"), realImage: "images/real_soup.png" };
      } else {
        assignSideDish(dish);
      }
    }
    // 2. Rice / Carb main detection
    else if (name.endsWith("밥") || name.endsWith("죽") || name.endsWith("필라프") || name.endsWith("스파게티") || name.includes("파스타") || name.endsWith("면") || name.endsWith("우동") || name.endsWith("짜장면") || name.endsWith("짬뽕") || name.includes("국수") || name.includes("칼국수")) {
      if (!tray.rice) {
        tray.rice = { ...dish, emoji: getEmojiForDish(name, "🍚"), realImage: "images/real_rice.png" };
      } else {
        assignSideDish(dish);
      }
    }
    // 3. Dessert / Drink detection
    else if (name.includes("주스") || name.includes("쥬스") || name.includes("우유") || name.includes("과일") || name.includes("푸딩") || name.includes("요구르트") || name.includes("요플레") || name.includes("케이크") || name.includes("떡") || name.includes("젤리") || name.includes("식혜") || name.includes("에이드") || name.includes("참스") || name.includes("요거트") || name.includes("메론") || name.includes("수박") || name.includes("포도") || name.includes("바나나") || name.includes("파인애플") || name.includes("사과") || name.includes("골드키위")) {
      if (!tray.dessert) {
        tray.dessert = { ...dish, emoji: getEmojiForDish(name, "🍎"), realImage: null };
      } else {
        assignSideDish(dish);
      }
    }
    // 4. Side dishes
    else {
      assignSideDish(dish);
    }
  });
  
  function assignSideDish(dish) {
    const name = dish.name;
    const n = name.toLowerCase();
    const emoji = getEmojiForDish(name, "🍳");
    let realImage = null;
    
    // Choose appropriate realistic photo if keywords match
    if (n.includes("김치") || n.includes("깍두기") || n.includes("겉절이") || n.includes("석박지") || n.includes("총각김치")) {
      realImage = "images/real_kimchi.png";
    } else if (n.includes("돈까스") || n.includes("돈가스") || n.includes("커틀릿") || n.includes("튀김") || n.includes("크로켓") || n.includes("가스") || n.includes("김말이")) {
      realImage = "images/real_fry.png";
    } else if (n.includes("생선") || n.includes("고등어") || n.includes("조기") || n.includes("갈치") || n.includes("가자미") || n.includes("삼치") || n.includes("임연수") || n.includes("구이")) {
      realImage = "images/real_fish.png";
    } else if (n.includes("스테이크") || n.includes("함박") || n.includes("불고기") || n.includes("갈비") || n.includes("제육") || n.includes("돈육") || n.includes("고기") || n.includes("닭") || n.includes("치킨") || n.includes("장조림") || n.includes("보쌈") || n.includes("수육")) {
      realImage = "images/real_meat.png";
    }
    
    const itemWithImage = { ...dish, emoji, realImage };
    
    if (sideCount === 1) {
      tray.side1 = itemWithImage;
      sideCount++;
    } else if (sideCount === 2) {
      tray.side2 = itemWithImage;
      sideCount++;
    } else {
      tray.side3 = itemWithImage;
      sideCount++;
    }
  }

  // Set default items if slots are completely empty, for visual completeness
  if (!tray.rice) tray.rice = { name: "흰밥 (기본)", allergens: [], emoji: "🍚", realImage: "images/real_rice.png" };
  if (!tray.soup) tray.soup = { name: "생수 (기본)", allergens: [], emoji: "🥛", realImage: "images/real_soup.png" };
  if (!tray.side3) tray.side3 = { name: "맛김치 (기본)", allergens: [], emoji: "🥬", realImage: "images/real_kimchi.png" };
  
  return tray;
}

function getEmojiForDish(name, defaultEmoji) {
  const n = name.toLowerCase();
  
  if (n.includes("김치") || n.includes("깍두기") || n.includes("겉절이") || n.includes("석박지") || n.includes("총각김치")) return "🥬";
  if (n.includes("돈까스") || n.includes("돈가스") || n.includes("커틀릿") || n.includes("튀김") || n.includes("크로켓") || n.includes("텐더")) return "🍤";
  if (n.includes("치킨") || n.includes("닭") || n.includes("닭강정") || n.includes("닭고기") || n.includes("찜닭") || n.includes("삼계탕")) return "🍗";
  if (n.includes("스테이크") || n.includes("함박") || n.includes("갈비") || n.includes("불고기") || n.includes("돈육") || n.includes("제육") || n.includes("삼겹살") || n.includes("장조림") || n.includes("보쌈") || n.includes("수육")) return "🥩";
  if (n.includes("생선") || n.includes("고등어") || n.includes("조기") || n.includes("갈치") || n.includes("가자미") || n.includes("삼치") || n.includes("임연수") || n.includes("코다리")) return "🐟";
  if (n.includes("오징어") || n.includes("낙지") || n.includes("쭈꾸미") || n.includes("문어")) return "🦑";
  if (n.includes("새우") || n.includes("쉬림프")) return "🦐";
  if (n.includes("계란") || n.includes("달걀") || n.includes("메추리알")) return "🥚";
  if (n.includes("두부") || n.includes("콩") || n.includes("청국장")) return "🌱";
  if (n.includes("만두")) return "🥟";
  if (n.includes("샐러드") || n.includes("무침") || n.includes("겉절이")) return "🥗";
  if (n.includes("스파게티") || n.includes("파스타") || n.includes("짜장면") || n.includes("짬뽕") || n.includes("국수") || n.includes("라면") || n.includes("우동") || n.includes("쫄면") || n.includes("냉면") || n.includes("당면") || n.includes("잡채")) return "🍝";
  if (n.includes("빵") || n.includes("샌드위치") || n.includes("토스트") || n.includes("핫도그") || n.includes("와플")) return "🍞";
  if (n.includes("피자")) return "🍕";
  if (n.includes("떡볶이") || n.includes("순대") || n.includes("김말이")) return "🍢";
  if (n.includes("사과") || n.includes("배") || n.includes("멜론") || n.includes("메론") || n.includes("수박") || n.includes("포도") || n.includes("바나나") || n.includes("귤") || n.includes("오렌지") || n.includes("방울토마토") || n.includes("키위") || n.includes("과일")) return "🍎";
  if (n.includes("주스") || n.includes("쥬스") || n.includes("에이드") || n.includes("식혜") || n.includes("음료") || n.includes("감귤주스")) return "🧃";
  if (n.includes("아이스크림") || n.includes("샤베트") || n.includes("설레임")) return "🍦";
  if (n.includes("케이크") || n.includes("머핀") || n.includes("쿠키") || n.includes("푸딩") || n.includes("젤리")) return "🍰";
  if (n.includes("우유")) return "🥛";
  if (n.includes("김구이") || n.includes("김")) return "🍙";
  if (n.includes("볶음밥") || n.includes("비빔밥") || n.includes("오므라이스") || n.includes("덮밥") || n.includes("카레") || n.includes("하이라이스")) return "🍛";
  
  return defaultEmoji;
}

function renderVisualTray(prefix, dishes) {
  const tray = categorizeDishes(dishes);
  const slots = ["rice", "soup", "side1", "side2", "side3", "dessert"];
  
  slots.forEach(slot => {
    const el = document.getElementById(`${prefix}-tray-${slot}`);
    if (!el) return;
    
    const item = tray[slot];
    const elName = el.querySelector(".food-name");
    const elEmoji = el.querySelector(".food-emoji");
    const elTooltip = el.querySelector(".tooltip");
    
    if (item && item.name) {
      elName.textContent = item.name;
      
      // Render realistic image or emoji fallback plate
      if (item.realImage) {
        elEmoji.innerHTML = `<img class="food-image" src="${item.realImage}" alt="${item.name}">`;
      } else {
        elEmoji.textContent = item.emoji;
      }
      
      // Check for user matched allergies
      const matchesAllergy = item.allergens.some(id => selectedAllergies.has(id));
      if (matchesAllergy) {
        el.classList.add("allergy-warning");
      } else {
        el.classList.remove("allergy-warning");
      }
      
      // Render interactive tooltip content
      let tooltipContent = `<div class="tooltip-title">${item.name}</div>`;
      if (item.allergens.length > 0) {
        tooltipContent += `<div style="margin-top: 4px; font-size: 0.72rem; color: var(--text-muted);">알레르기 유발 성분:</div>`;
        tooltipContent += `<div class="tooltip-allergens">`;
        item.allergens.forEach(allergenId => {
          const allergen = ALLERGENS[allergenId];
          if (allergen) {
            const isMatched = selectedAllergies.has(allergenId);
            tooltipContent += `<span class="${isMatched ? 'matched' : ''}">${allergen.emoji} ${allergen.name}</span>`;
          }
        });
        tooltipContent += `</div>`;
        if (matchesAllergy) {
          tooltipContent += `<div style="color: var(--danger-color); font-weight: 700; margin-top: 6px;"><i class="fa-solid fa-triangle-exclamation"></i> 섭취 주의! 알레르기 유발 물질 포함</div>`;
        }
      } else {
        tooltipContent += `<div style="color: var(--text-dim); margin-top: 4px; font-size: 0.72rem;">알레르기 유발 성분 없음</div>`;
      }
      
      elTooltip.innerHTML = tooltipContent;
      el.style.opacity = "1";
      el.style.pointerEvents = "auto";
    } else {
      // Empty tray slot
      elName.textContent = "--";
      elEmoji.textContent = "🍽️";
      elTooltip.innerHTML = `<div class="tooltip-title">정보 없음</div><div style="color: var(--text-dim); font-size: 0.72rem;">이 칸은 준비된 음식이 없습니다.</div>`;
      el.classList.remove("allergy-warning");
      el.style.opacity = "0.45";
    }
  });
}
