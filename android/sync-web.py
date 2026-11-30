#!/usr/bin/env python3
"""把 ../index.html 轉成 Android 版，放進 app/src/main/assets/www/。作者:ArchieKUO"""
import os, shutil
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
out = os.path.join(here, 'app/src/main/assets/www')
shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
src = open(os.path.join(root, 'index.html'), encoding='utf-8').read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a[:60]
    src = src.replace(a, b)
rep("async function saveFile(name,blob){const dl=await dlP;", "async function saveFile(name,blob){if(window.ZY)return nativeSave(name,blob);const dl=await dlP;")
rep("if('serviceWorker' in navigator&&location.protocol==='https:')", "if(!window.ZY&&'serviceWorker' in navigator&&location.protocol==='https:')")
rep("boot();\n", r"""function blobB64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=()=>rej(r.error);r.readAsDataURL(blob)})}
function nativeSave(name,blob){const mime=blob.type||'application/octet-stream';
  const s=openSheet(`<h3>檔案準備好了</h3><p style="font-size:14px;color:var(--ink2);margin:0 0 14px;line-height:1.7">${esc(name)}（${fmtSize(blob.size)}）<br>可以存到手機的「下載」資料夾，或直接分享到 LINE、Email。</p><div class="row"><button class="pill nf" data-x="sh">分享</button><button class="pill pri nf" data-x="sv">存到「下載」</button></div>`);
  s.onclick=async e=>{const x=e.target.closest('[data-x]')?.dataset.x;if(!x)return;closeSheet();busy('處理中…');
    try{const b=await blobB64(blob);const r=x==='sv'?window.ZY.saveFile(name,mime,b):window.ZY.shareFile(name,mime,b);busy();
      if(String(r).startsWith('ok')){if(x==='sv')toast('已存到：'+String(r).slice(3))}else toast('沒有成功：'+String(r).slice(4),true)}
    catch(err){busy();toast('沒有成功，請再試一次',true)}}}
window.__zySave=()=>{saveNow()};
window.__zyBack=()=>{if(!$('#busy').hidden)return true;if(!$('#sheet').hidden){closeSheet();return true}if(!$('#pop').hidden){closePop();return true}
  if(drawerOpen){closeDrawer();return true}if(!$('#findbar').hidden){closeFind();return true}if(selImg){deselectImg();return true}saveNow();return false};
boot();
""")
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(src)
for d in ('lib', 'icons'): shutil.copytree(os.path.join(root, d), os.path.join(out, d))
print('synced ->', out)
