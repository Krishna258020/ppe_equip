import React, { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Button } from '@/components/ui/button';
import { Camera, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

export function WebcamCapture({ onCapture, className }) {
  const webcamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('user');

  const capture = () => {
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc && onCapture) {
      onCapture(imageSrc);
    }
  };

  const switchCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  };

  const videoConstraints = {
    width: 1280,
    height: 720,
    facingMode: facingMode
  };

  return (
    <div className={cn('relative overflow-hidden rounded-lg border-2 border-border bg-muted', className)}>
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        videoConstraints={videoConstraints}
        className="w-full h-full object-cover"
        mirrored={facingMode === 'user'}
      />
      
      {/* Overlay */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-4 border-2 border-primary rounded-lg opacity-50" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-primary rounded-full opacity-30" />
      </div>

      {/* Controls */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3">
        <Button
          onClick={switchCamera}
          variant="secondary"
          size="icon"
          className="h-12 w-12 rounded-full shadow-lg"
          data-testid="switch-camera-btn"
        >
          <RefreshCw className="h-5 w-5" />
        </Button>
        <Button
          onClick={capture}
          className="h-14 w-14 rounded-full shadow-lg"
          data-testid="capture-btn"
        >
          <Camera className="h-6 w-6" />
        </Button>
      </div>
    </div>
  );
}
