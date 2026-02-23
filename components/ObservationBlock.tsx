
import React, { useMemo } from 'react';

interface ObservationBlockProps {
  id: string;
  text: string;
}

const getStableRotation = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash * 31) + id.charCodeAt(i)) | 0;
  }
  // Random-looking but stable per card: 0..12 degrees.
  return Math.abs(hash) % 13;
};

const ObservationBlockComponent: React.FC<ObservationBlockProps> = ({ id, text }) => {
  const rotation = useMemo(() => getStableRotation(id), [id]);
  const style = useMemo<React.CSSProperties>(() => ({
    transform: `rotate(${rotation}deg)`,
  }), [rotation]);

  return (
    <div 
      id={id} 
      className="relative text-center my-8 scroll-mt-24 animate-fade-in-slow"
      style={style}
    >
      <div className="inline-block bg-black/20 text-gray-400 italic text-sm font-serif px-6 py-3 border border-gray-800/50 rounded-sm shadow-md">
        &ldquo;{text}&rdquo;
      </div>
    </div>
  );
};

export const ObservationBlock = React.memo(ObservationBlockComponent);
ObservationBlock.displayName = 'ObservationBlock';
