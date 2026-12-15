"""Miniatura da skin completa para o card do Armário (regra do proprietário, 15/12/2026).
Monta TODAS as peças da skin no corpo base (pose neutra) com as camadas reais do jogo (renderPlan),
e enquadra igual à miniatura do Guardião Azul (256×256, mesma altura e linha dos pés).
Uso (na raiz do lumi-jogo):  python3 tools/miniatura_skin.py item_natal_ vestuario_v4/natal/miniatura_conjunto.png
"""
import json, subprocess, sys
from PIL import Image
pre, saida = sys.argv[1], sys.argv[2]
camadas = json.loads(subprocess.run(['node', 'tools/plano_skin.mjs', pre, 'neutra'], capture_output=True, text=True, check=True).stdout)
can = Image.new('RGBA', (1128, 1394), (0, 0, 0, 0))
for l in camadas:
    f = l['file']; f = 'vestuario_v3/base/neutra.png' if f.startswith('base/') else 'vestuario_v4/' + f
    im = Image.open(f).convert('RGBA')
    if l.get('clip'):  # tecido de outra camisa só dentro da abertura do casaco
        m = Image.open('vestuario_v4/' + l['clip']).convert('RGBA').getchannel('A'); a = im.getchannel('A')
        im.putalpha(Image.fromarray(__import__('numpy').minimum(__import__('numpy').array(a), __import__('numpy').array(m))))
    can = Image.alpha_composite(can, im)
ref = Image.open('vestuario_v4/previews/miniatura_conjunto.png'); rb = ref.getbbox()
fig = can.crop(can.getbbox()); k = (rb[3] - rb[1]) / fig.height
fig = fig.resize((round(fig.width * k), round(fig.height * k)), Image.LANCZOS)
out = Image.new('RGBA', ref.size, (0, 0, 0, 0)); out.alpha_composite(fig, ((ref.width - fig.width) // 2, rb[3] - fig.height))
out.save(saida); print(saida, len(camadas), 'camadas', out.size)
