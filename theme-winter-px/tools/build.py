#!/usr/bin/env python3
"""theme-winter-px 打包脚本：只依赖 Python 3 标准库，产出 ../theme-winter-px.zip。"""
import os
import re
import shutil
import tempfile
import zipfile

NAME = 'theme-winter-px'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(ROOT), NAME + '.zip')


def minify_css(text):
    text = re.sub(r'/\*[\s\S]*?\*/', '', text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*([{}:;,>])\s*', r'\1', text)
    text = text.replace(';}', '}')
    return text.strip()


def main():
    tmp = tempfile.mkdtemp(prefix='px-build-')
    dst = os.path.join(tmp, NAME)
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
