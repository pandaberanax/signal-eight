/* Keep workspace pages alive in the same browser tab without storing their data. */
(()=>{
  const pathname=location.pathname.toLowerCase();
  const page=pathname.endsWith('/comparison.html')?'comparison':pathname.endsWith('/audience-audit.html')?'audience':pathname.endsWith('/moengage-match.html')?'moengage':'dashboard';
  const embedded=window.parent!==window;
  const routes={dashboard:'index.html',comparison:'comparison.html',audience:'audience-audit.html',moengage:'moengage-match.html'};
  const titles={dashboard:'Messaging dashboard',comparison:'Message & Order Match',audience:'Audience overlap',moengage:'MoEngage match'};
  const allowedHashes=new Set(['','#overview','#campaigns','#errors','#logs']);
  const frames=new Map();let active=page,parentScroll=0,reportReady=false;
  function showReportMenus(){reportReady=true;document.querySelectorAll('[data-report-nav]').forEach(item=>item.hidden=false)}
  function sendReportState(){for(const item of frames.values())item.frame.contentWindow.postMessage({type:'signal-report-state',ready:true},'*')}
  window.addEventListener('signal-report-ready',()=>{showReportMenus();if(embedded)window.parent.postMessage({type:'signal-report-ready'},'*');else sendReportState()});
  function targetFromLink(link){let href=link.getAttribute('href')||'';if(href==='comparison.html')return {page:'comparison',hash:''};if(href==='audience-audit.html')return {page:'audience',hash:''};if(href==='moengage-match.html')return {page:'moengage',hash:''};let m=href.match(/^index\.html(#(?:overview|campaigns|errors|logs))?$/);return m?{page:'dashboard',hash:m[1]||''}:null}
  function scrollToHash(hash){if(hash&&allowedHashes.has(hash)){let el=document.getElementById(hash.slice(1));if(el)el.scrollIntoView()}else window.scrollTo(0,0)}
  function hideFrames(){for(const item of frames.values())item.frame.hidden=true}
  function showLocal(hash){hideFrames();active=page;document.body.classList.remove('session-inactive');requestAnimationFrame(()=>{if(hash)scrollToHash(hash);else window.scrollTo(0,parentScroll)})}
  function showOther(target){if(active===page)parentScroll=window.scrollY;hideFrames();let item=frames.get(target.page);if(!item){let frame=document.createElement('iframe');frame.className='session-frame';frame.title=titles[target.page];frame.setAttribute('aria-label',frame.title);frame.src=routes[target.page];item={frame,pendingHash:target.hash||''};frames.set(target.page,item);frame.addEventListener('load',()=>{if(reportReady)frame.contentWindow.postMessage({type:'signal-report-state',ready:true},'*');if(item.pendingHash){frame.contentWindow.postMessage({type:'signal-session-scroll',hash:item.pendingHash},'*');item.pendingHash=''}});document.body.appendChild(frame)}else if(target.hash){item.frame.contentWindow.postMessage({type:'signal-session-scroll',hash:target.hash},'*')}
    active=target.page;document.body.classList.add('session-inactive');item.frame.hidden=false;
  }
  document.addEventListener('click',event=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;let link=event.target.closest?.('a.nav');if(!link)return;let target=targetFromLink(link);if(!target||target.page===page)return;event.preventDefault();if(embedded)window.parent.postMessage({type:'signal-session-navigate',page:target.page,hash:target.hash},'*');else showOther(target)});
  window.addEventListener('message',event=>{let data=event.data;if(!data||typeof data!=='object')return;if(embedded&&event.source===window.parent&&data.type==='signal-report-state'&&data.ready===true){showReportMenus();return}if(embedded&&event.source===window.parent&&data.type==='signal-session-scroll'&&allowedHashes.has(data.hash||'')){scrollToHash(data.hash||'');return}if(embedded)return;let isChild=[...frames.values()].some(item=>item.frame.contentWindow===event.source);if(!isChild)return;if(data.type==='signal-report-ready'){showReportMenus();sendReportState();return}if(data.type==='signal-session-navigate'&&Object.prototype.hasOwnProperty.call(routes,data.page)&&allowedHashes.has(data.hash||'')){if(data.page===page)showLocal(data.hash||'');else showOther(data)}});
})();
