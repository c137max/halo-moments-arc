#!/usr/bin/env python3
"""theme-letterpress 打包：仅用 Python 3 标准库，压缩 CSS/JS 后输出 zip。"""
import os
import re
import shutil
import tempfile
import zipfile

NAME = 'theme-letterpress'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.dirname(ROOT), NAME + '.zip')


def minify_css(text):
    text = re.sub(r'/\*[\s\S]*?\*/', '', text)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*([{}:;,>])\s*', r'\1', text)
    return text.replace(';}', '}').strip()


def minify_js(text):
    text = re.sub(r'/\*[\s\S]*?\*/', '', text)
    out = []
    for line in text.split('\n'):
        s = line.strip()
        if not s or s.startswith('//'):
            continue
        out.append(s)
    return '\n'.join(out)


def main():
    tmp = tempfile.mkdtemp(prefix='lp-build-')
    dst = os.path.join(tmp, NAME)
    shutil.copytree(ROOT, dst, ignore=shutil.ignore_patterns('tools', '*.zip', '__pycache__'))
    for dirpath, _, files in os.walk(os.path.join(dst, 'templates', 'assets')):
        for name in files:
            path = os.path.join(dirpath, name)
            with open(path, encoding='utf-8') as f:
                src = f.read()
            if name.endswith('.css'):
                src = minify_css(src)
            elif name.endswith('.js'):
                src = minify_js(src)
            with open(path, 'w', encoding='utf-8') as f:
                f.write(src)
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
