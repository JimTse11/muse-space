"use strict";

/*
 * Muse 空间（脱敏开源示例）
 * 零依赖、纯前端。所有席位、事项、方案与目标均为虚构示例数据，
 * 修改仅保存在浏览器 localStorage 中，不会发送到任何服务器。
 */

const STORAGE_KEY = "muse-space-demo-v1";
const STALE_AFTER_MS = 15 * 60 * 1000; // 状态超过 15 分钟视为已过期

const STATUS_LABELS = {
  online: "在线",
  busy: "忙碌",
  standby: "待命",
  offline: "离线",
  unknown: "未知",
};

const DECISION_LABELS = {
  pending: "待拍板",
  approved: "已批准",
  rejected: "已驳回",
};

const CHECK_DEFS = [
  { key: "independent", label: "独立作答" },
  { key: "cross", label: "交叉评审" },
  { key: "chairman", label: "主席裁决" },
];

const CHECK_LABELS = {
  pending: "待核查",
  pass: "通过",
  fail: "未通过",
};

/* 通用席位（示例）：状态仅用于演示状态点语义 */
const SEATS = {
  floor3: [
    { name: "负责人", role: "最终拍板", status: "online", color: "#fbbf24", big: true },
  ],
  floor2: [
    { name: "主席席位", role: "主持评审与裁决", status: "busy", color: "#a78bfa", big: true },
  ],
  floor1: [
    { name: "研究席", role: "资料与调研", status: "online", color: "#38bdf8" },
    { name: "编码席", role: "开发与修复", status: "busy", color: "#34d399" },
    { name: "评审席", role: "交叉检查", status: "online", color: "#f472b6" },
    { name: "视觉席", role: "界面与素材", status: "standby", color: "#fb923c" },
    { name: "数据席", role: "统计与分析", status: "busy", color: "#22d3ee" },
    { name: "运维席", role: "部署与巡检", status: "offline", color: "#94a3b8" },
    { name: "写作席", role: "文案与文档", status: "unknown", color: "#e879f9" },
  ],
};

const AREAS = {
  floor3: {
    title: "三楼 · 决策层",
    desc: "负责人所在楼层：查看战略目标，处理待拍板事项。示例中的目标与事项均为虚构内容，可在右侧面板自由修改。",
    list: ["战略目标大屏", "待拍板事项汇总", "批准 / 驳回 / 重开操作"],
  },
  floor2: {
    title: "二楼 · 主脑层",
    desc: "主席席位主持多席位评审，旁边的工具引擎墙展示可调用的通用工具类别（示例）。",
    list: ["主席席位", "工具引擎墙", "评审流程调度"],
  },
  floor1: {
    title: "一楼 · 模型工位",
    desc: "七个通用角色工位：研究、编码、评审、视觉、数据、运维、写作。状态点演示在线、忙碌、待命、离线与未知五种语义。",
    list: ["绿点：在在线或忙碌", "灰点：待命", "红点：离线", "空心点：未知或状态已过期"],
  },
  lobby: {
    title: "大堂 · 评审大屏",
    desc: "评审作战墙汇总候选方案的评分与三项核查进度：独立作答、交叉评审、主席裁决。点击右侧核查按钮可循环切换状态。",
    list: ["候选方案评分", "三项核查状态", "主席裁决结果"],
  },
};

