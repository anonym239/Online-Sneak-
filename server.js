const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

app.use(express.static(__dirname));

let players = {};
let foods = [];
const MAP_SIZE = 4000;

// Essen generieren
for(let i=0; i < 200; i++) {
    foods.push({ x: Math.random() * MAP_SIZE, y: Math.random() * MAP_SIZE, id: i, color: `hsl(${Math.random() * 360}, 100%, 50%)` });
}

function getSafeSpawnPoint() {
    let pos = { x: Math.random() * (MAP_SIZE - 600) + 300, y: Math.random() * (MAP_SIZE - 600) + 300 };
    for (let id in players) {
        let other = players[id];
        if (Math.hypot(pos.x - other.x, pos.y - other.y) < 600) {
            return getSafeSpawnPoint(); // Rekursion, falls zu nah
        }
    }
    return pos;
}

io.on('connection', (socket) => {
    socket.on('joinGame', (data) => {
        const spawn = getSafeSpawnPoint();
        players[socket.id] = {
            id: socket.id, x: spawn.x, y: spawn.y,
            color: data.color || "#00ffcc", name: data.name || "Snake",
            body: [], score: 15, dead: false
        };
        // Sende dem Client seine eigene Startposition
        socket.emit('init', { x: spawn.x, y: spawn.y });
        io.emit('lobbyUpdate', { count: Object.keys(players).length, active: Object.keys(players).length >= 2 });
    });

    socket.on('updatePos', (data) => {
        const p = players[socket.id];
        if (p && !p.dead) {
            p.x = data.x; p.y = data.y;
            p.body.unshift({x: p.x, y: p.y});
            if(p.body.length > p.score) p.body.pop();

            foods.forEach((f, i) => {
                if(Math.hypot(p.x - f.x, p.y - f.y) < 35) {
                    p.score += 4;
                    foods[i].x = Math.random() * MAP_SIZE;
                    foods[i].y = Math.random() * MAP_SIZE;
                }
            });

            for(let id in players) {
                if(id === socket.id) continue;
                const other = players[id];
                other.body.forEach(seg => {
                    if(Math.hypot(p.x - seg.x, p.y - seg.y) < 20) {
                        p.dead = true;
                        socket.emit('died');
                    }
                });
            }
        }
    });

    socket.on('disconnect', () => {
        delete players[socket.id];
        io.emit('lobbyUpdate', { count: Object.keys(players).length, active: Object.keys(players).length >= 2 });
    });
});

setInterval(() => { io.emit('state', { players, foods }); }, 30);
http.listen(3000, () => console.log('Server auf Port 3000'));