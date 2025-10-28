const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

let lobbies = {};

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

io.on("connection", (socket) => {
  console.log("New user connected:", socket.id);

  socket.on("createLobby", (lobbyCode, playerName) => {
    lobbies[lobbyCode] = {
      players: {},
      word: null,
      imposter: null,
      clues: [],
      started: false,
      round: 1
    };
    lobbies[lobbyCode].players[socket.id] = playerName;
    socket.join(lobbyCode);
    io.to(lobbyCode).emit("lobbyUpdate", lobbies[lobbyCode].players);
  });

  socket.on("joinLobby", (lobbyCode, playerName) => {
    if (!lobbies[lobbyCode]) return socket.emit("errorMsg", "Lobby not found.");
    lobbies[lobbyCode].players[socket.id] = playerName;
    socket.join(lobbyCode);
    io.to(lobbyCode).emit("lobbyUpdate", lobbies[lobbyCode].players);
  });

  socket.on("startGame", (lobbyCode) => {
    const lobby = lobbies[lobbyCode];
    if (!lobby) return;

    // Choose word and imposter
    const words = ["Apple", "Beach", "Pizza", "Doctor", "Elephant"];
    lobby.word = pickRandom(words);
    lobby.imposter = pickRandom(Object.keys(lobby.players));
    lobby.started = true;
    lobby.round = 1;
    lobby.clues = [];

    // Send secret word to players
    for (let id in lobby.players) {
      if (id === lobby.imposter) {
        io.to(id).emit("receiveWord", "IMPOSTER");
      } else {
        io.to(id).emit("receiveWord", lobby.word);
      }
    }
    io.to(lobbyCode).emit("gameStarted");
  });

  socket.on("sendClue", (lobbyCode, clue) => {
    const lobby = lobbies[lobbyCode];
    if (!lobby) return;
    const playerName = lobby.players[socket.id];
    lobby.clues.push({ name: playerName, clue });
    io.to(lobbyCode).emit("updateClues", lobby.clues);

    if (lobby.clues.length >= 3 * Object.keys(lobby.players).length) {
      io.to(lobbyCode).emit("startVoting", lobby.players);
    }
  });

  socket.on("vote", (lobbyCode, votedId) => {
    const lobby = lobbies[lobbyCode];
    if (!lobby.votes) lobby.votes = {};
    lobby.votes[socket.id] = votedId;

    if (Object.keys(lobby.votes).length === Object.keys(lobby.players).length) {
      // Count votes
      const tally = {};
      for (let v of Object.values(lobby.votes)) {
        tally[v] = (tally[v] || 0) + 1;
      }
      let [imposterGuess] = Object.entries(tally).sort((a,b)=>b[1]-a[1])[0];
      io.to(lobbyCode).emit("revealResult", {
        realImposter: lobby.imposter,
        guessed: imposterGuess,
        players: lobby.players
      });
    }
  });

  socket.on("disconnect", () => {
    for (let code in lobbies) {
      if (lobbies[code].players[socket.id]) {
        delete lobbies[code].players[socket.id];
        io.to(code).emit("lobbyUpdate", lobbies[code].players);
      }
    }
  });
});

server.listen(3000, () => console.log("Server running on http://localhost:3000"));
