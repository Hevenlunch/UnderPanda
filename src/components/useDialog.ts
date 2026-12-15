import { useLayoutEffect, useRef } from "react";

export function useDialog<T extends HTMLElement>(active:boolean, onClose:()=>void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current=onClose;
  useLayoutEffect(()=>{
    const panel=ref.current;
    if (!active || !panel) return;
    const prior=document.activeElement as HTMLElement | null;
    const elements=()=>Array.from(panel.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],input,summary,[tabindex='0']"))
      .filter(el=>el.getClientRects().length && !el.closest("[inert]"));
    elements()[0]?.focus({preventScroll:true});
    function key(event:KeyboardEvent) {
      if (panel?.closest("[inert]")) return;
      if (event.key==="Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close.current();
      }
      if(event.key!=="Tab")return;
      const items=elements(), first=items[0], last=items[items.length-1];
      if(!first)return;
      if(!panel?.contains(document.activeElement) || document.activeElement===(event.shiftKey?first:last)) {
        event.preventDefault();
        (event.shiftKey?last:first).focus({preventScroll:true});
      }
    }
    window.addEventListener("keydown",key,true);
    return ()=>{
      window.removeEventListener("keydown",key,true);
      // React may still have inert set on the previous layer during unmount.
      queueMicrotask(() => {
        if (prior?.isConnected && !prior.closest("[inert]")) prior.focus({preventScroll:true});
      });
    };
  },[active]);
  return ref;
}
