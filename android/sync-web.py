#!/usr/bin/env python3
"""把 Android 版網頁（web/index.html）和共用元件放進 app/src/main/assets/www/。作者:ArchieKUO
Android 版和網頁版分開維護：只改 web/index.html，不會動到根目錄的網頁版。"""
import os, shutil
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
out = os.path.join(here, 'app/src/main/assets/www')
shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
shutil.copy(os.path.join(here, 'web/index.html'), os.path.join(out, 'index.html'))
for d in ('lib', 'icons'): shutil.copytree(os.path.join(root, d), os.path.join(out, d))
print('synced ->', out)
