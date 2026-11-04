(async()=>{
const gm=GameMain;
gm.startBattleEncounter('ignis_overdrive');
gm.battle.enemyTurnCount=3;
gm.battle.startEnemyTurn();
gm.startLoop();
const initialX=gm.battle.bulletEngine.player.x;
window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight'}));
await new Promise(r=>setTimeout(r,300));
window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight',code:'ArrowRight'}));
const movedX=gm.battle.bulletEngine.player.x;
await new Promise(r=>setTimeout(r,1600));
gm.isRunning=false;
const e=gm.battle.bulletEngine;
const result={state:gm.state,battleState:gm.battle.state,pattern:e.currentPattern,
 patternTick:e.patternTick,bullets:e.bullets.length,hp:e.hp,dp:e.dp,
 initialX,movedX,keyboardMovement:movedX>initialX,rafRun:true};
if(!result.keyboardMovement||e.patternTick<30||gm.state!=='BATTLE'||e.bullets.length===0)
 throw new Error('Live battle smoke check failed: '+JSON.stringify(result));
gm.render(gm.ctx);
window.articleBrowserReport.liveBattle=result;
return result;
})()
