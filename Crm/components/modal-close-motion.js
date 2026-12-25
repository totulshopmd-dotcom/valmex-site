/* VALMEX CRM — shared close-button motion.
   Adds only visual styling to genuine modal/overlay close controls.
   Existing click handlers, labels and modal behavior remain untouched. */
(function(w,d){
 'use strict';
 if(w.__VMX_CLOSE_MOTION_READY)return;
 w.__VMX_CLOSE_MOTION_READY=true;
 const styleId='vmx-global-close-motion-style';
 if(!d.getElementById(styleId)){
  const style=d.createElement('style');
  style.id=styleId;
  style.textContent=`
   .vmx-close-motion{
    background-color:#f8f9fb!important;
    border:1px solid #e3e7ed!important;
    border-radius:12px!important;
    color:#475467!important;
    transform-origin:center center!important;
    transition:background-color .16s ease,border-color .16s ease,color .16s ease,transform .16s cubic-bezier(.2,.8,.2,1)!important;
   }
   .vmx-close-motion:hover{
    background-color:#fff1f1!important;
    border-color:#efb8be!important;
    color:#d20a17!important;
    transform:rotate(90deg)!important;
   }
   .vmx-close-motion:focus-visible{
    outline:3px solid rgba(227,6,19,.20)!important;
    outline-offset:3px!important;
   }
   .vmx-close-motion>svg{
    transition:stroke .16s ease,transform .16s ease;
   }
   @media(prefers-reduced-motion:reduce){
    .vmx-close-motion{transition:none!important}
    .vmx-close-motion:hover{transform:none!important}
    .vmx-close-motion>svg{transition:none!important}
   }
  `;
  (d.head||d.documentElement).appendChild(style);
 }
 const explicitSelector=[
  'button.close',
  'button.modal-close',
  'button.offer-comments-close',
  'button.cc-x',
  'button.vsc-x',
  'button.vsc-chat-close',
  'button[id*="close" i]',
  'button[aria-label*="close" i]',
  'button[aria-label*="închide" i]',
  'button[aria-label*="inchide" i]',
  'button[title*="close" i]',
  'button[title*="închide" i]',
  'button[title*="inchide" i]',
  'button#mx'
 ].join(',');
 const closeGlyph=/^[×✕✖✗✘⨯x]+$/i;
 const closeWord=/^(?:close|închide|inchide)(?:[\s:：-]*[×✕✖✗✘⨯x])?$/i;
 function isCloseButton(button){
  if(!button||button.tagName!=='BUTTON'||button.disabled)return false;
  if(button.classList.contains('vmx-no-close-motion')||button.closest('[data-vmx-no-close-motion]'))return false;
  if(button.matches(explicitSelector))return true;
  const visible=(button.textContent||'').replace(/\s+/g,' ').trim();
  const label=(button.getAttribute('aria-label')||button.getAttribute('title')||visible).replace(/\s+/g,' ').trim();
  if(closeGlyph.test(visible.replace(/\s/g,''))||closeWord.test(visible))return true;
  if(closeGlyph.test(label.replace(/\s/g,''))||closeWord.test(label))return true;
  return false;
 }
 function mark(button){
  if(isCloseButton(button))button.classList.add('vmx-close-motion');
 }
 function scan(root){
  if(!root)return;
  if(root.nodeType===1&&root.tagName==='BUTTON')mark(root);
  if(typeof root.querySelectorAll==='function')root.querySelectorAll('button').forEach(mark);
 }
 function init(){
  scan(d);
  if(!w.MutationObserver||!d.documentElement)return;
  const observer=new MutationObserver(records=>{
   records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)scan(node)}));
  });
  observer.observe(d.documentElement,{childList:true,subtree:true});
  w.__VMX_CLOSE_MOTION_OBSERVER=observer;
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
})(window,document);
