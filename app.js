(function(){
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const wall=new ReactionViewer($('#wall-canvas'),'wall');
const steps=new ReactionViewer($('#step-canvas'),'step');
const house=new ReactionViewer($('#house-canvas'),'house');
const wallNames={panel:['Наружная панель','1000 × 500 мм · декоративная поверхность'],block:['Стеновой блок','Две панели · металлические перемычки'],cut:['Стеновой блок в разрезе','Наружная панель · пенобетон · внутренняя панель'],assembly:['Фрагмент стены','Панели собраны в последовательные ряды']};
function active(selector,element){all(selector).forEach(x=>{let on=x===element;x.classList.toggle('active',on);x.setAttribute('aria-pressed',String(on))})}
all('[data-wall]').forEach(b=>b.addEventListener('click',()=>{let mode=b.dataset.wall;active('[data-wall]',b);wall.update({mode,zoom:1});$('#modelTitle').textContent=wallNames[mode][0];$('#modelNote').textContent=wallNames[mode][1];$('#exploder').hidden=mode!=='cut'}));
$('#explosion').addEventListener('input',e=>{let n=Number(e.target.value);$('#explosion-value').textContent=n+'%';wall.update({explosion:n/100})});
all('[data-wall-action]').forEach(b=>b.onclick=()=>wall.action(b.dataset.wallAction));
all('[data-house-action]').forEach(b=>b.onclick=()=>house.action(b.dataset.houseAction));
const captions=["Разметка фундамента","Первый ряд наружных панелей","Внутренние панели и связи","Сборка следующих рядов","Заливка пенобетона","Покраска фасада","Смена цвета"];let currentStep=0,playing=null;
function setStep(n){currentStep=n;let b=$('[data-step="'+n+'"]');active('[data-step]',b);steps.update({mode:n-1,zoom:1});$('#step-caption').textContent=captions[n];$('#step-detail').textContent=b.querySelector('small').textContent}
setStep(0);
function stop(){if(playing){clearInterval(playing);playing=null}$('#play-steps').textContent='▶ Воспроизвести демонстрацию';$('#play-steps').setAttribute('aria-pressed','false')}
all('[data-step]').forEach(b=>b.onclick=()=>{stop();setStep(Number(b.dataset.step))});
$('#play-steps').onclick=()=>{if(playing){stop();return}setStep(0);$('#play-steps').textContent='■ Остановить демонстрацию';$('#play-steps').setAttribute('aria-pressed','true');playing=setInterval(()=>{if(currentStep===captions.length-1){stop();return}setStep(currentStep+1)},6500)};
let plan=false;function displayHouse(mode){plan=mode==='plan';$('#plan-image').hidden=!plan;$('#house-canvas').hidden=plan;all('[data-house-action]').forEach(b=>b.disabled=plan);all('[data-texture], [data-color]').forEach(b=>b.disabled=plan);$('#house-view-label').textContent=plan?'Исходная планировка':mode==='2'?'Двухэтажный дом':'Одноэтажный дом';$('#house-tip').textContent=plan?'План из материалов производителя · стена 500 мм по схеме':'Концептуальная модель · не реализованный объект';if(!plan){house.update({mode:Number(mode),zoom:1});requestAnimationFrame(()=>house.draw())}}
all('[data-house]').forEach(b=>b.onclick=()=>{active('[data-house]',b);displayHouse(b.dataset.house)});
all('[data-texture]').forEach(b=>b.onclick=()=>{active('[data-texture]',b);house.update({texture:b.dataset.texture})});
all('[data-color]').forEach(b=>b.onclick=()=>{active('[data-color]',b);house.update({color:b.dataset.color})});
const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});let selectedScenario=100;const estimatePanelPrice=800;const scenarios={100:{wall:102,panels:408,dimensions:'10 × 10'},150:{wall:127.5,panels:510,dimensions:'10 × 15'}};
function updateScenario(value){selectedScenario=value;const data=scenarios[value];$('#scenario-wall').textContent=fmt.format(data.wall)+' м²';$('#scenario-panels').textContent='≈ '+fmt.format(data.panels)+' шт.';$('#scenario-price').textContent='от '+fmt.format(data.panels*estimatePanelPrice)+' ₽';}
all('[data-scenario]').forEach(b=>b.onclick=()=>{active('[data-scenario]',b);updateScenario(Number(b.dataset.scenario))});updateScenario(100);
$('#apply-calc').onclick=()=>{let d=scenarios[selectedScenario];$('#request-type').selectedIndex=0;$('#details').value='Запрос на комплект для одноэтажного дома '+selectedScenario+' м² ('+d.dimensions+' м). Примерный объём наружных стен без проёмов: '+fmt.format(d.wall)+' м², ориентир '+fmt.format(d.panels)+' панелей на две стороны стены. Требуется расчёт по проекту и условиям поставки.';$('#request').scrollIntoView({behavior:'smooth'})};
$('#apply-partner').onclick=()=>{$('#request-type').selectedIndex=1;$('#details').value='Интересует организация производства панелей в нашем регионе.';$('#request').scrollIntoView({behavior:'smooth'})};
$('#request-form').addEventListener('submit',e=>{e.preventDefault();let fd=new FormData(e.target),content=['РЕАКЦИЯ ДОМ — предварительный запрос','Компания: '+fd.get('company'),'Контактное лицо: '+fd.get('person'),'Телефон/email: '+fd.get('contact'),'Регион: '+fd.get('region'),'Тип запроса: '+fd.get('type'),'Параметры: '+fd.get('details'),'','Запрос подготовлен локально. Отправка производителю не выполнялась.'].join('\n');const u=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='Запрос-Реакция-Дом.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),500);$('#form-message').textContent='Файл запроса подготовлен. Он не отправлен производителю: интеграция ещё не подключена.'});
const dialog=$('#photo-dialog'), galleryCards=all('.gallery-card');let galleryCategory='ready',shownPhotos=galleryCards.filter(b=>b.dataset.category==='ready'),photoIndex=0;
const galleryDescriptions={ready:'Реальные фотографии фасадов',build:'Фотографии этапов строительства',surface:'Реальная поверхность панелей крупным планом',all:'Фасады, стройка и фактуры'};
function setGallery(category){galleryCategory=category;const tab=$('[data-gallery="'+category+'"]');active('[data-gallery]',tab);galleryCards.forEach(b=>b.hidden=category!=='all'&&b.dataset.category!==category);shownPhotos=galleryCards.filter(b=>!b.hidden);$('#gallery-description').textContent=galleryDescriptions[category];$('#gallery-grid').classList.toggle('single-photo',shownPhotos.length===1)}
all('[data-gallery]').forEach(b=>b.onclick=()=>setGallery(b.dataset.gallery));
all('[data-gallery-jump]').forEach(b=>b.addEventListener('click',()=>setGallery(b.dataset.galleryJump)));
function setPhoto(i){photoIndex=(i+shownPhotos.length)%shownPhotos.length;let b=shownPhotos[photoIndex];if(!b)return;dialog.querySelector('img').src=b.dataset.photo;dialog.querySelector('img').alt=b.querySelector('img').alt;$('#photo-caption').textContent=b.querySelector('span').textContent;$('#photo-position').textContent=(photoIndex+1)+' / '+shownPhotos.length;all('.gallery-arrow').forEach(e=>e.hidden=shownPhotos.length<2)}
galleryCards.forEach(b=>b.onclick=()=>{setPhoto(shownPhotos.indexOf(b));dialog.showModal()});
$('.close-dialog').onclick=()=>dialog.close();$('.gallery-prev').onclick=()=>setPhoto(photoIndex-1);$('.gallery-next').onclick=()=>setPhoto(photoIndex+1);
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();setPhoto(photoIndex-1)}else if(e.key==='ArrowRight'){e.preventDefault();setPhoto(photoIndex+1)}});
setGallery('ready');
const menu=$('.menu-btn');menu.onclick=()=>{let open=$('.header').classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню')};all('nav a').forEach(a=>a.onclick=()=>{$('.header').classList.remove('open');menu.setAttribute('aria-expanded','false')});
all('.tabs button,.texture-options button,.swatches button,.steps [data-step]').forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('active')?'true':'false'));
})();
