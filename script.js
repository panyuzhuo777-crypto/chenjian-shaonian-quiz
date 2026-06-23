const state = {
  data: null,
  gender: null,
  questionIndex: 0,
  answers: [],
  musicWanted: true,
  musicBlocked: false,
  result: null
};

const els = {};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  bindElements();
  bindEvents();

  try {
    state.data = await loadQuizData();
    normalizeQuizData();
    setMusicButton();
    attemptPlayMusic();
    setTimeout(() => showScreen("home"), 1100);
  } catch (error) {
    console.error("Quiz data failed to load.", error);
    showScreen("error");
  }
}

function bindElements() {
  [
    "loading",
    "home",
    "gender",
    "quiz",
    "result",
    "error",
    "bgm",
    "musicToggleHome",
    "musicToggleGlobal",
    "startBtn",
    "questionCounter",
    "progressFill",
    "questionText",
    "optionsList",
    "prevBtn",
    "restartQuizBtn",
    "roleBlur",
    "roleImage",
    "resultTitle",
    "tieNotice",
    "topPercent",
    "resultText",
    "rankingList",
    "copyBtn",
    "restartBtn",
    "copyStatus"
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  els.startBtn.addEventListener("click", () => {
    unlockAudio();
    showScreen("gender");
  });

  document.querySelectorAll("[data-gender]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio();
      startQuiz(button.dataset.gender);
    });
  });

  els.prevBtn.addEventListener("click", goPrevious);
  els.restartQuizBtn.addEventListener("click", resetAll);
  els.restartBtn.addEventListener("click", resetAll);
  els.copyBtn.addEventListener("click", copyResult);
  els.musicToggleHome.addEventListener("click", toggleMusic);
  els.musicToggleGlobal.addEventListener("click", toggleMusic);

  document.addEventListener(
    "pointerdown",
    () => {
      if (state.musicBlocked && state.musicWanted) {
        attemptPlayMusic();
      }
    },
    { once: false }
  );
}

async function loadQuizData() {
  const response = await fetch("quiz.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

function normalizeQuizData() {
  const roleAssets = {
    xia_yingxi: "assets/xia-yingxi.png",
    shen_siyi: "assets/shen-siyi.png",
    ye_qiong: "assets/ye-qiong.png",
    yang_chenxiao: "assets/yang-chenxiao.png",
    he_zhao: "assets/he-zhao.png",
    lu_taibai: "assets/lu-taibai.png"
  };

  state.data.roles.forEach((role) => {
    role.coverImage = roleAssets[role.id] || role.coverImage;
  });
}

function showScreen(name) {
  document.body.dataset.screen = name;

  document.querySelectorAll(".screen").forEach((screen) => {
    screen.classList.remove("screen-active");
  });
  els[name].classList.add("screen-active");
}

function getQuestions() {
  return state.data.questions[state.gender] || [];
}

function getCandidateRoles() {
  const allowed = state.data.genderFlow.options.find((option) => option.id === state.gender)?.roles || [];
  return state.data.roles.filter((role) => allowed.includes(role.id));
}

function startQuiz(gender) {
  state.gender = gender;
  state.questionIndex = 0;
  state.answers = [];
  state.result = null;
  els.copyStatus.textContent = "";
  renderQuestion();
  showScreen("quiz");
}

function renderQuestion() {
  const questions = getQuestions();
  const question = questions[state.questionIndex];
  const total = questions.length;
  const number = String(state.questionIndex + 1).padStart(2, "0");

  els.questionCounter.textContent = `第 ${number} 段訊號`;
  els.progressFill.style.width = `${((state.questionIndex + 1) / total) * 100}%`;
  els.questionText.textContent = question.question;
  els.prevBtn.disabled = state.questionIndex === 0;
  els.prevBtn.style.opacity = state.questionIndex === 0 ? "0.55" : "1";

  els.optionsList.innerHTML = "";
  question.options.forEach((option) => {
    const button = document.createElement("button");
    button.className = "option-button";
    button.type = "button";
    button.textContent = option.text;
    button.dataset.optionId = option.id;

    const selected = state.answers[state.questionIndex]?.id === option.id;
    if (selected) {
      button.classList.add("selected");
    }

    button.addEventListener("click", () => selectOption(option));
    els.optionsList.appendChild(button);
  });
}

function selectOption(option) {
  unlockAudio();
  state.answers[state.questionIndex] = option;

  const buttons = [...els.optionsList.querySelectorAll(".option-button")];
  buttons.forEach((button) => {
    button.classList.toggle("selected", button.dataset.optionId === option.id);
  });

  window.setTimeout(() => {
    const questions = getQuestions();
    if (state.questionIndex < questions.length - 1) {
      state.questionIndex += 1;
      renderQuestion();
    } else {
      renderResult();
      showScreen("result");
    }
  }, 180);
}

function goPrevious() {
  unlockAudio();
  if (state.questionIndex === 0) {
    return;
  }
  state.questionIndex -= 1;
  renderQuestion();
}

function calculateScores() {
  const roles = getCandidateRoles();
  const scores = Object.fromEntries(roles.map((role) => [role.id, 0]));

  state.answers.forEach((answer) => {
    Object.entries(answer.score || {}).forEach(([roleId, value]) => {
      if (roleId in scores) {
        scores[roleId] += value;
      }
    });
  });

  return roles
    .map((role) => {
      const rawScore = scores[role.id] || 0;
      const percent = Math.round((rawScore / role.maxScore) * 100);
      return { role, rawScore, percent };
    })
    .sort((a, b) => b.percent - a.percent || b.rawScore - a.rawScore);
}

function renderResult() {
  const ranking = calculateScores();
  const top = ranking[0];
  const tied = ranking.filter((item) => item.percent === top.percent);
  state.result = { ranking, top };

  setRoleCover(top.role);
  els.resultTitle.textContent = `你接收到的是「${top.role.roleName}」的頻率`;
  els.resultText.textContent = top.role.resultText;
  els.tieNotice.classList.toggle("hidden", tied.length < 2);
  els.topPercent.textContent = formatPercentLabel(top.percent, true);

  els.rankingList.innerHTML = "";
  ranking.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "rank-item";

    const head = document.createElement("div");
    head.className = "rank-head";

    const name = document.createElement("span");
    name.className = "rank-name";
    name.textContent = `${index + 1}. ${item.role.roleName}`;

    const percent = document.createElement("span");
    percent.className = "rank-percent";
    percent.textContent = formatPercentLabel(item.percent, false);

    const bar = document.createElement("div");
    bar.className = "frequency-bar";

    const fill = document.createElement("div");
    fill.className = "frequency-fill";
    if (item.percent < 0) {
      fill.classList.add("negative");
    }
    fill.style.width = `${Math.min(Math.abs(item.percent), 140)}%`;

    head.append(name, percent);
    bar.appendChild(fill);
    row.append(head, bar);
    els.rankingList.appendChild(row);
  });
}

