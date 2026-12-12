const $=s=>document.querySelector(s);
const menu=$('#toggle'),links=$('#links');
function expand(on){links.classList.toggle('show',on);menu.setAttribute('aria-expanded',String(on));menu.textContent=on?'关闭':'菜单'}
menu.onclick=()=>expand(!links.classList.contains('show'));
document.addEventListener('click',e=>{if(e.target!==menu)expand(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
$('#copy').onclick=async function(){
 try{await navigator.clipboard.writeText('18503107881@163.com');this.textContent='已复制'}
 catch{const range=document.createRange();range.selectNodeContents($('footer a').firstChild);range.setEnd($('footer a').firstChild,19);getSelection().removeAllRanges();getSelection().addRange(range);this.textContent='请手动复制'}
 setTimeout(()=>this.textContent='复制邮箱',2200)
};
const modal=$('dialog');
$('#close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
$('details').ontoggle=()=>{if(!$('details').open||$('#archive').children.length)return;
 for(let i=1;i<=11;i++){
 const b=document.createElement('button'),im=new Image();b.dataset.cert=i+'.png';im.src='certs/'+b.dataset.cert;im.alt=i===2?'科大讯飞 AI 大学堂认证':i>=10?'人工智能训练师认证 '+(i-9):'阿里云专项技能认证 '+i;b.append(im);$('#archive').append(b)
 }};
document.addEventListener('click',e=>{const b=e.target.closest('[data-cert]');if(b){$('dialog img').src='certs/'+b.dataset.cert;modal.showModal()}});
const tau=Math.PI*2;
function dot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
const c=$('#fish').getContext('2d');c.scale(2,2);
for(let x=15;x<460;x+=18)for(let y=12;y<330;y+=18)dot(c,x,y,.85,'#c4f5ff40');
c.translate(225,165);c.rotate(-.18);
for(let j=0;j<31;j++){
 let t=j/30*2-1;
 for(let i=0;i<87;i++){
 let u=i/87,h=76*Math.sin(Math.PI*u)**.65*(.55+u*.72);
 let x=-117+286*u,y=t*h+7*Math.sin(u*6.28);
 let s=Math.cos(t*1.55);
 dot(c,x-14*s,y,1.05+.8*s,(j%5===0?'#dbfffb':u<.36?'#55abff':'#69ecff'));
 }}
for(let i=0;i<35;i++)for(let j=-14;j<=14;j++){
 let u=i/35,t=j/14;
 dot(c,-115-82*u+23*u*(1-t*t),t*(6+62*u)+5*Math.sin(u*4),1.25,'#80cdff')
}
for(let k of [-1,1])for(let i=0;i<26;i++)for(let j=0;j<12;j++){
 let u=i/26,t=j/12;dot(c,45-71*u+43*t*(1-u),k*(52+51*u+t*12),1.2,'#9de6ff')
}
dot(c,112,-14,11,'#122a58');dot(c,112,-14,6,'#ffcf71');
for(let [x,y,r] of [[181,-36,4],[193,-49,7],[184,-65,3]]){c.strokeStyle='#98eaff';c.beginPath();c.arc(x,y,r,0,tau);c.stroke()}
const a=$('#stars').getContext('2d');a.fillStyle='#0c0d29';a.fillRect(0,0,688,400);a.translate(344,200);a.rotate(-.32);
for(let i=1;i<4500;i++){let t=i*2.39996,u=i/4500,y=2*u-1,r=Math.sqrt(1-y*y)*135;dot(a,r*Math.cos(t),y*135,1.3,Math.sin(t)>0?'#869fff':'#3c426d')}
for(let i=0;i<2300;i++){let t=i*2.39996,r=167+98*(i%97)/97;if(Math.sin(t)>0||Math.abs(Math.cos(t)*r)>132)dot(a,r*Math.cos(t),r*.23*Math.sin(t),1.3,i%4?'#bf87ff':'#f2e6ff')}
