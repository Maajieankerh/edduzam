import { useEffect, useRef, useCallback } from 'react';
import { Camera, CameraOff, AlertTriangle, Volume2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CameraPreviewProps {
  stream: MediaStream | null;
  isReady: boolean;
  isModelLoading?: boolean;
  violations: number;
  maxViolations: number;
  warningMessage: string | null;
  onVideoRef: (element: HTMLVideoElement | null) => void;
  onCanvasRef: (element: HTMLCanvasElement | null) => void;
}

export const CameraPreview = ({
  stream,
  isReady,
  isModelLoading = false,
  violations,
  maxViolations,
  warningMessage,
  onVideoRef,
  onCanvasRef,
}: CameraPreviewProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamAttachedRef = useRef<MediaStream | null>(null);
  const videoRefPassedRef = useRef(false);
  const canvasRefPassedRef = useRef(false);

  // Stable callback for video ref
  const handleVideoRef = useCallback((video: HTMLVideoElement) => {
    if (!videoRefPassedRef.current) {
      videoRefPassedRef.current = true;
      onVideoRef(video);
    }
  }, [onVideoRef]);

  // Attach stream to video element only once
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;

    // Only attach if stream changed
    if (streamAttachedRef.current === stream) return;
    
    streamAttachedRef.current = stream;
    video.srcObject = stream;
    
    const handleLoadedMetadata = () => {
      video.play()
        .then(() => {
          console.log('Camera preview playing');
          handleVideoRef(video);
        })
        .catch(err => {
          console.error('Video play failed:', err);
        });
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    
    // If already loaded, play immediately
    if (video.readyState >= 1) {
      handleLoadedMetadata();
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [stream, handleVideoRef]);

  // Pass canvas ref once
  useEffect(() => {
    if (canvasRef.current && !canvasRefPassedRef.current) {
      canvasRefPassedRef.current = true;
      onCanvasRef(canvasRef.current);
    }
  }, [onCanvasRef]);

  return (
    <>
      {/* Floating Camera Preview - Top Center */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2">
        {/* Warning Message */}
        {warningMessage && (
          <div className="animate-in slide-in-from-top-2 bg-destructive text-destructive-foreground px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 max-w-sm">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span className="text-sm font-medium">{warningMessage}</span>
          </div>
        )}

        {/* Camera Container */}
        <div className={cn(
          "relative rounded-xl overflow-hidden shadow-2xl border-4 transition-all duration-300",
          violations >= maxViolations - 1 
            ? "border-destructive animate-pulse" 
            : violations >= 2 
              ? "border-orange-500" 
              : "border-primary"
        )}>
          {/* Video Preview */}
          <div className="w-48 h-36 sm:w-56 sm:h-42 bg-black relative">
            {isReady && stream ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-muted gap-2">
                {isModelLoading ? (
                  <>
                    <Loader2 className="w-8 h-8 text-primary animate-spin" />
                    <span className="text-xs text-muted-foreground">Loading AI...</span>
                  </>
                ) : (
                  <>
                    <CameraOff className="w-8 h-8 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Camera off</span>
                  </>
                )}
              </div>
            )}
            
            {/* Hidden canvas for face detection processing */}
            <canvas
              ref={canvasRef}
              className="hidden"
            />
            
            {/* Live indicator */}
            <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/50 rounded-full px-2 py-1">
              {isReady ? (
                <>
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-[10px] text-white font-medium">LIVE</span>
                </>
              ) : (
                <CameraOff className="w-3 h-3 text-white" />
              )}
            </div>

            {/* Mic indicator */}
            <div className="absolute top-2 right-2 bg-black/50 rounded-full p-1.5">
              <Volume2 className={cn(
                "w-3 h-3",
                isReady ? "text-green-400" : "text-muted-foreground"
              )} />
            </div>
          </div>

          {/* Violation Counter Bar */}
          <div className={cn(
            "py-1.5 px-3 text-xs font-bold text-center transition-colors",
            violations >= maxViolations - 1 
              ? "bg-destructive text-destructive-foreground" 
              : violations >= 2 
                ? "bg-orange-500 text-white"
                : "bg-primary text-primary-foreground"
          )}>
            ⚠️ Violations: {violations} / {maxViolations}
          </div>
        </div>

        {/* AI Status Badge */}
        {isReady && !isModelLoading && (
          <div className="bg-green-500/90 text-white text-[10px] px-2 py-0.5 rounded-full font-medium">
            AI Monitoring Active
          </div>
        )}
      </div>
    </>
  );
};