import { useState, useEffect, useRef, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import * as tf from '@tensorflow/tfjs';
import * as faceDetection from '@tensorflow-models/face-detection';

interface ProctoringState {
  isCameraReady: boolean;
  isMicReady: boolean;
  cameraStream: MediaStream | null;
  violations: ProctoringViolation[];
  totalViolations: number;
  isLocked: boolean;
  warningMessage: string | null;
  isModelLoading: boolean;
}

interface ProctoringViolation {
  type: 'face_not_visible' | 'looking_away' | 'multiple_faces' | 'suspicious_movement' | 'noise_detected' | 'camera_blocked';
  timestamp: Date;
  description: string;
}

const MAX_VIOLATIONS = 5;
const NOISE_THRESHOLD = 0.12;
const FACE_CHECK_INTERVAL = 1000; // Check every 1 second
const NOISE_CHECK_INTERVAL = 500;
const DARK_FRAME_THRESHOLD = 30; // Average brightness below this = dark/blocked
const NO_FACE_CONSECUTIVE_LIMIT = 2; // 2 consecutive no-face = violation

export const useProctoring = (onAutoSubmit: () => void, enabled: boolean = false) => {
  const { toast } = useToast();
  const [state, setState] = useState<ProctoringState>({
    isCameraReady: false,
    isMicReady: false,
    cameraStream: null,
    violations: [],
    totalViolations: 0,
    isLocked: false,
    warningMessage: null,
    isModelLoading: true,
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const faceDetectorRef = useRef<faceDetection.FaceDetector | null>(null);
  const faceCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const noiseCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastFacePositionRef = useRef<{ x: number; y: number } | null>(null);
  const noFaceCountRef = useRef(0);
  const lookAwayCountRef = useRef(0);
  const noiseViolationCountRef = useRef(0);
  const isInitializedRef = useRef(false);

  // Initialize TensorFlow and face detection model
  const initializeFaceDetection = useCallback(async () => {
    try {
      console.log('Initializing TensorFlow.js...');
      await tf.ready();
      console.log('TensorFlow.js ready, backend:', tf.getBackend());

      console.log('Loading BlazeFace model...');
      const model = faceDetection.SupportedModels.MediaPipeFaceDetector;
      const detector = await faceDetection.createDetector(model, {
        runtime: 'tfjs',
        maxFaces: 5,
      });
      
      faceDetectorRef.current = detector;
      console.log('Face detection model loaded successfully');
      
      setState(prev => ({ ...prev, isModelLoading: false }));
      return detector;
    } catch (error) {
      console.error('Failed to initialize face detection:', error);
      toast({
        title: "Face Detection Error",
        description: "Failed to load face detection model. Please refresh the page.",
        variant: "destructive"
      });
      return null;
    }
  }, [toast]);

  // Initialize camera and microphone
  const initializeMedia = useCallback(async () => {
    try {
      console.log('Requesting camera and microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
          frameRate: { ideal: 30 }
        },
        audio: true
      });
      console.log('Media stream obtained');

      // Set up audio analysis with Web Audio API
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.3;
      microphone.connect(analyser);
      
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;

      setState(prev => ({
        ...prev,
        isCameraReady: true,
        isMicReady: true,
        cameraStream: stream,
      }));

      return stream;
    } catch (error) {
      console.error('Failed to initialize media:', error);
      toast({
        title: "Camera/Microphone Required",
        description: "Please allow camera and microphone access to start the exam.",
        variant: "destructive"
      });
      return null;
    }
  }, [toast]);

  // Add violation
  const addViolation = useCallback((type: ProctoringViolation['type'], description: string) => {
    setState(prev => {
      if (prev.isLocked) return prev;
      
      const newViolation: ProctoringViolation = {
        type,
        timestamp: new Date(),
        description
      };
      
      const newTotalViolations = prev.totalViolations + 1;
      const shouldLock = newTotalViolations >= MAX_VIOLATIONS;

      console.log(`VIOLATION #${newTotalViolations}: ${type} - ${description}`);

      return {
        ...prev,
        violations: [...prev.violations, newViolation],
        totalViolations: newTotalViolations,
        isLocked: shouldLock,
        warningMessage: description,
      };
    });
  }, []);

  // Clear warning message after delay
  useEffect(() => {
    if (state.warningMessage) {
      const timer = setTimeout(() => {
        setState(prev => ({ ...prev, warningMessage: null }));
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [state.warningMessage]);

  // Handle auto-submit when locked
  useEffect(() => {
    if (state.isLocked && enabled) {
      toast({
        title: "Exam Auto-Submitted",
        description: `Maximum violations (${MAX_VIOLATIONS}) reached. Your exam has been submitted.`,
        variant: "destructive"
      });
      onAutoSubmit();
    }
  }, [state.isLocked, enabled, onAutoSubmit, toast]);

  // Check if frame is dark/blocked
  const isFrameDark = useCallback((canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): boolean => {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    let totalBrightness = 0;
    const pixelCount = data.length / 4;
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Calculate perceived brightness
      totalBrightness += (0.299 * r + 0.587 * g + 0.114 * b);
    }
    
    const avgBrightness = totalBrightness / pixelCount;
    console.log('Average frame brightness:', avgBrightness.toFixed(2));
    
    return avgBrightness < DARK_FRAME_THRESHOLD;
  }, []);

  // Real face detection using TensorFlow.js
  const detectFaces = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !enabled || !faceDetectorRef.current) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Check video is ready
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      console.log('Video not ready, readyState:', video.readyState);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    // Check if camera is blocked/dark
    if (isFrameDark(canvas, ctx)) {
      console.log('VIOLATION: Camera appears blocked or too dark');
      addViolation('camera_blocked', 'Camera blocked or too dark - ensure proper lighting');
      noFaceCountRef.current = 0;
      return;
    }

    try {
      // Detect faces using TensorFlow.js
      const faces = await faceDetectorRef.current.estimateFaces(video, {
        flipHorizontal: false
      });

      console.log('Faces detected:', faces.length);

      // No face detected
      if (faces.length === 0) {
        noFaceCountRef.current++;
        console.log(`No face detected. Count: ${noFaceCountRef.current}/${NO_FACE_CONSECUTIVE_LIMIT}`);
        
        if (noFaceCountRef.current >= NO_FACE_CONSECUTIVE_LIMIT) {
          addViolation('face_not_visible', 'No face detected - stay in front of camera');
          noFaceCountRef.current = 0;
        }
        lastFacePositionRef.current = null;
        return;
      }

      // Reset no-face counter when face is found
      noFaceCountRef.current = 0;

      // Multiple faces detected
      if (faces.length > 1) {
        addViolation('multiple_faces', 'Multiple faces detected - only one person allowed');
        return;
      }

      // Single face detected - analyze position
      const face = faces[0];
      const box = face.box;
      const faceCenterX = box.xMin + box.width / 2;
      const faceCenterY = box.yMin + box.height / 2;

      // Check if face is centered (within middle 60% of frame)
      const leftBound = canvas.width * 0.2;
      const rightBound = canvas.width * 0.8;
      const topBound = canvas.height * 0.15;
      const bottomBound = canvas.height * 0.85;

      const isInFrame = faceCenterX > leftBound && 
                        faceCenterX < rightBound &&
                        faceCenterY > topBound &&
                        faceCenterY < bottomBound;

      if (!isInFrame) {
        lookAwayCountRef.current++;
        console.log(`Face out of center. Count: ${lookAwayCountRef.current}`);
        if (lookAwayCountRef.current >= 3) {
          addViolation('looking_away', 'Keep your face centered in the camera');
          lookAwayCountRef.current = 0;
        }
      } else {
        lookAwayCountRef.current = Math.max(0, lookAwayCountRef.current - 1);
      }

      // Check for rapid/suspicious movement
      if (lastFacePositionRef.current) {
        const dx = Math.abs(faceCenterX - lastFacePositionRef.current.x);
        const dy = Math.abs(faceCenterY - lastFacePositionRef.current.y);
        const movement = Math.sqrt(dx * dx + dy * dy);
        
        // If movement is more than 25% of frame width, it's suspicious
        if (movement > canvas.width * 0.25) {
          console.log('Suspicious movement detected:', movement);
          addViolation('suspicious_movement', 'Excessive movement detected');
        }
      }

      lastFacePositionRef.current = { x: faceCenterX, y: faceCenterY };

    } catch (error) {
      console.error('Face detection error:', error);
    }
  }, [enabled, addViolation, isFrameDark]);

  // Real noise detection using Web Audio API
  const checkNoiseLevel = useCallback(() => {
    if (!analyserRef.current || !enabled) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    // Calculate RMS (root mean square) for more accurate volume
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sum / bufferLength);
    const normalizedLevel = rms / 255;

    if (normalizedLevel > NOISE_THRESHOLD) {
      noiseViolationCountRef.current++;
      console.log(`Noise level: ${normalizedLevel.toFixed(3)}, count: ${noiseViolationCountRef.current}`);
      
      if (noiseViolationCountRef.current >= 8) { // ~4 seconds of continuous noise
        addViolation('noise_detected', 'Excessive background noise or talking detected');
        noiseViolationCountRef.current = 0;
      }
    } else {
      noiseViolationCountRef.current = Math.max(0, noiseViolationCountRef.current - 1);
    }
  }, [enabled, addViolation]);

  // Start monitoring
  const startMonitoring = useCallback(async () => {
    if (isInitializedRef.current) return true;

    // Initialize face detection model first
    const detector = await initializeFaceDetection();
    if (!detector) return false;

    // Initialize camera and mic
    const stream = await initializeMedia();
    if (!stream) return false;

    isInitializedRef.current = true;

    // Wait for video to be ready, then start detection
    setTimeout(() => {
      console.log('Starting proctoring intervals...');
      
      // Start face detection interval
      faceCheckIntervalRef.current = setInterval(() => {
        detectFaces();
      }, FACE_CHECK_INTERVAL);
      
      // Start noise detection interval
      noiseCheckIntervalRef.current = setInterval(() => {
        checkNoiseLevel();
      }, NOISE_CHECK_INTERVAL);
    }, 2000);

    return true;
  }, [initializeFaceDetection, initializeMedia, detectFaces, checkNoiseLevel]);

  // Stop monitoring
  const stopMonitoring = useCallback(() => {
    if (faceCheckIntervalRef.current) {
      clearInterval(faceCheckIntervalRef.current);
      faceCheckIntervalRef.current = null;
    }
    
    if (noiseCheckIntervalRef.current) {
      clearInterval(noiseCheckIntervalRef.current);
      noiseCheckIntervalRef.current = null;
    }

    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(track => track.stop());
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    if (faceDetectorRef.current) {
      faceDetectorRef.current = null;
    }

    isInitializedRef.current = false;

    setState(prev => ({
      ...prev,
      isCameraReady: false,
      isMicReady: false,
      cameraStream: null,
      isModelLoading: true,
    }));
  }, [state.cameraStream]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, []);

  // Set video ref for face detection
  const setVideoElement = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
  }, []);

  // Set canvas ref for face detection
  const setCanvasElement = useCallback((element: HTMLCanvasElement | null) => {
    canvasRef.current = element;
  }, []);

  return {
    ...state,
    startMonitoring,
    stopMonitoring,
    setVideoElement,
    setCanvasElement,
    maxViolations: MAX_VIOLATIONS,
  };
};