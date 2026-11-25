import json,struct,os
from pathlib import Path
# All models below are original geometry and colors, created for Last Exit FM.
out=Path('public/art');out.mkdir(parents=True,exist_ok=True)
# A reusable cube with outward normals, with node transforms forming each model.
faces=[((0,0,1),[(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)]),((0,0,-1),[(.5,-.5,-.5),(-.5,-.5,-.5),(-.5,.5,-.5),(.5,.5,-.5)]),((1,0,0),[(.5,-.5,.5),(.5,-.5,-.5),(.5,.5,-.5),(.5,.5,.5)]),((-1,0,0),[(-.5,-.5,-.5),(-.5,-.5,.5),(-.5,.5,.5),(-.5,.5,-.5)]),((0,1,0),[(-.5,.5,.5),(.5,.5,.5),(.5,.5,-.5),(-.5,.5,-.5)]),((0,-1,0),[(-.5,-.5,-.5),(.5,-.5,-.5),(.5,-.5,.5),(-.5,-.5,.5)])]
pos=[];norm=[];idx=[]
for i,(n,vs) in enumerate(faces):
 pos += [x for v in vs for x in v]; norm += list(n)*4; idx += [i*4+j for j in (0,1,2,0,2,3)]
binary=struct.pack('<72f',*pos)+struct.pack('<72f',*norm)+struct.pack('<36H',*idx)
colors={'cream':[.91,.79,.65,1],'coral':[.95,.29,.23,1],'dark':[.12,.18,.22,1],'yellow':[1,.65,.19,1],'glass':[.25,.49,.52,1],'skin':[.75,.48,.33,1]}
def export(name,parts):
 mats=[{'name':k,'pbrMetallicRoughness':{'baseColorFactor':v,'metallicFactor':0,'roughnessFactor':.8}} for k,v in colors.items()]
 meshes=[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1},'indices':2,'material':i}]} for i in range(len(mats))]
 nodes=[{'name':n,'mesh':list(colors).index(c),'translation':p,'scale':s} for n,p,s,c in parts]
 gltf={'asset':{'version':'2.0','generator':'Last Exit FM original procedural models'},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,'materials':mats,'buffers':[{'byteLength':len(binary)}],'bufferViews':[{'buffer':0,'byteOffset':0,'byteLength':288,'target':34962},{'buffer':0,'byteOffset':288,'byteLength':288,'target':34962},{'buffer':0,'byteOffset':576,'byteLength':72,'target':34963}],'accessors':[{'bufferView':0,'componentType':5126,'count':24,'type':'VEC3','min':[-.5,-.5,-.5],'max':[.5,.5,.5]},{'bufferView':1,'componentType':5126,'count':24,'type':'VEC3'},{'bufferView':2,'componentType':5123,'count':36,'type':'SCALAR'}]}
 j=json.dumps(gltf,separators=(',',':')).encode();j+=b' '*((-len(j))%4); b=binary+b'\0'*((-len(binary))%4)
 glb=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b
 (out/(name+'.glb')).write_bytes(glb)
export('taxi',[('body',[0,.7,0],[3.4,.8,1.5],'yellow'),('cabin',[0,1.3,0],[1.8,.65,1.38],'cream'),('window',[0,1.35,.7],[1.3,.45,.06],'glass'),('roof sign',[0,1.75,0],[.8,.2,.4],'dark')]+[(f'wheel {x} {z}',[x,.38,z],[.65,.65,.2],'dark') for x in (-1,1) for z in (-.75,.75)])
export('avatar',[('jacket',[0,1.05,0],[.62,.75,.34],'cream'),('stripe',[0,1.15,.18],[.62,.08,.03],'coral'),('head',[0,1.67,0],[.45,.45,.4],'skin'),('hair',[0,1.9,0],[.46,.13,.4],'dark'),('bag',[.36,.95,-.24],[.38,.42,.18],'coral')])
export('booth',[('walls',[0,2.1,0],[8,4.2,5],'cream'),('roof',[0,4.3,0],[8.6,.35,5.5],'dark'),('stripe',[0,2.4,-2.54],[8,.65,.1],'coral')])
export('ferry',[('hull',[0,1,0],[17,2,5],'coral'),('deckhouse',[-1,2.6,0],[9,1.6,4],'cream'),('roof',[-1,3.45,0],[9.4,.15,4.3],'dark'),('windows',[-1,2.9,2.05],[6,.8,.08],'glass'),('mast',[2,5,0],[.16,3,.16],'dark')])
