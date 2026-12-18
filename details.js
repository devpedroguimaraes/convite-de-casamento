'use strict';
// Os recursos de contato e localização só ficam visíveis após a configuração.
const cfg=window.CASAMENTO||{};
const find=s=>document.querySelector(s);
function set(s,value){const node=find(s);if(node&&typeof value==='string'&&value.trim())node.textContent=value.trim();}
function enableLink(selector,url,pending){if(!url)return;const a=find(selector);a.href=url;a.hidden=false;if(pending)find(pending).hidden=true;}
const date=cfg.dataISO?new Date(cfg.dataISO):null;
if(date&&!Number.isNaN(date.getTime())){
  const dateFmt=new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Fortaleza'});
  const timeFmt=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Fortaleza'});
  set('[data-date]',dateFmt.format(date));set('[data-cover-date]',dateFmt.format(date));set('[data-time]',timeFmt.format(date));
  find('[data-date-pending]').hidden=true;find('[data-countdown]').hidden=false;
  function tick(){let mins=Math.max(0,Math.floor((date-Date.now())/60000));set('[data-days]',String(Math.floor(mins/1440)));set('[data-hours]',String(Math.floor(mins%1440/60)).padStart(2,'0'));set('[data-minutes]',String(mins%60).padStart(2,'0'));}
  tick();setInterval(tick,30000);
  const cal=find('[data-calendar]');cal.hidden=false;
  cal.addEventListener('click',()=>{
    const stamp=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
    const escapeIcs=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
    const events=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pedro e Eduarda//Casamento//PT-BR','BEGIN:VEVENT','UID:pedro-eduarda-'+stamp(date)+'@convite','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(date),'SUMMARY:Casamento de Pedro e Eduarda','LOCATION:'+escapeIcs([cfg.local,cfg.endereco].filter(Boolean).join(', ')),'END:VEVENT','END:VCALENDAR'];
    const url=URL.createObjectURL(new Blob([events.join('\r\n')],{type:'text/calendar;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='casamento-pedro-e-eduarda.ics';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  });
}
set('[data-story]',cfg.historia);set('[data-venue]',cfg.local);set('[data-address]',cfg.endereco);
set('[data-reception]',cfg.recepcao);set('[data-reception-address]',cfg.enderecoRecepcao);
set('[data-attire]',cfg.traje);set('[data-guidance]',cfg.orientacoes);
const mapURL=address=>address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address):'';
enableLink('[data-map]',mapURL([cfg.local,cfg.endereco].filter(Boolean).join(', ')));
enableLink('[data-reception-map]',mapURL([cfg.recepcao,cfg.enderecoRecepcao].filter(Boolean).join(', ')));
if(typeof cfg.presentesUrl==='string'&&/^https?:\/\//i.test(cfg.presentesUrl))enableLink('[data-gift-link]',cfg.presentesUrl,'[data-gift-pending]');
const tel=String(cfg.whatsapp||'').replace(/\D/g,'');
if(/^\d{10,15}$/.test(tel))enableLink('[data-rsvp-link]','https://wa.me/'+tel+'?text='+encodeURIComponent('Olá, Pedro e Eduarda! Gostaria de confirmar minha presença no casamento.'),'[data-rsvp-pending]');
if(Array.isArray(cfg.fotos)&&cfg.fotos.length){
  const gallery=find('#photo-album');gallery.replaceChildren();gallery.classList.add('has-photos');
  cfg.fotos.slice(0,4).forEach((src,i)=>{const img=document.createElement('img');img.src=src;img.alt='Pedro e Eduarda — fotografia '+(i+1);gallery.append(img);});
}
