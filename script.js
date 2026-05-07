import { initializeApp } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js";

import {
  getDatabase,
  ref,
  set,
  update,
  onValue,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBIjT4n4e9acZGNsOcaAIfYLUtFl0w-JXI",
  authDomain: "webbie-e2fdd.firebaseapp.com",
  databaseURL: "https://webbie-e2fdd-default-rtdb.firebaseio.com/",
  projectId: "webbie-e2fdd",
  storageBucket: "webbie-e2fdd.firebasestorage.app",
  messagingSenderId: "244918658798",
  appId: "1:244918658798:web:0edbd5221002918062b5ff"
};

const handZones = {
  "hands1.png": {
    left: 42,
    top: 65,
    width: 4,
    height: 11
  },
  "hands2.png": {
    left: 58,
    top: 60,
    width: 4,
    height: 13
  },
  "hands3.png": {
    left: 49,
    top: 60,
    width: 4,
    height: 8
  },
  "hands4.png": {
    left: 58,
    top: 50,
    width: 4,
    height: 8
  },
  "hands5.png": {
    left: 46,
    top: 55,
    width: 5,
    height: 7
  }
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const handsRef = ref(database, "hands");

const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const introOverlay = document.getElementById("introOverlay");
const bgFrame = document.getElementById("bg-frame");
const scene = document.querySelector(".scene");
const taskTooltip = document.getElementById("taskTooltip");

const backgrounds = ["bg1.png", "bg2.png", "bg3.png", "bg4.png"];
const otherHandImages = ["hands2.png", "hands3.png", "hands4.png", "hands5.png"];

let currentBackground = 0;
let heartbeatTimer = null;

let userId = localStorage.getItem("webbieUserId");

if (!userId) {
  userId = crypto.randomUUID();
  localStorage.setItem("webbieUserId", userId);
}

window.addEventListener("load", () => {
  searchInput.focus();
});

setInterval(() => {
  currentBackground++;

  if (currentBackground >= backgrounds.length) {
    currentBackground = 0;
  }

  bgFrame.src = backgrounds[currentBackground];
}, 700);

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const answer = searchInput.value.trim();

  if (!answer) {
    searchInput.focus();
    return;
  }

  localStorage.setItem("webbieGoal", answer);
  introOverlay.classList.add("hidden");

  await set(ref(database, `hands/${userId}`), {
    userId: userId,
    answer: answer,
    status: "active",
    hand: "hands1.png",
    createdAt: Date.now(),
    lastSeen: Date.now()
  });

  onDisconnect(ref(database, `hands/${userId}`)).update({
    status: "offline",
    disconnectedAt: serverTimestamp()
  });

  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
  }

  heartbeatTimer = setInterval(() => {
    update(ref(database, `hands/${userId}`), {
      lastSeen: Date.now()
    });
  }, 10000);
});

onValue(handsRef, (snapshot) => {
  document.querySelectorAll(".shared-hand").forEach((hand) => {
    hand.remove();
  });

  document.querySelectorAll(".hand-zone").forEach((zone) => {
    zone.remove();
  });

  taskTooltip.classList.remove("visible");
  taskTooltip.textContent = "";

  const hands = snapshot.val();

  if (!hands) {
    return;
  }

  Object.entries(hands).forEach(([id, data], index) => {
    const isRecentlySeen = Date.now() - data.lastSeen < 120000;

    if (data.status !== "active" || !isRecentlySeen) {
      return;
    }

    const hand = document.createElement("img");
    let handImage = "";

    if (id === userId) {
      handImage = "hands1.png";
      hand.src = handImage;
      hand.className = "shared-hand my-hand";
    } else {
      const handIndex = index % otherHandImages.length;
      handImage = otherHandImages[handIndex];
      hand.src = handImage;
      hand.className = "shared-hand";
    }

    hand.alt = data.answer;
    scene.appendChild(hand);

    const zoneInfo = handZones[handImage];

    if (!zoneInfo) {
      return;
    }

    const zone = document.createElement("button");
    zone.type = "button";
    zone.className = id === userId ? "hand-zone my-hand-zone" : "hand-zone";

    zone.style.left = `${zoneInfo.left}%`;
    zone.style.top = `${zoneInfo.top}%`;
    zone.style.width = `${zoneInfo.width}%`;
    zone.style.height = `${zoneInfo.height}%`;

    zone.addEventListener("mouseenter", () => {
      taskTooltip.textContent = data.answer;
      taskTooltip.classList.add("visible");
    });

    zone.addEventListener("mouseleave", () => {
      taskTooltip.classList.remove("visible");
      taskTooltip.textContent = "";
    });

    if (id === userId) {
      zone.addEventListener("click", async () => {
        await update(ref(database, `hands/${userId}`), {
          status: "done",
          finishedAt: Date.now()
        });

        localStorage.removeItem("webbieGoal");
      });
    }

    scene.appendChild(zone);
  });
});
