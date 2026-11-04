from pathlib import Path
import subprocess,json,os
from datetime import datetime
b=Path(__file__).resolve().parent;root=b.parent;results=[]
env=os.environ.copy();assert env.get('TMPDIR'), 'Set TMPDIR to the task scratch directory';game_url=env['GAME_URL']
configs=[('desktop-hd',1366,768,False),('desktop-fhd',1920,1080,False),('mobile-small',360,640,True),('mobile-portrait',390,844,True),('mobile-landscape',844,390,True),('tablet',820,1180,True)]
for ident,w,h,touch in configs:
 session='flight-review-matrix-'+ident
 def run(args,script=None):
  out=subprocess.run(['agent-browser','--session',session,'--json',*args],input=script,text=True,capture_output=True,env=env,timeout=45)
  x=json.loads(out.stdout)
  if not x.get('success'):raise RuntimeError(x.get('error',out.stderr))
  return x.get('data',{})
 try:
  run(['open',game_url])
  if touch:run(['set','device','iPhone 16' if 'mobile' in ident else 'iPad'])
  run(['set','viewport',str(w),str(h),str(2 if touch else 1)])
  run(['open',game_url])
  prep=run(['eval','--stdin'],(b/'persiapan-browser.js').read_text())['result']
  r=run(['eval','--stdin'],(root/'browser/uji-browser.js').read_text())['result']
  live=run(['eval','--stdin'],(root/'browser/uji-pertempuran-berjalan.js').read_text())['result']
  errors=run(['errors'])['errors'];assert not errors
  assert r['passed']==17
  run(['screenshot',str((b/('chromium-'+ident+'.png')).resolve()),'--full'])
  results.append(dict(engine='chromium',configuration=ident,preparation=prep,physicalDevice=False,**r,liveBattle=live,pageErrors=errors,status='LULUS'))
  print(ident,'17/17 PASS',flush=True)
 except Exception as e:results.append(dict(engine='chromium',configuration=ident,status='GAGAL',error=str(e)));print(ident,str(e),flush=True)
 finally:
  try:run(['close'])
  except Exception:pass
(b/'hasil-chromium.json').write_text(json.dumps(dict(executedAt=datetime.now().astimezone().isoformat(),revision=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),physicalDevicesTested=1,note='Chrome for Testing via agent-browser; mobile/tablet profiles are emulation, not physical hardware.',results=results),indent=2,ensure_ascii=False)+'\n')
assert all(r['status']=='LULUS' for r in results)
