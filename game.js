const socket = io();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = document.getElementById('ui');
const deathUI = document.getElementById('deathUI');
const status = document.getElementById('status');

let me = { x: 2000, y: 2000 };
let gameState = { players: {}, foods: [] };
let active = false, gameActive = false;
let keys = {};
let touchStart = null, touchCurrent = null;

window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
window.addEventListener('touchstart', e => { touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY }; touchCurrent = touchStart; });
window.addEventListener('touchmove', e => { touchCurrent = { x: e.touches[0].clientX, y: e.touches[0].clientY }; });
window.addEventListener('touchend', () => touchStart = null);

socket.on('init', data => { me.x = data.x; me.y = data.y; });
socket.on('lobbyUpdate', d => {
    gameActive = d.active;
    status.innerText = d.active ? "" : `Warte auf Mitspieler (${d.count}/2)...`;
});
socket.on('state', s => gameState = s);
socket.on('died', () => {
    active = false;
    document.getElementById('finalScore').innerText = gameState.players[socket.id]?.score || 0;
    deathUI.style.display = 'flex';
});

function join() {
    socket.emit('joinGame', { name: document.getElementById('pName').value, color: document.getElementById('pColor').value });
    ui.style.display = 'none';
    canvas.style.display = 'block';
    active = true;
    resize();
}

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.onresize = resize;

function loop() {
    if (active && gameActive) {
        const speed = 5;
        if(keys['w']) me.y -= speed; if(keys['s']) me.y += speed;
        if(keys['a']) me.x -= speed; if(keys['d']) me.x += speed;
        if(touchStart && touchCurrent) {
            const dx = touchCurrent.x - touchStart.x, dy = touchCurrent.y - touchStart.y;
            const angle = Math.atan2(dy, dx);
            if(Math.hypot(dx, dy) > 10) { me.x += Math.cos(angle) * speed; me.y += Math.sin(angle) * speed; }
        }
        socket.emit('updatePos', { x: me.x, y: me.y });
    }
    draw();
    requestAnimationFrame(loop);
}

function draw() {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if(!active && deathUI.style.display !== 'flex') return;

    const myData = gameState.players[socket.id] || me;
    ctx.save();
    ctx.translate(canvas.width/2 - myData.x, canvas.height/2 - myData.y);

    // Grid
    ctx.strokeStyle = '#111';
    for(let i=0; i<=4000; i+=100) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 4000); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(4000, i); ctx.stroke();
    }

    gameState.foods.forEach(f => {
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(f.x, f.y, 10, 0, Math.PI*2); ctx.fill();
    });

    for(let id in gameState.players) {
        const p = gameState.players[id];
        if(p.dead) continue;
        ctx.fillStyle = p.color;
        p.body.forEach((seg, i) => {
            ctx.globalAlpha = Math.max(0.2, 1 - (i / p.body.length));
            ctx.beginPath(); ctx.arc(seg.x, seg.y, 15, 0, Math.PI*2); ctx.fill();
        });
        ctx.globalAlpha = 1;
        ctx.fillStyle = "white"; ctx.fillText(p.name, p.x - 10, p.y - 30);
    }
    ctx.restore();

    if(touchStart) {
        ctx.strokeStyle = "rgba(0, 255, 204, 0.5)";
        ctx.beginPath(); ctx.arc(touchStart.x, touchStart.y, 40, 0, Math.PI*2); ctx.stroke();
    }
}
loop();