function setRoleCover(role) {
  const coverPath = role.coverImage;
  const separator = coverPath.includes("?") ? "&" : "?";
  const coverUrl = `${coverPath}${separator}v=chenjian-role-cover-1`;

  els.roleImage.removeAttribute("src");
  els.roleBlur.removeAttribute("src");
  els.roleImage.alt = `${role.roleName}角色封面`;

  els.roleImage.onload = () => {
    els.roleImage.classList.remove("image-load-failed");
  };

  els.roleImage.onerror = () => {
    els.roleImage.classList.add("image-load-failed");
    console.error(`角色封面載入失敗：${role.roleName}｜${coverUrl}`);
  };

  els.roleBlur.onerror = () => {
    console.error(`角色封面模糊背景載入失敗：${role.roleName}｜${coverUrl}`);
  };

  els.roleImage.src = coverUrl;
  els.roleBlur.src = coverUrl;
}

function formatPercentLabel(percent, top) {
  if (percent < 0) {
    return `頻率偏離｜${percent}%`;
  }
  return `${top ? "頻率共振值" : "角色匹配度"}｜${percent}%`;
}

async function copyResult() {
  if (!state.result) {
    return;
  }

  const { top } = state.result;
  const text = top.role.shareText.replace("{{matchPercent}}", top.percent);

  try {
    await navigator.clipboard.writeText(text);
    els.copyStatus.textContent = "已複製到剪貼簿。";
  } catch (error) {
    els.copyStatus.textContent = "複製失敗，請長按文字手動複製。";
  }
}

function resetAll() {
  state.gender = null;
  state.questionIndex = 0;
  state.answers = [];
  state.result = null;
  els.copyStatus.textContent = "";
  showScreen("home");
}

function toggleMusic() {
  state.musicWanted = !state.musicWanted;
  state.musicBlocked = false;

  if (state.musicWanted) {
    attemptPlayMusic();
  } else {
    els.bgm.pause();
  }

  setMusicButton();
}

function setMusicButton() {
  [els.musicToggleHome, els.musicToggleGlobal].forEach((button) => {
    button.textContent = state.musicWanted ? "ON AIR" : "MUTE";
    button.setAttribute("aria-pressed", String(state.musicWanted));
  });
}

function unlockAudio() {
  if (state.musicWanted && els.bgm.paused) {
    attemptPlayMusic();
  }
}

function attemptPlayMusic() {
  if (!state.musicWanted) {
    return;
  }

  const playPromise = els.bgm.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise
      .then(() => {
        state.musicBlocked = false;
      })
      .catch(() => {
        state.musicBlocked = true;
      });
  }
}