function seedState() {
  return {
    strategy: "示例战略目标：用一支 AI 团队把想法更快做成可用的产品。",
    updatedAt: Date.now(),
    decisions: [
      {
        id: "demo-decision-1",
        title: "示例事项：是否把演示排期提前一周？",
        detail: "虚构示例，可批准、驳回或重开。",
        status: "pending",
      },
      {
        id: "demo-decision-2",
        title: "示例事项：确认新版首页视觉方向",
        detail: "虚构示例，已批准状态演示。",
        status: "approved",
      },
    ],
    candidates: [
      {
        id: "demo-candidate-a",
        name: "示例方案 A",
        score: 92,
        checks: { independent: "pass", cross: "pass", chairman: "pending" },
      },
      {
        id: "demo-candidate-b",
        name: "示例方案 B",
        score: 87,
        checks: { independent: "pass", cross: "pending", chairman: "pending" },
      },
      {
        id: "demo-candidate-c",
        name: "示例方案 C",
        score: 81,
        checks: { independent: "pass", cross: "fail", chairman: "pending" },
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.strategy !== "string" ||
      !Array.isArray(parsed.decisions) ||
      !Array.isArray(parsed.candidates)
    ) {
      return seedState();
    }
    if (typeof parsed.updatedAt !== "number") parsed.updatedAt = Date.now();
    return parsed;
  } catch (_err) {
    return seedState();
  }
}

let state = loadState();
let selectedArea = "lobby";

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_err) {
    /* localStorage 不可用时静默降级为内存状态 */
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isStale() {
  return Date.now() - state.updatedAt > STALE_AFTER_MS;
}

/* 状态过期后，所有席位按 unknown（空心点）显示，避免拿旧状态冒充实时状态 */
function effectiveStatus(status) {
  return isStale() ? "unknown" : status;
}

function robotHtml(seat) {
  const big = seat.big ? " big" : "";
  return `
    <div class="robot${big}" style="--robot:${escapeHtml(seat.color)}" aria-hidden="true">
      <span class="antenna"></span>
      <span class="head"><span class="eye left"></span><span class="eye right"></span></span>
      <span class="arm left"></span><span class="arm right"></span>
      <span class="body"></span>
    </div>`;
}

function seatHtml(seat) {
  const status = effectiveStatus(seat.status);
  const label = isStale() ? "已过期" : STATUS_LABELS[seat.status];
  return `
    <div class="seat">
      ${robotHtml(seat)}
      <div class="desk" aria-hidden="true"><div class="monitor"></div><div class="desk-bar"></div></div>
      <span class="seat-name">${escapeHtml(seat.name)}</span>
      <span class="seat-role">${escapeHtml(seat.role)}</span>
      <span class="seat-status"><i class="dot ${status}"></i>${escapeHtml(label)}</span>
    </div>`;
}

function renderSeats() {
  document.getElementById("seatFloor3").innerHTML = SEATS.floor3.map(seatHtml).join("");
  document.getElementById("seatFloor2").innerHTML = SEATS.floor2.map(seatHtml).join("");
  document.getElementById("seatFloor1").innerHTML = SEATS.floor1.map(seatHtml).join("");
}

function renderStatusMeta() {
  const time = new Date(state.updatedAt);
  const pad = (n) => String(n).padStart(2, "0");
  document.getElementById("updatedAt").textContent =
    `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())} ` +
    `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  document.getElementById("staleBadge").hidden = !isStale();
  document.getElementById("building").classList.toggle("stale", isStale());
}

function renderStrategy() {
  document.getElementById("strategyDisplay").textContent = state.strategy || "（尚未填写战略目标）";
  const input = document.getElementById("strategyInput");
  if (document.activeElement !== input) input.value = state.strategy;
}

function renderDecisionSummary() {
  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const item of state.decisions) {
    if (counts[item.status] !== undefined) counts[item.status] += 1;
  }
  document.getElementById("decisionSummary").innerHTML =
    `<span>待拍板 ${counts.pending}</span>` +
    `<span>已批准 ${counts.approved}</span>` +
    `<span>已驳回 ${counts.rejected}</span>`;
}

function renderDecisions() {
  const list = document.getElementById("decisionList");
  if (state.decisions.length === 0) {
    list.innerHTML = '<p class="empty">暂无事项，可在上方新增一条示例事项。</p>';
    return;
  }
  list.innerHTML = state.decisions
    .map((item) => {
      const actions =
        item.status === "pending"
          ? `<button type="button" class="small" data-decision-action="approved" data-id="${escapeHtml(item.id)}">批准</button>
             <button type="button" class="small" data-decision-action="rejected" data-id="${escapeHtml(item.id)}">驳回</button>`
          : `<button type="button" class="small" data-decision-action="pending" data-id="${escapeHtml(item.id)}">重开</button>`;
      return `
        <article class="item">
          <div class="item-head">
            <span class="item-title">${escapeHtml(item.title)}</span>
            <span class="tag ${escapeHtml(item.status)}">${DECISION_LABELS[item.status] || item.status}</span>
          </div>
          ${item.detail ? `<p class="item-detail">${escapeHtml(item.detail)}</p>` : ""}
          <div class="item-actions">${actions}</div>
        </article>`;
    })
    .join("");
}

function checkSummary(candidate) {
  return CHECK_DEFS.map(
    (def) => `${def.label}：${CHECK_LABELS[candidate.checks[def.key]] || "待核查"}`,
  ).join(" · ");
}

function renderLobby() {
  const wrap = document.getElementById("lobbyCandidates");
  if (state.candidates.length === 0) {
    wrap.innerHTML = '<p class="empty">暂无候选方案。</p>';
    return;
  }
  wrap.innerHTML = state.candidates
    .map(
      (candidate) => `
        <div class="lobby-candidate">
          <strong>${escapeHtml(candidate.name)}</strong>
          <span class="score">${escapeHtml(candidate.score)}</span>
          <div class="checks">${escapeHtml(checkSummary(candidate))}</div>
        </div>`,
    )
    .join("");
}

function renderCandidates() {
  const list = document.getElementById("candidateList");
  if (state.candidates.length === 0) {
    list.innerHTML = '<p class="empty">暂无候选方案，可在上方新增。</p>';
    return;
  }
  list.innerHTML = state.candidates
    .map((candidate) => {
      const checkButtons = CHECK_DEFS.map((def) => {
        const value = candidate.checks[def.key] || "pending";
        return `<button type="button" class="small check-btn ${value}"
          data-check-key="${def.key}" data-id="${escapeHtml(candidate.id)}"
          title="点击循环切换：待核查 → 通过 → 未通过">
          ${def.label}<br>${CHECK_LABELS[value]}</button>`;
      }).join("");
      return `
        <article class="item">
          <div class="item-head">
            <span class="item-title">${escapeHtml(candidate.name)}</span>
            <span class="tag">${escapeHtml(candidate.score)} 分</span>
          </div>
          <div class="candidate-edit">
            <label>改名
              <input type="text" maxlength="60" value="${escapeHtml(candidate.name)}"
                data-candidate-name="${escapeHtml(candidate.id)}">
            </label>
            <label>改分
              <input type="number" min="0" max="100" step="1" value="${escapeHtml(candidate.score)}"
                data-candidate-score="${escapeHtml(candidate.id)}">
            </label>
          </div>
          <div class="item-actions">
            <button type="button" class="small" data-candidate-save="${escapeHtml(candidate.id)}">保存改名 / 改分</button>
          </div>
          <div class="check-row">${checkButtons}</div>
        </article>`;
    })
    .join("");
}

function renderDetail() {
  const area = AREAS[selectedArea] || AREAS.lobby;
  document.getElementById("detailTitle").textContent = area.title;
  document.getElementById("detailDesc").textContent = area.desc;
  document.getElementById("detailList").innerHTML = area.list
    .map((line) => `<li>${escapeHtml(line)}</li>`)
    .join("");
  document.querySelectorAll(".floor").forEach((floor) => {
    floor.classList.toggle("active", floor.dataset.area === selectedArea);
  });
}

function renderAll() {
  renderSeats();
  renderStatusMeta();
  renderStrategy();
  renderDecisionSummary();
  renderDecisions();
  renderLobby();
  renderCandidates();
  renderDetail();
}

function newId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num)));
}

/* ---------- 事件绑定 ---------- */

// 点击楼层 / 区域打开详情
document.getElementById("building").addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-area-btn]");
  const floor = event.target.closest(".floor");
  const area = trigger?.dataset.areaBtn || floor?.dataset.area;
  if (area && AREAS[area]) {
    selectedArea = area;
    renderDetail();
  }
});

// 待拍板：新增
document.getElementById("decisionForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = document.getElementById("decisionTitle").value.trim();
  const detail = document.getElementById("decisionDetail").value.trim();
  if (!title) return;
  state.decisions.unshift({ id: newId("decision"), title, detail, status: "pending" });
  event.target.reset();
  saveState();
  renderAll();
});

// 待拍板：批准 / 驳回 / 重开
document.getElementById("decisionList").addEventListener("click", (event) => {
  const button = event.target.closest("[data-decision-action]");
  if (!button) return;
  const item = state.decisions.find((entry) => entry.id === button.dataset.id);
  if (!item) return;
  item.status = button.dataset.decisionAction;
  saveState();
  renderAll();
});

// 候选方案：新增
document.getElementById("candidateForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("candidateName").value.trim();
  if (!name) return;
  state.candidates.push({
    id: newId("candidate"),
    name,
    score: clampScore(document.getElementById("candidateScore").value),
    checks: { independent: "pending", cross: "pending", chairman: "pending" },
  });
  event.target.reset();
  document.getElementById("candidateScore").value = "80";
  saveState();
  renderAll();
});

// 候选方案：改名 / 改分保存 + 三项核查切换
document.getElementById("candidateList").addEventListener("click", (event) => {
  const saveButton = event.target.closest("[data-candidate-save]");
  if (saveButton) {
    const id = saveButton.dataset.candidateSave;
    const candidate = state.candidates.find((entry) => entry.id === id);
    if (!candidate) return;
    const nameInput = document.querySelector(`[data-candidate-name="${CSS.escape(id)}"]`);
    const scoreInput = document.querySelector(`[data-candidate-score="${CSS.escape(id)}"]`);
    const name = nameInput?.value.trim();
    if (name) candidate.name = name;
    candidate.score = clampScore(scoreInput?.value);
    saveState();
    renderAll();
    return;
  }

  const checkButton = event.target.closest("[data-check-key]");
  if (checkButton) {
    const candidate = state.candidates.find((entry) => entry.id === checkButton.dataset.id);
    if (!candidate) return;
    const key = checkButton.dataset.checkKey;
    const order = ["pending", "pass", "fail"];
    const current = candidate.checks[key] || "pending";
    candidate.checks[key] = order[(order.indexOf(current) + 1) % order.length];
    saveState();
    renderAll();
  }
});

// 战略目标：编辑保存
document.getElementById("strategyForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.strategy = document.getElementById("strategyInput").value.trim();
  saveState();
  renderAll();
});

// 示例状态时间：刷新 / 模拟过期（演示 >15 分钟过期逻辑）
document.getElementById("refreshStatusBtn").addEventListener("click", () => {
  state.updatedAt = Date.now();
  saveState();
  renderAll();
});
document.getElementById("expireStatusBtn").addEventListener("click", () => {
  state.updatedAt = Date.now() - STALE_AFTER_MS - 60 * 1000;
  saveState();
  renderAll();
});

// 一键恢复示例数据
document.getElementById("resetBtn").addEventListener("click", () => {
  if (!window.confirm("确定恢复为示例数据吗？当前修改将被清除。")) return;
  state = seedState();
  selectedArea = "lobby";
  saveState();
  renderAll();
});

// 每 30 秒复查一次过期状态
window.setInterval(() => {
  renderSeats();
  renderStatusMeta();
}, 30 * 1000);

saveState();
renderAll();
