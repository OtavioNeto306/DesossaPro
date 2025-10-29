import React from 'react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  text?: string;
  fullScreen?: boolean;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 'md', 
  text = 'Carregando...', 
  fullScreen = false 
}) => {
  const getSizeClass = () => {
    switch (size) {
      case 'sm':
        return 'loading-sm';
      case 'lg':
        return 'loading-lg';
      default:
        return 'loading-md';
    }
  };

  const content = (
    <div className="flex flex-col items-center justify-center space-y-4">
      <span className={`loading loading-spinner ${getSizeClass()}`}></span>
      {text && <p className="text-base-content/70">{text}</p>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-base-200/80 backdrop-blur-sm z-50 flex items-center justify-center">
        {content}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center p-8">
      {content}
    </div>
  );
};

export default LoadingSpinner;