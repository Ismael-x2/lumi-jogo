# Junta as 13 auras (aura_back.png, 1128x1394, mesma máscara) em atlas sem perda; dx,dy = posição no canvas do corpo.
import json,sys,os,hashlib
from PIL import Image,ImageChops
SRC,OUT=sys.argv[1],sys.argv[2]
cat=json.load(open(os.path.join(SRC,'catalogo_auras.json')))
its=cat['items'];POR=4  # 4 auras por atlas (2x2)
mapa={};tam=[]
for a0 in range(0,len(its),POR):
    grupo=its[a0:a0+POR];ims=[]
    for it in grupo:
        im=Image.open(os.path.join(SRC,it['aura_back'])).convert('RGBA');assert im.size==(1128,1394),it['id']
        ims.append((it,im,im.getchannel('A').getbbox()))
    cw=max(b[2]-b[0] for _,_,b in ims)+2;ch=max(b[3]-b[1] for _,_,b in ims)+2
    cols=2 if len(ims)>1 else 1;rows=(len(ims)+cols-1)//cols
    at=Image.new('RGBA',(cw*cols,ch*rows),(0,0,0,0));n=len(tam)
    for k,(it,im,bb) in enumerate(ims):
        x,y=(k%cols)*cw+1,(k//cols)*ch+1;at.paste(im.crop(bb),(x,y))
        mapa[it['id']]={'a':n,'sx':x,'sy':y,'w':bb[2]-bb[0],'h':bb[3]-bb[1],'dx':bb[0],'dy':bb[1]}
    nome=f'auras_{n}.png';at.save(os.path.join(OUT,nome));tam.append(list(at.size))
    at2=Image.open(os.path.join(OUT,nome))
    for it,im,bb in ims:
        m=mapa[it['id']];r=Image.new('RGBA',(1128,1394),(0,0,0,0))
        r.paste(at2.crop((m['sx'],m['sy'],m['sx']+m['w'],m['sy']+m['h'])),(m['dx'],m['dy']))
        a1=im.getchannel('A');assert ImageChops.difference(a1,r.getchannel('A')).getbbox() is None,it['id']
        vis=a1.point(lambda v:255 if v else 0);d=ImageChops.difference(im.convert('RGB'),r.convert('RGB'))
        assert ImageChops.multiply(d,Image.merge('RGB',[vis]*3)).getbbox() is None,it['id']
v=hashlib.sha256(b''.join(open(os.path.join(OUT,f'auras_{i}.png'),'rb').read() for i in range(len(tam)))).hexdigest()[:10]
js='// Auras dos títulos (pacote lumi_13_auras_simples_v3): aura_back atrás do personagem, canvas 1128x1394, âncora (536,1392).\n// Gerado por tools/atlas_auras.py: recorte exato pela alfa, sem perda; IDs exatamente como no catálogo.\nwindow.LUMI_AURAS='+json.dumps({'versao':v,'canvas':[1128,1394],'ancora':[536,1392],'atlasSize':tam,'itens':mapa},separators=(',',':'))+';\n'
open(os.path.join(OUT,'auras.js'),'w').write(js)
print('ok',tam,v,len(mapa))
