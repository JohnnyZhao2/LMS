import type * as React from 'react';

/** 生成透明底圆角拖影，避免原生拖拽截出父容器底色尖角 */
export function setCleanDragImage(event: React.DragEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const clone = event.currentTarget.cloneNode(true) as HTMLElement;
  Object.assign(clone.style, {
    position: 'fixed',
    top: '-9999px',
    left: '-9999px',
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    boxShadow: 'none',
    opacity: '1',
    transform: 'none',
    pointerEvents: 'none',
  });
  document.body.appendChild(clone);
  event.dataTransfer.setDragImage(clone, event.clientX - rect.left, event.clientY - rect.top);
  window.requestAnimationFrame(() => clone.remove());
}
