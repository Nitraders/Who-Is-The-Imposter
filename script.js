const socket = io();

const setupDiv = document.getElementById("setup");
const lobbyDiv = document.getElementById("lobby");
const gameDiv = document.getElementById("game");
const votingDiv = document.getElementById("voting");

let currentLobby = "";
let myId = "";
let players = {};

// === CREATE LOBBY ===
document.getElementById("createBtn").onclick = () => {
  const name = document.getElementById("playerName").value.trim();
  if (!name) return alert("Please enter your name first!");

  // Generate a random 5-character lobby code (letters + numbers)
  const code = Math.random().toString(36).substring(2, 7).toUpperCase();

  // Send create request to server
  socket.emit("createLobby", code, name);

  // Save and display
  currentLobby = code;
  document.getElementById("lobbyId").textContent = code;
  setupDiv.style.display = "none";
  lobbyDiv.style.display = "block";

  // Show the code clearly so friends can join
  alert(`✅ Lobby created!\nYour code is: ${code}\nTell your friends to join using this code.`);
};

// === JOIN LOBBY ===
document.getElementById("joinBtn").onclick = () => {
  const name = document.getElementById("playerName").value.trim();
  const code = document.getElementById("lobbyCode").value.trim().toUpperCase();
  if (!name || !code) return alert("Enter your name and the lobby code!");

  socket.emit("joinLobby", code, name);
  currentLobby = code;
  document.getElementById("lobbyId").textContent = code;
  setupDiv.style.display = "none";
  lobbyDiv.style.display = "block";
};

// === LOBBY UPDATES ===
socket.on("lobbyUpdate", (playersList) => {
  players = playersList;
  const ul = document.getElementById("playerList");
  ul.innerHTML = "";
  for (let id in playersList) {
    const li = document.createElement("li");
    li.textContent = playersList[id];
    ul.appendChild(li);
  }
});

// === START GAME ===
document.getElementById("startBtn").onclick = () => {
  socket.emit("startGame", currentLobby);
};

// === RECEIVE WORD ===
socket.on("receiveWord", (word) => {
  document.getElementById("wordDisplay").textContent = word;
  lobbyDiv.style.display = "none";
  gameDiv.style.display = "block";
  document.getElementById("clueSection").style.display = "block";
});

// === SEND CLUE ===
document.getElementById("sendClueBtn").onclick = () => {
  const clue = document.getElementById("clueInput").value.trim();
  if (clue) {
    socket.emit("sendClue", currentLobby, clue);
    document.getElementById("clueInput").value = "";
  }
};

// === SHOW CLUES ===
socket.on("updateClues", (clues) => {
  const div = document.getElementById("clueList");
  div.innerHTML = "";
  clues.forEach(c => {
    const p = document.createElement("p");
    p.textContent = `${c.name}: ${c.clue}`;
    div.appendChild(p);
  });
});

// === VOTING PHASE ===
socket.on("startVoting", (players) => {
  document.getElementById("clueSection").style.display = "none";
  votingDiv.style.display = "block";
  const vb = document.getElementById("voteButtons");
  vb.innerHTML = "";
  for (let id in players) {
    const btn = document.createElement("button");
    btn.textContent = players[id];
    btn.onclick = () => socket.emit("vote", currentLobby, id);
    vb.appendChild(btn);
  }
});

// === SHOW RESULTS ===
socket.on("revealResult", (data) => {
  votingDiv.style.display = "none";
  const real = data.players[data.realImposter];
  const guessed = data.players[data.guessed];
  document.getElementById("result").innerHTML =
    `<h3>Imposter was: ${real}</h3>
     <p>Group guessed: ${guessed}</p>`;
});
