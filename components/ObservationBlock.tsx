
import React, { useState, useEffect } from 'react';

interface ObservationBlockProps {
  id: string;
  text: string;
}

export const ObservationBlock: React.FC<ObservationBlockProps> = ({ id, text }) => {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    // Generate a random rotation between -1.5 and 1.5 degrees
    setRotation(Math.random() * 3 - 1.5);
  }, []);

  const style: React.CSSProperties = {
    transform: `rotate(${rotation}deg)`,
  };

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
