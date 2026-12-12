#!/usr/bin/env python3
"""Fuentes autoalojadas (sin Google Fonts en el arranque). Se ejecuta a mano solo al cambiar fuentes o kanji de la interfaz.

Uso (una vez, fuera de Vercel):
  mkdir /tmp/fs && cd /tmp/fs && npm init -y && npm i @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono \
      @fontsource/literata @fontsource/shippori-mincho-b1 @fontsource/klee-one @fontsource/atkinson-hyperlegible-next@5.3.1 @expo-google-fonts/shippori-mincho-b1
  pip install fonttools brotli
  FS=/tmp/fs/node_modules python3 scripts/fonts/vendor.py

Genera:
  public/fonts/v1/*.woff2   archivos (caché inmutable; si cambian, sube a v2)
  src/fonts.css             @font-face con unicode-range: el navegador solo descarga lo que la página dibuja
Shippori Mincho B1 lleva además un subconjunto propio con los kanji/kana que usa la interfaz (un solo archivo por peso
en lugar de ~30 trozos de Google). Los textos japoneses fuera de ese conjunto (p. ej. títulos originales) usan la
serif japonesa del sistema. scripts/optimization-check.mjs falla si aparece un kanji nuevo en src/ sin regenerar.
"""
import os, re, shutil, subprocess, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FS = os.environ.get('FS') or sys.exit('Define FS=/ruta/a/node_modules')
VER = 'v1'
OUT = os.path.join(ROOT, 'public', 'fonts', VER)
SUBSETS = ['latin', 'latin-ext']
# (paquete fontsource, familia CSS, [(peso, estilo)])
FAMILIES = [
    ('ibm-plex-sans', 'IBM Plex Sans', [(400, 'normal'), (600, 'normal'), (700, 'normal')]),
    ('ibm-plex-mono', 'IBM Plex Mono', [(400, 'normal')]),
    ('literata', 'Literata', [(400, 'normal'), (400, 'italic'), (500, 'normal'), (500, 'italic')]),
    ('shippori-mincho-b1', 'Shippori Mincho B1', [(500, 'normal'), (800, 'normal')]),
    ('klee-one', 'Klee One', [(400, 'normal'), (600, 'normal')]),
    # Solo se descarga si el lector elige «Alta legibilidad» (el navegador no baja @font-face sin uso).
    ('atkinson-hyperlegible-next', 'Atkinson Hyperlegible Next', [(400, 'normal'), (400, 'italic'), (700, 'normal'), (700, 'italic')]),
]
SHIPPORI_TTF = {500: '500Medium/ShipporiMinchoB1_500Medium.ttf', 800: '800ExtraBold/ShipporiMinchoB1_800ExtraBold.ttf'}

def cjk_chars():
    """Kanji, kana y signos de ancho completo presentes en el código de la interfaz."""
    text = ''
    for f in glob.glob(os.path.join(ROOT, 'src', '*.js')) + glob.glob(os.path.join(ROOT, 'src', '*.css')) + [os.path.join(ROOT, 'src', 'index.html')]:
        if os.path.basename(f) == 'fonts.css': continue
        text += open(f, encoding='utf-8').read()
    return sorted({c for c in text if 0x3000 <= ord(c) <= 0x9FFF or 0xFF00 <= ord(c) <= 0xFFEF})

def ranges(cps):
    cps = sorted(set(cps)); out = []; i = 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1: j += 1
        out.append('U+%X' % cps[i] if i == j else 'U+%X-%X' % (cps[i], cps[j])); i = j + 1
    return ','.join(out)

def face(family, weight, style, file, urange):
    return ("@font-face{font-family:'%s';font-style:%s;font-weight:%d;font-display:swap;"
            "src:url(/fonts/%s/%s) format('woff2');unicode-range:%s}" % (family, style, weight, VER, file, urange))

def main():
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    css = ['/* Generado por scripts/fonts/vendor.py: no editar a mano. */']
    for pkg, family, faces in FAMILIES:
        for weight, style in faces:
            src_css = open(os.path.join(FS, '@fontsource', pkg, '%d%s.css' % (weight, '-italic' if style == 'italic' else ''))).read()
            for sub in SUBSETS:
                name = '%s-%s-%d-%s.woff2' % (pkg, sub, weight, style)
                m = re.search(r'/\* %s \*/.*?unicode-range: ([^;]+);' % re.escape(name[:-6]), src_css, re.S)
                if not m: sys.exit('No encontré %s en fontsource' % name)
                shutil.copy(os.path.join(FS, '@fontsource', pkg, 'files', name), os.path.join(OUT, name))
                css.append(face(family, weight, style, name, m.group(1).strip()))
    chars = cjk_chars()
    cps = [ord(c) for c in chars] + list(range(0x3001, 0x3004))  # solo lo que dibuja la interfaz + 、。〃
    ur = ranges(cps)
    for weight, ttf in SHIPPORI_TTF.items():
        name = 'shippori-mincho-b1-ui-%d-normal.woff2' % weight
        subprocess.run([sys.executable, '-m', 'fontTools.subset', os.path.join(FS, '@expo-google-fonts', 'shippori-mincho-b1', ttf),
                        '--unicodes=' + ur.replace('U+', ''), '--flavor=woff2', '--no-hinting', '--desubroutinize',
                        '--output-file=' + os.path.join(OUT, name)], check=True)
        css.append(face('Shippori Mincho B1', weight, 'normal', name, ur))
    open(os.path.join(ROOT, 'src', 'fonts.css'), 'w', encoding='utf-8').write('\n'.join(css) + '\n')
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print('%d archivos · %d KB · %d caracteres japoneses de interfaz' % (len(os.listdir(OUT)), total // 1024, len(chars)))

main()
