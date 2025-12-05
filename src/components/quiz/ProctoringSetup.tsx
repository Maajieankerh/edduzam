import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Camera, Mic, AlertTriangle, CheckCircle, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProctoringSetupProps {
  onReady: () => void;
  onCancel: () => void;
}

export const ProctoringSetup = ({ onReady, onCancel }: ProctoringSetupProps) => {
  const [cameraPermission, setCameraPermission] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [micPermission, setMicPermission] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    checkPermissions();
    return () => {
      if (testStream) {
        testStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && testStream) {
      videoRef.current.srcObject = testStream;
    }
  }, [testStream]);

  const checkPermissions = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setCameraPermission('granted');
      setMicPermission('granted');
      setTestStream(stream);
    } catch (error) {
      console.error('Permission error:', error);
      setCameraPermission('denied');
      setMicPermission('denied');
    }
  };

  const requestPermissions = async () => {
    setCameraPermission('pending');
    setMicPermission('pending');
    await checkPermissions();
  };

  const handleContinue = () => {
    if (testStream) {
      testStream.getTracks().forEach(track => track.stop());
    }
    onReady();
  };

  const allPermissionsGranted = cameraPermission === 'granted' && micPermission === 'granted';

  return (
    <div className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex flex-col overflow-hidden">
      {/* Fixed Header with Actions */}
      <div className="flex-shrink-0 p-4 border-b bg-background/80 backdrop-blur-sm">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <Button variant="outline" onClick={onCancel} size="sm">
            Cancel
          </Button>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Exam Proctoring
          </h1>
          {!allPermissionsGranted ? (
            <Button onClick={requestPermissions} size="sm">
              Grant Access
            </Button>
          ) : (
            <Button onClick={handleContinue} size="sm">
              Start Exam
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <Card className="max-w-lg mx-auto">
          <CardHeader className="text-center pb-4">
            <CardDescription>
              Camera and microphone access is required to ensure exam integrity
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Camera Preview */}
            <div className="aspect-video bg-muted rounded-lg overflow-hidden relative">
              {testStream ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Camera className="w-16 h-16 text-muted-foreground" />
                </div>
              )}
            </div>

            {/* Permission Status */}
            <div className="space-y-2">
              <div className={cn(
                "flex items-center justify-between p-3 rounded-lg",
                cameraPermission === 'granted' ? "bg-success/10" :
                cameraPermission === 'denied' ? "bg-destructive/10" : "bg-muted"
              )}>
                <div className="flex items-center gap-3">
                  <Camera className="w-5 h-5" />
                  <span className="font-medium text-sm">Camera Access</span>
                </div>
                {cameraPermission === 'granted' && (
                  <CheckCircle className="w-5 h-5 text-success" />
                )}
                {cameraPermission === 'denied' && (
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                )}
                {cameraPermission === 'pending' && (
                  <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                )}
              </div>

              <div className={cn(
                "flex items-center justify-between p-3 rounded-lg",
                micPermission === 'granted' ? "bg-success/10" :
                micPermission === 'denied' ? "bg-destructive/10" : "bg-muted"
              )}>
                <div className="flex items-center gap-3">
                  <Mic className="w-5 h-5" />
                  <span className="font-medium text-sm">Microphone Access</span>
                </div>
                {micPermission === 'granted' && (
                  <CheckCircle className="w-5 h-5 text-success" />
                )}
                {micPermission === 'denied' && (
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                )}
                {micPermission === 'pending' && (
                  <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                )}
              </div>
            </div>

            {/* Warning/Info */}
            <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
              <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-warning" />
                AI Proctoring Rules
              </h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• AI will detect if your face is not visible</li>
                <li>• Camera must not be blocked or covered</li>
                <li>• Keep your face centered in the camera</li>
                <li>• Only one person allowed in frame</li>
                <li>• Avoid excessive movement or looking away</li>
                <li>• Maintain a quiet environment</li>
                <li>• After 5 violations, your exam will be auto-submitted</li>
              </ul>
            </div>

            {/* Bottom Actions for Desktop */}
            <div className="hidden md:flex gap-3 pt-2">
              <Button variant="outline" onClick={onCancel} className="flex-1">
                Cancel
              </Button>
              {!allPermissionsGranted ? (
                <Button onClick={requestPermissions} className="flex-1">
                  Grant Permissions
                </Button>
              ) : (
                <Button onClick={handleContinue} className="flex-1">
                  Start Exam
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
