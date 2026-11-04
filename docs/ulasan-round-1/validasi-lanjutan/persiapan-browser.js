(async()=>{
 const gm=window.GameMain;
 if(!gm) throw new Error('Game did not initialize');
 await AssetManager.loadPromise;
 // Sambutan HTML mendengarkan document; kirim kejadian yang merambat ke window.
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true}));
 document.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',bubbles:true}));
 await new Promise(r=>setTimeout(r,750));
 if(document.getElementById('welcome-overlay')) throw new Error('Welcome overlay still present');
 gm.startNewGame();
 // Selesaikan dialog pembuka melalui API adegan sebelum menguji gerak.
 for(let i=0;i<10 && gm.overworld.state==='DIALOGUE';i++) gm.overworld.advanceDialogue();
 if(gm.overworld.state!=='EXPLORING') throw new Error('Exploration not ready');
 const right=document.querySelector('#touch-controls [data-action="right"]');
 right.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true,cancelable:true}));
 gm.updateInputState(); const down=gm.input.right;
 right.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',bubbles:true,cancelable:true}));
 gm.updateInputState(); const up=gm.input.right;
 if(!down||up) throw new Error('Virtual directional control failed');
 const rect=gm.canvas.getBoundingClientRect();
 window.matrixPreparation={viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
  canvasCss:[rect.width,rect.height],horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,
  overlayDismissed:true,virtualPointerInput:true,touchEmulation:navigator.maxTouchPoints>0,
  physicalDevice:false,errors:[]};
 if(matrixPreparation.horizontalOverflow) throw new Error('Horizontal viewport overflow');
 return matrixPreparation;
})()
