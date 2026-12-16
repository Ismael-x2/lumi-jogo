# Junta os 10 visuais iniciais de cada sexo num atlas sem perda (recorte pela alfa + posição exata no canvas 1128x1394)
import json,sys,os,hashlib
from PIL import Image,ImageChops
SRC,OUT=sys.argv[1],sys.argv[2]
cat=json.load(open(os.path.join(SRC,'catalogo_iniciais.json')))
os.makedirs(OUT,exist_ok=True)
mapa={};tam={}
for g in ['masculino','feminino']:
    ps=[p for p in cat['presets'] if p['genero']==g]
    ims=[];bbs=[]
    for p in ps:
        im=Image.open(os.path.join(SRC,p['sprite'])).convert('RGBA');assert im.size==(1128,1394)
        bb=im.getchannel('A').getbbox();ims.append(im);bbs.append(bb)
    cw=max(b[2]-b[0] for b in bbs)+2;ch=max(b[3]-b[1] for b in bbs)+2
    W,H=cw*5,ch*2;at=Image.new('RGBA',(W,H),(0,0,0,0))
    for i,(p,im,bb) in enumerate(zip(ps,ims,bbs)):
        x,y=(i%5)*cw+1,(i//5)*ch+1;at.paste(im.crop(bb),(x,y))
        mapa[p['id']]={'nome':p['nome'],'genero':g,'baseId':p['baseId'],'a':g,'sx':x,'sy':y,'w':bb[2]-bb[0],'h':bb[3]-bb[1],'dx':bb[0],'dy':bb[1]}
    at.save(os.path.join(OUT,f'presets_{g}.png'));tam[g]=[W,H]
    # conferência: reconstrói cada visual e compara com o original (pixels visíveis idênticos, alfa idêntica)
    at2=Image.open(os.path.join(OUT,f'presets_{g}.png'))
    for p,im in zip(ps,ims):
        m=mapa[p['id']];r=Image.new('RGBA',(1128,1394),(0,0,0,0))
        r.paste(at2.crop((m['sx'],m['sy'],m['sx']+m['w'],m['sy']+m['h'])),(m['dx'],m['dy']))
        a1,a2=im.getchannel('A'),r.getchannel('A')
        assert ImageChops.difference(a1,a2).getbbox() is None,p['id']
        vis=a1.point(lambda v:255 if v else 0)
        d=ImageChops.difference(im.convert('RGB'),r.convert('RGB'))
        assert ImageChops.multiply(d,Image.merge('RGB',[vis]*3)).getbbox() is None,p['id']
# base feminina: 4 poses de corpo inteiro (sprite inteiro por pose; nunca a neutra por baixo de outra)
bf=cat['baseModels']['feminino'];poses={};ims=[];bbs=[]
for pid,f in bf['poses'].items():
    im=Image.open(os.path.join(SRC,f)).convert('RGBA');assert im.size==(1128,1394)
    bb=im.getchannel('A').getbbox();ims.append((pid,im));bbs.append(bb)
cw=max(b[2]-b[0] for b in bbs)+2;ch=max(b[3]-b[1] for b in bbs)+2
at=Image.new('RGBA',(cw*len(ims),ch),(0,0,0,0))
for i,((pid,im),bb) in enumerate(zip(ims,bbs)):
    x,y=i*cw+1,1;at.paste(im.crop(bb),(x,y));poses[pid]={'sx':x,'sy':y,'w':bb[2]-bb[0],'h':bb[3]-bb[1],'dx':bb[0],'dy':bb[1]}
at.save(os.path.join(OUT,'base_feminina.png'));at2=Image.open(os.path.join(OUT,'base_feminina.png'))
for pid,im in ims:
    m=poses[pid];r=Image.new('RGBA',(1128,1394),(0,0,0,0));r.paste(at2.crop((m['sx'],m['sy'],m['sx']+m['w'],m['sy']+m['h'])),(m['dx'],m['dy']))
    a1=im.getchannel('A');assert ImageChops.difference(a1,r.getchannel('A')).getbbox() is None,pid
    vis=a1.point(lambda v:255 if v else 0);d=ImageChops.difference(im.convert('RGB'),r.convert('RGB'))
    assert ImageChops.multiply(d,Image.merge('RGB',[vis]*3)).getbbox() is None,pid
baseFem={'id':bf['id'],'atlasSize':list(at.size),'poses':poses,'aliases':bf.get('aliases',{}),'posesDosPresets':bf.get('starterPresetsPoseSupport',['neutra'])}
v=hashlib.sha256(b''.join(open(os.path.join(OUT,f),'rb').read() for f in [f'presets_{g}.png' for g in tam]+['base_feminina.png'])).hexdigest()[:10]
js='// Visuais iniciais da criação (pacote criacao_personagem_20_skins_v1): PNG inteiro, só pose neutra, não modular.\n// Gerado por atlas_presets.py: recorte exato pela alfa; dx,dy = posição no canvas 1128x1394.\nwindow.LUMI_PRESETS='+json.dumps({'versao':v,'canvas':[1128,1394],'atlasSize':tam,'bases':{'masculino':'base_aprovada_v2','feminino':'base_feminina_v1'},'itens':mapa,'baseFeminina':baseFem},ensure_ascii=False,separators=(',',':'))+';\n'
open(os.path.join(OUT,'presets.js'),'w').write(js)
print('ok',tam,v,len(mapa))
