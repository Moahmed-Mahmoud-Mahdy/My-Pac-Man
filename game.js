const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const livesElement = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const restartBtn = document.getElementById('restart-btn');

// Game Constants
const TILE_SIZE = 24;
const GRID_WIDTH = 19;
const GRID_HEIGHT = 21;

canvas.width = GRID_WIDTH * TILE_SIZE;
canvas.height = GRID_HEIGHT * TILE_SIZE;

// Map Legend: 
// 0: Empty, 1: Wall, 2: Pellet, 3: Power Pellet, 4: Ghost Home
const map = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
    [1,3,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,3,1],
    [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,2,1],
    [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
    [1,1,1,1,2,1,1,1,0,1,0,1,1,1,2,1,1,1,1],
    [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
    [1,1,1,1,2,1,0,1,1,4,1,1,0,1,2,1,1,1,1],
    [0,0,0,0,2,0,0,1,4,4,4,1,0,0,2,0,0,0,0],
    [1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1],
    [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
    [1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1],
    [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
    [1,2,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,2,1],
    [1,3,2,1,2,2,2,2,2,0,2,2,2,2,2,1,2,3,1],
    [1,1,2,1,2,1,2,1,1,1,1,1,2,1,2,1,2,1,1],
    [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
    [1,2,1,1,1,1,1,1,2,1,2,1,1,1,1,1,1,2,1],
    [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

let score = 0;
let lives = 3;
let pacman;
let animationId;

// Direction constants
const DIRECTIONS = {
    IDLE: { x: 0, y: 0, angle: 0 },
    UP: { x: 0, y: -1, angle: 1.5 * Math.PI },
    DOWN: { x: 0, y: 1, angle: 0.5 * Math.PI },
    LEFT: { x: -1, y: 0, angle: Math.PI },
    RIGHT: { x: 1, y: 0, angle: 0 }
};

let ghosts = [];
let powerPelletTimer = 0;
const GHOST_COLORS = ['#ff0000', '#ffb8ff', '#00ffff', '#ffb852']; // Blinky, Pinky, Inky, Clyde

class Ghost {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = TILE_SIZE / 2 - 2;
        this.speed = 1.5;
        this.dir = DIRECTIONS.RIGHT;
        this.frightened = false;
        this.scaredColor = '#0000ff';
    }

    draw() {
        ctx.fillStyle = this.frightened ? this.scaredColor : this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = ctx.fillStyle;
        
        const centerX = this.x + TILE_SIZE / 2;
        const centerY = this.y + TILE_SIZE / 2;
        
        ctx.beginPath();
        // Head
        ctx.arc(centerX, centerY, this.radius, Math.PI, 0);
        // Body
        ctx.lineTo(centerX + this.radius, centerY + this.radius);
        // Feet (wavy)
        for (let i = 0; i < 3; i++) {
            ctx.lineTo(centerX + this.radius - (i * 2 + 1) * (this.radius * 2 / 6), centerY + this.radius - 5);
            ctx.lineTo(centerX + this.radius - (i + 1) * (this.radius * 2 / 3), centerY + this.radius);
        }
        ctx.lineTo(centerX - this.radius, centerY);
        ctx.fill();
        
        // Eyes
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(centerX - 4, centerY - 2, 3, 0, Math.PI * 2);
        ctx.arc(centerX + 4, centerY - 2, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(centerX - 4 + this.dir.x * 2, centerY - 2 + this.dir.y * 2, 1.5, 0, Math.PI * 2);
        ctx.arc(centerX + 4 + this.dir.x * 2, centerY - 2 + this.dir.y * 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
    }

    update() {
        if (this.x % TILE_SIZE === 0 && this.y % TILE_SIZE === 0) {
            const availableDirs = [];
            for (const key in DIRECTIONS) {
                const d = DIRECTIONS[key];
                if (d === DIRECTIONS.IDLE) continue;
                // Don't turn back unless necessary
                if (d.x === -this.dir.x && d.y === -this.dir.y) continue;
                
                if (this.canMove(d)) {
                    availableDirs.push(d);
                }
            }
            
            if (availableDirs.length > 0) {
                // Simple AI: Randomly choose from available directions
                // Better AI: Choose direction that moves closer to Pacman
                if (!this.frightened && Math.random() < 0.8) {
                    this.dir = this.getBestDir(availableDirs);
                } else {
                    this.dir = availableDirs[Math.floor(Math.random() * availableDirs.length)];
                }
            } else {
                // If dead end, turn back
                this.dir = { x: -this.dir.x, y: -this.dir.y, angle: (this.dir.angle + Math.PI) % (2 * Math.PI) };
            }
        }

        this.x += this.dir.x * this.speed;
        this.y += this.dir.y * this.speed;

        // Border wrapping
        if (this.x < -TILE_SIZE) this.x = canvas.width;
        if (this.x > canvas.width) this.x = -TILE_SIZE;
        
        this.checkCollision();
    }

    getBestDir(dirs) {
        let bestDir = dirs[0];
        let minDist = Infinity;
        
        dirs.forEach(d => {
            const nextX = this.x + d.x * TILE_SIZE;
            const nextY = this.y + d.y * TILE_SIZE;
            const dist = Math.sqrt(Math.pow(nextX - pacman.x, 2) + Math.pow(nextY - pacman.y, 2));
            if (dist < minDist) {
                minDist = dist;
                bestDir = d;
            }
        });
        return bestDir;
    }

    canMove(dir) {
        const nextCol = (this.x / TILE_SIZE) + dir.x;
        const nextRow = (this.y / TILE_SIZE) + dir.y;
        
        if (nextRow < 0 || nextRow >= GRID_HEIGHT || nextCol < 0 || nextCol >= GRID_WIDTH) return true;

        const tile = map[Math.floor(nextRow)][Math.floor(nextCol)];
        return tile !== 1;
    }

    checkCollision() {
        const dist = Math.sqrt(Math.pow(this.x - pacman.x, 2) + Math.pow(this.y - pacman.y, 2));
        if (dist < TILE_SIZE * 0.8) {
            if (this.frightened) {
                // Eat ghost
                this.reset();
                score += 200;
                scoreElement.textContent = score.toString().padStart(4, '0');
            } else {
                // Kill pacman
                gameOver();
            }
        }
    }

    reset() {
        this.x = 9 * TILE_SIZE;
        this.y = 9 * TILE_SIZE;
        this.frightened = false;
    }
}

class Pacman {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = TILE_SIZE / 2 - 2;
        this.speed = 2;
        this.dir = DIRECTIONS.IDLE;
        this.nextDir = DIRECTIONS.IDLE;
        this.mouthOpen = 0;
        this.mouthSpeed = 0.1;
    }

    draw() {
        ctx.fillStyle = '#faff00';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#faff00';
        
        ctx.beginPath();
        const centerX = this.x + TILE_SIZE / 2;
        const centerY = this.y + TILE_SIZE / 2;
        
        // Calculate mouth angle
        const mouthAngle = 0.2 * Math.PI * Math.sin(this.mouthOpen);
        
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, this.radius, 
                this.dir.angle + mouthAngle, 
                this.dir.angle + 2 * Math.PI - mouthAngle);
        ctx.lineTo(centerX, centerY);
        ctx.fill();
        ctx.shadowBlur = 0;
        
        this.mouthOpen += this.mouthSpeed;
    }

    update() {
        // Try to change direction to nextDir if aligned with grid
        if (this.x % TILE_SIZE === 0 && this.y % TILE_SIZE === 0) {
            if (this.canMove(this.nextDir)) {
                this.dir = this.nextDir;
            }
            
            // Stop if hitting a wall
            if (!this.canMove(this.dir)) {
                this.dir = DIRECTIONS.IDLE;
            }
        }

        this.x += this.dir.x * this.speed;
        this.y += this.dir.y * this.speed;
        
        // Border wrapping
        if (this.x < -TILE_SIZE) this.x = canvas.width;
        if (this.x > canvas.width) this.x = -TILE_SIZE;
        
        this.handlePellets();
    }

    canMove(dir) {
        if (dir === DIRECTIONS.IDLE) return true;
        
        const nextCol = (this.x / TILE_SIZE) + dir.x;
        const nextRow = (this.y / TILE_SIZE) + dir.y;
        
        // Check map boundaries for regular tiles
        if (nextRow < 0 || nextRow >= GRID_HEIGHT || nextCol < 0 || nextCol >= GRID_WIDTH) {
            // Allow wrapping points
            return (nextRow === 9 && (nextCol < 0 || nextCol >= GRID_WIDTH));
        }

        const tile = map[Math.floor(nextRow)][Math.floor(nextCol)];
        return tile !== 1 && tile !== 4; // 4 is Ghost Home
    }

    handlePellets() {
        const col = Math.round(this.x / TILE_SIZE);
        const row = Math.round(this.y / TILE_SIZE);
        
        if (row >= 0 && row < GRID_HEIGHT && col >= 0 && col < GRID_WIDTH) {
            const tile = map[row][col];
            if (tile === 2) { // Pellet
                map[row][col] = 0;
                score += 10;
                scoreElement.textContent = score.toString().padStart(4, '0');
                if (checkWin()) gameWin();
            } else if (tile === 3) { // Power Pellet
                map[row][col] = 0;
                score += 50;
                scoreElement.textContent = score.toString().padStart(4, '0');
                activatePowerPellet();
            }
        }
    }
}


function drawMap() {
    for (let row = 0; row < GRID_HEIGHT; row++) {
        for (let col = 0; col < GRID_WIDTH; col++) {
            const tile = map[row][col];
            const x = col * TILE_SIZE;
            const y = row * TILE_SIZE;

            if (tile === 1) {
                ctx.strokeStyle = '#00f2ff';
                ctx.lineWidth = 2;
                ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                // Draw decorative lines
                ctx.beginPath();
                ctx.moveTo(x + TILE_SIZE/2, y + 4);
                ctx.lineTo(x + TILE_SIZE/2, y + TILE_SIZE - 4);
                ctx.moveTo(x + 4, y + TILE_SIZE/2);
                ctx.lineTo(x + TILE_SIZE - 4, y + TILE_SIZE/2);
                ctx.stroke();
            } else if (tile === 2) {
                ctx.fillStyle = '#ff00ff';
                ctx.beginPath();
                ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2, 2, 0, Math.PI * 2);
                ctx.fill();
            } else if (tile === 3) {
                ctx.fillStyle = '#faff00';
                ctx.beginPath();
                ctx.arc(x + TILE_SIZE / 2, y + TILE_SIZE / 2, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#faff00';
                ctx.shadowBlur = 0;
            }
        }
    }
}

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawMap();
    pacman.update();
    pacman.draw();
    
    ghosts.forEach(ghost => {
        ghost.update();
        ghost.draw();
    });

    if (powerPelletTimer > 0) {
        powerPelletTimer--;
        if (powerPelletTimer === 0) {
            ghosts.forEach(g => g.frightened = false);
        }
    }
    
    animationId = requestAnimationFrame(gameLoop);
}

function activatePowerPellet() {
    powerPelletTimer = 400; // About 6-7 seconds at 60fps
    ghosts.forEach(g => g.frightened = true);
}

function checkWin() {
    return !map.some(row => row.includes(2) || row.includes(3));
}

function gameOver() {
    cancelAnimationFrame(animationId);
    document.getElementById('overlay-title').textContent = 'GAME OVER';
    document.getElementById('overlay-title').style.color = 'var(--neon-pink)';
    overlay.classList.remove('hidden');
    restartBtn.textContent = 'RETRY';
}

function gameWin() {
    cancelAnimationFrame(animationId);
    document.getElementById('overlay-title').textContent = 'YOU WIN!';
    document.getElementById('overlay-title').style.color = 'var(--neon-blue)';
    overlay.classList.remove('hidden');
    restartBtn.textContent = 'PLAY AGAIN';
}

// Initialize Game
function init() {
    // Original map snapshot for reset
    const originalMap = [
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
        [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
        [1,3,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,3,1],
        [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
        [1,2,1,1,2,1,2,1,1,1,1,1,2,1,2,1,1,2,1],
        [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
        [1,1,1,1,2,1,1,1,0,1,0,1,1,1,2,1,1,1,1],
        [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
        [1,1,1,1,2,1,0,1,1,4,1,1,0,1,2,1,1,1,1],
        [0,0,0,0,2,0,0,1,4,4,4,1,0,0,2,0,0,0,0],
        [1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1],
        [0,0,0,1,2,1,0,0,0,0,0,0,0,1,2,1,0,0,0],
        [1,1,1,1,2,1,0,1,1,1,1,1,0,1,2,1,1,1,1],
        [1,2,2,2,2,2,2,2,2,1,2,2,2,2,2,2,2,2,1],
        [1,2,1,1,2,1,1,1,2,1,2,1,1,1,2,1,1,2,1],
        [1,3,2,1,2,2,2,2,2,0,2,2,2,2,2,1,2,3,1],
        [1,1,2,1,2,1,2,1,1,1,1,1,2,1,2,1,2,1,1],
        [1,2,2,2,2,1,2,2,2,1,2,2,2,1,2,2,2,2,1],
        [1,2,1,1,1,1,1,1,2,1,2,1,1,1,1,1,1,2,1],
        [1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1],
        [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
    ];
    
    for(let i=0; i<GRID_HEIGHT; i++) {
        for(let j=0; j<GRID_WIDTH; j++) {
            map[i][j] = originalMap[i][j];
        }
    }

    score = 0;
    lives = 3;
    scoreElement.textContent = '0000';
    livesElement.textContent = '3';
    overlay.classList.add('hidden');
    
    pacman = new Pacman(9 * TILE_SIZE, 15 * TILE_SIZE);
    
    ghosts = [
        new Ghost(9 * TILE_SIZE, 8 * TILE_SIZE, GHOST_COLORS[0]),
        new Ghost(8 * TILE_SIZE, 9 * TILE_SIZE, GHOST_COLORS[1]),
        new Ghost(9 * TILE_SIZE, 9 * TILE_SIZE, GHOST_COLORS[2]),
        new Ghost(10 * TILE_SIZE, 9 * TILE_SIZE, GHOST_COLORS[3])
    ];
    
    if (animationId) cancelAnimationFrame(animationId);
    gameLoop();
}


restartBtn.addEventListener('click', init);

// Input Handling
window.addEventListener('keydown', (e) => {
    switch(e.key) {
        case 'ArrowUp': pacman.nextDir = DIRECTIONS.UP; break;
        case 'ArrowDown': pacman.nextDir = DIRECTIONS.DOWN; break;
        case 'ArrowLeft': pacman.nextDir = DIRECTIONS.LEFT; break;
        case 'ArrowRight': pacman.nextDir = DIRECTIONS.RIGHT; break;
    }
});

// Mobile Controls
document.getElementById('btn-up').addEventListener('pointerdown', (e) => { e.preventDefault(); pacman.nextDir = DIRECTIONS.UP; });
document.getElementById('btn-down').addEventListener('pointerdown', (e) => { e.preventDefault(); pacman.nextDir = DIRECTIONS.DOWN; });
document.getElementById('btn-left').addEventListener('pointerdown', (e) => { e.preventDefault(); pacman.nextDir = DIRECTIONS.LEFT; });
document.getElementById('btn-right').addEventListener('pointerdown', (e) => { e.preventDefault(); pacman.nextDir = DIRECTIONS.RIGHT; });

// Initial draw to show map before start
drawMap();

