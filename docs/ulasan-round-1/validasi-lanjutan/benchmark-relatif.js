// node docs/ulasan-round-1/validasi-lanjutan/benchmark-relatif.js > hasil-benchmark.json
const assert = require('node:assert/strict');
const os = require('node:os');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { BulletEngine } = require('../../../public/assets/js/bullet-engine.js');
const repetitions = 30, warmup = 300, iterations = 1200;
const results = [];
for (const mode of ['diam', 'proyektil-bergerak', 'gerak-relatif']) {
    for (const count of [20, 50, 100, 200, 500]) {
        const samples = [];
        for (let run = 0; run < repetitions; run++) {
            const e = new BulletEngine();
            e.box.x=100; e.box.y=100; e.box.width=440; e.box.height=350;
            e.player.x=320; e.player.y=300;
            for(let i=0;i<count;i++) {
                const angle=2*Math.PI*i/count;
                e.spawnBullet({x:320+80*Math.cos(angle),y:300+80*Math.sin(angle),radius:4,
                    vx:0,vy:0,damage:3,color:'white',type:'circle',data:{angle},
                    updateFn:mode==='diam'?null:(b)=>{
                        b.data.angle+=0.02;
                        b.x=320+80*Math.cos(b.data.angle); b.y=300+80*Math.sin(b.data.angle);
                    }});
            }
            let tick=0;
            function step() {
                e.update(mode==='gerak-relatif' ? {right:tick%2===0,left:tick%2===1} : {},1/60);
                tick++;
            }
            for(let i=0;i<warmup;i++) step();
            assert.equal(e.bullets.length,count);
            const start=performance.now();
            for(let i=0;i<iterations;i++) step();
            samples.push((performance.now()-start)/iterations);
            assert.equal(e.bullets.length,count);
            assert.equal(e.stats.hitsTaken,0);
            assert.equal(e.stats.grazeCount,0);
            assert.equal(e.hp,20);
            if(mode!=='diam') assert.notEqual(e.bullets[0].x,e.bullets[0].prevX);
            if(mode==='gerak-relatif') assert.notEqual(e.player.x,e.player.prevX);
        }
        const sorted=[...samples].sort((a,b)=>a-b);
        results.push({mode,count,samplesMs:samples,medianMs:(sorted[14]+sorted[15])/2,
            minMs:sorted[0],maxMs:sorted[29]});
    }
}
console.log(JSON.stringify({executedAt:new Date().toISOString(),
    revision:execFileSync('git',['rev-parse','HEAD'],{cwd:__dirname,encoding:'utf8'}).trim(),
    engineSha256:crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../../../public/assets/js/bullet-engine.js'))).digest('hex'),
    node:process.version,os:os.type(),release:os.release(),arch:process.arch,cpu:os.cpus()[0].model,
    logicalCpus:os.cpus().length,loadAverage:os.loadavg(),repetitions,warmup,iterations,
    method:'Whole BulletEngine.update; circle radius 4 at orbit radius 80, delta angle 0.02 rad/step. Relative mode alternates left/right at default speed 3.2 px/step. No collisions/graze/culling allowed.',
    results},null,2));
