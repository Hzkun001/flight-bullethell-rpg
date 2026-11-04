// Jalankan dengan agent-browser eval --stdin pada /game setelah aset termuat.
(async () => {
    const gm = window.GameMain;
    function check(value, label) { if (!value) throw new Error(label); }
    check(gm && AssetManager.isPreloaded, 'Game/assets must be ready');
    check(gm.state === 'OVERWORLD', 'Start a new game before this check');
    const initialX = gm.overworld.player.x;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight' }));
    await new Promise(r => setTimeout(r, 200));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', code: 'ArrowRight' }));
    const movedX = gm.overworld.player.x;
    check(movedX > initialX, 'Live overworld movement');
    gm.isRunning = false;
    const cases = [];
    const hit = [1, 16, 0, 0], graze = [0, 20, 1, 2.5], miss = [0, 20, 0, 0];
    function add(id, a, b, expected, moving = false, repeat = false) {
        cases.push({ id, a, b, expected, moving, repeat });
    }
    add('F01', [305, 250], [365, 250], hit);
    add('F02', [330, 250], [330, 250], graze);
    add('F03', [322, 250], [322, 250], hit);
    add('F04', [320, 250], [320, 250], hit);
    for (const [id, d, expected] of [['F05',4.99,hit],['F06',5,hit],['F07',5.01,graze],
        ['F08',15.99,graze],['F09',16,graze],['F10',16.01,miss]])
        add(id, [290,250+d], [350,250+d], expected);
    add('F11', [290,220], [350,280], hit);
    add('F12', [290,230], [350,290], graze);
    add('F13', [290,280], [350,280], miss);
    add('F14', [328,250], [328,250], hit, true);
    add('F15', [326,250], [329.2,250], graze, true);
    add('F16', [315,250], [315,250], hit, true);
    add('F17', [330,250], [330,250], graze, false, true);
    window.runArticleBrowserCase = id => {
        const c = cases.find(c => c.id === id);
        check(c, 'Unknown case');
        gm.startBattleEncounter('ignis');
        const battle = gm.battle, e = battle.bulletEngine;
        battle.state = battle.STATES.ENEMY_TURN;
        battle.flashAlpha = 0;
        e.currentPattern = ''; e.clearBullets(); e.clearParticles();
        e.box = { x:100,y:100,width:400,height:300,borderWidth:4 };
        Object.assign(e.player,{x:320,y:250,prevX:320,prevY:250,coreRadius:3,grazeRadius:14});
        e.setHp(20); e.setDp(0);
        e.spawnBullet({type:'circle',color:'white',x:c.a[0],y:c.a[1],
            vx:c.b[0]-c.a[0],vy:c.b[1]-c.a[1],radius:2,damage:4});
        if(c.moving) window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight'}));
        gm.updateInputState(); gm.update(1/60);
        window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight',code:'ArrowRight'}));
        gm.updateInputState();
        if(c.repeat) gm.update(1/60);
        const actual=[e.stats.hitsTaken,e.hp,e.stats.grazeCount,e.dp];
        check(JSON.stringify(actual)===JSON.stringify(c.expected), id+' collision metrics');
        check(battle.player.hp===e.hp && battle.player.dp===e.dp,id+' battle HP/DP synchronization');
        if(c.moving) check(Math.abs(e.player.x-323.2)<1e-9,id+' keyboard movement');
        // At the end of a fixed step, render the current position for the evidence screenshot.
        e.alpha = 1;
        gm.render(gm.ctx);
        const pixels=gm.ctx.getImageData(0,0,gm.canvas.width,gm.canvas.height).data;
        check(pixels.some((v,i)=>i%4!==3 && v>0),id+' canvas render');
        return {id,expected:c.expected,actual,battleHp:battle.player.hp,battleDp:battle.player.dp,
            player:{x:e.player.x,y:e.player.y},status:'LULUS'};
    };
    const results=cases.map(c=>window.runArticleBrowserCase(c.id));
    const response=await fetch('/assets/js/bullet-engine.js',{cache:'no-store'});
    check(response.ok,'Engine asset fetched');
    const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
    const sha256=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    window.articleBrowserReport={executedAt:new Date().toISOString(),url:location.pathname,
        browser:navigator.userAgent,engineSha256:sha256,assetsLoaded:AssetManager.isPreloaded,
        liveOverworld:{initialX,movedX,passed:true},
        method:'Controlled scenes through GameMain.update with DOM keyboard events; live app engines, no mocks. Animation paused for deterministic steps.',
        passed:results.length,total:cases.length,results};
    return window.articleBrowserReport;
})()
