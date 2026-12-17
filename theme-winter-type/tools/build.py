#!/usr/bin/env python3
"""theme-winter-type 打包脚本：只依赖 Python 3 标准库。

产出 ../theme-winter.zip（供 Halo 上传安装）。CSS 在打包时压缩，
源码目录里仍是可读版本；JS 原样打包。
"""
import os
import re
import shutil
import tempfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(ROOT), 'theme-winter-type.zip')


def minify_css(text):
    text = re.sub(r'/\*[\s\S]*?\*/', '', text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*([{}:;,>])\s*', r'\1', text)
    text = text.replace(';}', '}')
    return text.strip()


def main():
    tmp = tempfile.mkdtemp(prefix='winter-build-')
    dst = os.path.join(tmp, 'theme-winter')
    shutil.copytree(ROOT, dst, ignore=shutil.ignore_patterns('tools', '*.zip', '__pycache__'))
    for dirpath, _, files in os.walk(os.path.join(dst, 'templates', 'assets', 'css')):
        for name in files:
            if name.endswith('.css'):
                path = os.path.join(dirpath, name)
                with open(path, encoding='utf-8') as f:
                    src = f.read()
                with open(path, 'w', encoding='utf-8') as f:
                    f.write(minify_css(src))
    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as zf:
        for dirpath, _, files in os.walk(dst):
            for name in files:
                full = os.path.join(dirpath, name)
                zf.write(full, os.path.relpath(full, tmp))
    shutil.rmtree(tmp, ignore_errors=True)
    print('built', OUT, os.path.getsize(OUT), 'bytes')


if __name__ == '__main__':
    main()
