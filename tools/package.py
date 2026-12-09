from pathlib import Path
import base64,json,shutil,zipfile
from PIL import Image
release=Path('release');output=Path('/workspace/output');output.mkdir(exist_ok=True)
if 'screenshot saved' not in Path('checks/master-frame.log').read_text():raise RuntimeError('The verified master image is not ready')
im=Image.open('checks/high.jpg');assert im.size==(1920,1080)
im.resize((1440,810),Image.Resampling.LANCZOS).save('assets/arrival.webp',quality=91)
shutil.copyfile('checks/high.jpg',release/'Intersection.jpg')
files={}
unused={'ground-arm.webp','ground-n.webp','cracked-arm.webp'}
for p in sorted(Path('assets').rglob('*')):
 if p.is_file() and p.name not in unused:files[p.as_posix()]=base64.b64encode(p.read_bytes()).decode('ascii')
html=Path('index.html').read_text().replace('--poster:url("assets/arrival.webp")','--poster:none')
html=html.replace('<a class="download" href="Williamsburg.zip" download>Download project</a>','<a class="download" href="Read me.txt" target="_blank" rel="noopener">Project notes</a>')
bootstrap="""<script>
(function(){
  const tag=document.getElementById('scene-files');
  const files=JSON.parse(tag.textContent);tag.remove();
  const urls=new Map();
  const types={webp:'image/webp',js:'text/javascript',wasm:'application/wasm',ktx2:'image/ktx2'};
  window.streetAsset=function(input){
    const pos=input.indexOf('assets/');
    if(pos<0)return input;
    const key=input.slice(pos).split(/[?#]/)[0];
    if(urls.has(key))return urls.get(key);
    if(!files[key])return input;
    let bytes;
    if(Uint8Array.fromBase64){bytes=Uint8Array.fromBase64(files[key]);}
    else{const binary=atob(files[key]);bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);}
    const type=types[key.split('.').pop()]||'application/octet-stream';
    const url=URL.createObjectURL(new Blob([bytes],{type}));urls.set(key,url);delete files[key];return url;
  };
  document.getElementById('stage').style.setProperty('--poster','url("'+window.streetAsset('assets/arrival.webp')+'")');
})();
</script>"""
packed='<script type="application/json" id="scene-files">'+json.dumps(files,separators=(',',':'))+'</script>'
js=Path('build/app.js').read_text().replace('</script','<\\/script')
html=html.replace('<script src="app.js"></script>',packed+bootstrap+'<script>'+js+'</script>')
(release/'Williamsburg.html').write_text(html)
shutil.copytree('src',release/'Source/src',dirs_exist_ok=True)
shutil.copyfile('index.html',release/'Source/index.html')
dest=output/'Williamsburg.zip'
temporary=dest.with_suffix('.zip.part')
with zipfile.ZipFile(temporary,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for f in sorted(release.rglob('*')):
  if f.is_file() and not any(q in ('node_modules','dist','assets') for q in f.relative_to(release).parts):z.write(f,(Path('Williamsburg')/f.relative_to(release)).as_posix())
with zipfile.ZipFile(temporary) as z:assert z.testzip() is None;print('Archive members',len(z.infolist()))
temporary.replace(dest)
link=Path('build/Williamsburg.zip')
if not link.exists():link.symlink_to(dest)
print('Embedded files',len(files),'archive bytes',dest.stat().st_size)
