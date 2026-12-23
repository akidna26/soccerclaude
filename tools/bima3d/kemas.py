import base64
open('data.js','w').write('export const J='+open('bima.json').read()+';\nconst s=atob("'+base64.b64encode(open('bima.bin','rb').read()).decode()+'"),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);\nexport const B=u.buffer;\n')
