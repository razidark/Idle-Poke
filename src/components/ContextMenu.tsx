import React, { useEffect } from 'react';

export interface ContextMenuItem {
  label: string;
  onClick: () => void;
  color?: 'red' | 'blue' | 'gray';
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, items, onClose }) => {
  useEffect(() => {
    const handleClick = () => onClose();
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [onClose]);

  return (
    <div 
      className="fixed z-50 bg-[#18181b] border border-gray-700 shadow-2xl rounded py-1 min-w-[150px] overflow-hidden"
      style={{ top: y, left: x }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, i) => (
        <button
          key={i}
          onClick={() => {
            item.onClick();
            onClose();
          }}
          className={`w-full text-left px-4 py-2 text-xs font-bold transition hover:bg-[#27272a] ${
            item.color === 'red' ? 'text-red-400 hover:text-red-300' : 
            item.color === 'blue' ? 'text-blue-400 hover:text-blue-300' : 
            'text-gray-300 hover:text-white'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
