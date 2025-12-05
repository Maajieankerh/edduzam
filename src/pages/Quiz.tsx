import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle, XCircle, BookOpen, ArrowLeft } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProctoring } from "@/hooks/useProctoring";
import { CameraPreview } from "@/components/quiz/CameraPreview";
import { ProctoringSetup } from "@/components/quiz/ProctoringSetup";

type Question = {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  subject: string;
  program?: string;
};

const Quiz = () => {
  const { examType } = useParams<{ examType: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [availablePrograms, setAvailablePrograms] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedProgram, setSelectedProgram] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [quizStarted, setQuizStarted] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [score, setScore] = useState(0);
  const [startTime, setStartTime] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState(3600); // 60 minutes in seconds
  const [showProctoringSetup, setShowProctoringSetup] = useState(false);
  const [proctoringEnabled, setProctoringEnabled] = useState(false);
  const [autoSubmitTriggered, setAutoSubmitTriggered] = useState(false);

  // Proctoring auto-submit callback
  const handleProctoringAutoSubmit = useCallback(() => {
    if (quizStarted && !quizCompleted) {
      setAutoSubmitTriggered(true);
    }
  }, [quizStarted, quizCompleted]);

  const proctoring = useProctoring(handleProctoringAutoSubmit, proctoringEnabled);

  useEffect(() => {
    loadAvailableSubjects();
  }, [examType]);

  // Timer countdown
  useEffect(() => {
    if (!quizStarted || quizCompleted) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [quizStarted, quizCompleted]);

  const loadAvailableSubjects = async () => {
    try {
      let normalizedExamType: "WAEC" | "NECO" | "JAMB" | "Diploma";
      if (examType === 'diploma') {
        normalizedExamType = 'Diploma';
      } else {
        normalizedExamType = examType?.toUpperCase() as "WAEC" | "NECO" | "JAMB";
      }
      
      // For diploma, load programs from diploma_programs table
      if (normalizedExamType === 'Diploma') {
        const { data, error } = await supabase
          .from('diploma_programs')
          .select('name')
          .order('name');

        if (error) throw error;

        if (!data || data.length === 0) {
          toast({
            title: "No Programmes Available",
            description: "There are no diploma programmes configured yet.",
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }

        const programs = data.map(p => p.name);
        setAvailablePrograms(programs);
      } else {
        const { data, error } = await supabase
          .from('quiz_questions')
          .select('subject')
          .eq('exam_type', normalizedExamType);

        if (error) throw error;

        if (!data || data.length === 0) {
          toast({
            title: "No Questions Available",
            description: "There are no quiz questions for this exam type yet.",
            variant: "destructive"
          });
          navigate("/dashboard");
          return;
        }

        const subjects = [...new Set(data.map(q => q.subject))].sort();
        setAvailableSubjects(subjects);
      }
    } catch (error) {
      console.error('Error loading subjects:', error);
      toast({
        title: "Error",
        description: "Failed to load available subjects",
        variant: "destructive"
      });
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const initiateQuizStart = () => {
    const isDiploma = examType === 'diploma';
    const selectedValue = isDiploma ? selectedProgram : selectedSubject;
    
    if (!selectedValue) {
      toast({
        title: isDiploma ? "Select a Programme" : "Select a Subject",
        description: `Please select a ${isDiploma ? 'programme' : 'subject'} to start the quiz`,
        variant: "destructive"
      });
      return;
    }

    // Check for year selection (only for WAEC, NECO, JAMB)
    if (!isDiploma && !selectedYear) {
      toast({
        title: "Select an Examination Year",
        description: "Please select the examination year to start the quiz",
        variant: "destructive"
      });
      return;
    }

    // Show proctoring setup first
    setShowProctoringSetup(true);
  };

  const handleProctoringReady = async () => {
    setShowProctoringSetup(false);
    
    // Start proctoring monitoring
    const success = await proctoring.startMonitoring();
    if (!success) {
      toast({
        title: "Proctoring Setup Failed",
        description: "Could not start camera/microphone monitoring. Please try again.",
        variant: "destructive"
      });
      return;
    }
    
    setProctoringEnabled(true);
    await startQuiz();
  };

  const handleProctoringCancel = () => {
    setShowProctoringSetup(false);
  };

  const startQuiz = async () => {
    setLoading(true);
    try {
      let normalizedExamType: "WAEC" | "NECO" | "JAMB" | "Diploma";
      if (examType === 'diploma') {
        normalizedExamType = 'Diploma';
      } else {
        normalizedExamType = examType?.toUpperCase() as "WAEC" | "NECO" | "JAMB";
      }
      
      // Build query based on exam type
      let query = supabase
        .from('quiz_questions')
        .select('*')
        .eq('exam_type', normalizedExamType)
        .limit(60);
      
      if (normalizedExamType === 'Diploma') {
        query = query.eq('program', selectedProgram);
      } else {
        query = query
          .eq('subject', selectedSubject)
          .eq('exam_year', parseInt(selectedYear));
      }

      const { data, error } = await query;

      if (error) throw error;

      if (!data || data.length === 0) {
        const isDiplomaExam = examType === 'diploma';
        toast({
          title: "No Questions Available",
          description: `There are no questions for this ${isDiplomaExam ? 'programme' : 'subject'} yet.`,
          variant: "destructive"
        });
        return;
      }

      const shuffled = [...data].sort(() => Math.random() - 0.5);
      setQuestions(shuffled);
      setStartTime(Date.now());
      setTimeLeft(3600); // Reset timer to 60 minutes
      setQuizStarted(true);
    } catch (error) {
      console.error('Error loading quiz:', error);
      toast({
        title: "Error",
        description: "Failed to load quiz questions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerSelect = (answer: string) => {
    setSelectedAnswers({
      ...selectedAnswers,
      [currentQuestionIndex]: answer
    });
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleSubmit = async () => {
    // Calculate score
    let correctCount = 0;
    questions.forEach((q, index) => {
      if (selectedAnswers[index] === q.correct_answer) {
        correctCount++;
      }
    });
    setScore(correctCount);

    // Save to database
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const timeTaken = Math.floor((Date.now() - startTime) / 1000);
      let normalizedExamType: "WAEC" | "NECO" | "JAMB" | "Diploma";
      if (examType === 'diploma') {
        normalizedExamType = 'Diploma';
      } else {
        normalizedExamType = examType?.toUpperCase() as "WAEC" | "NECO" | "JAMB";
      }

      const isDiploma = examType === 'diploma';
      await supabase.from('quiz_attempts').insert([{
        user_id: user.id,
        exam_type: normalizedExamType,
        subject: isDiploma ? selectedProgram : selectedSubject,
        score: correctCount,
        total_questions: questions.length,
        time_taken: timeTaken,
        exam_year: isDiploma ? null : parseInt(selectedYear)
      }]);

      toast({
        title: "Quiz Completed!",
        description: `You scored ${correctCount} out of ${questions.length}`
      });
    } catch (error) {
      console.error('Error saving quiz:', error);
    }

    setQuizCompleted(true);
    
    // Stop proctoring when quiz completes
    proctoring.stopMonitoring();
    setProctoringEnabled(false);
  };

  // Handle auto-submit from proctoring violations
  useEffect(() => {
    if (autoSubmitTriggered && quizStarted && !quizCompleted) {
      handleSubmit();
    }
  }, [autoSubmitTriggered]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Subject Selection Screen
  if (!quizStarted) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="max-w-2xl mx-auto py-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard")}
            className="mb-6"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>

          <Card className="border-2">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-primary" />
              </div>
              <CardTitle className="text-3xl">
                {examType?.toUpperCase()} Quiz
              </CardTitle>
              <CardDescription className="text-base">
                Select a subject to begin your quiz
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="subject" className="text-base">
                {examType === 'diploma' ? 'Programme' : 'Subject'}
              </Label>
              <Select 
                value={examType === 'diploma' ? selectedProgram : selectedSubject} 
                onValueChange={examType === 'diploma' ? setSelectedProgram : setSelectedSubject}
              >
                <SelectTrigger id="subject" className="h-12 text-base">
                  <SelectValue placeholder={`Choose a ${examType === 'diploma' ? 'programme' : 'subject'}...`} />
                </SelectTrigger>
                <SelectContent>
                  {examType === 'diploma' 
                    ? availablePrograms.map((program) => (
                        <SelectItem key={program} value={program} className="text-base">
                          {program}
                        </SelectItem>
                      ))
                    : availableSubjects.map((subject) => (
                        <SelectItem key={subject} value={subject} className="text-base">
                          {subject}
                        </SelectItem>
                      ))
                  }
                </SelectContent>
              </Select>
            </div>

            {/* Year Selection for WAEC, NECO, JAMB only */}
            {examType !== 'diploma' && (
              <div className="space-y-2">
                <Label htmlFor="year" className="text-base">
                  Examination Year
                </Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger id="year" className="h-12 text-base">
                    <SelectValue placeholder="Choose examination year..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2024" className="text-base">2024</SelectItem>
                    <SelectItem value="2023" className="text-base">2023</SelectItem>
                    <SelectItem value="2022" className="text-base">2022</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

              <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                <h4 className="font-semibold text-sm">Quiz Information:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• 60 questions per quiz</li>
                  <li>• 60 minutes time limit</li>
                  <li>• Questions are randomly selected</li>
                  <li>• Your score will be saved automatically</li>
                  <li>• You can retake the quiz anytime</li>
                </ul>
              </div>

              <Button
                onClick={initiateQuizStart}
                className="w-full h-12 text-base"
                disabled={examType === 'diploma' ? !selectedProgram : (!selectedSubject || !selectedYear)}
              >
                Start Quiz
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Proctoring Setup Modal */}
        {showProctoringSetup && (
          <ProctoringSetup
            onReady={handleProctoringReady}
            onCancel={handleProctoringCancel}
          />
        )}
      </div>
    );
  }

  if (quizCompleted) {
    const percentage = Math.round((score / questions.length) * 100);
    
    // Determine motivational message based on score
    let motivationalMessage = "";
    if (percentage >= 80) {
      motivationalMessage = "Excellent work! You're very close to mastery. Keep pushing—success is yours!";
    } else if (percentage >= 50) {
      motivationalMessage = "Good job! You're improving. Review your mistakes and try again—you've got this!";
    } else {
      motivationalMessage = "Don't give up! Learning takes practice. Revisit the questions and try again. You can do better!";
    }
    
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-2xl w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4">
              {percentage >= 70 ? (
                <CheckCircle className="w-20 h-20 text-success" />
              ) : (
                <XCircle className="w-20 h-20 text-destructive" />
              )}
            </div>
            <CardTitle className="text-3xl">Quiz Complete!</CardTitle>
            <CardDescription className="text-lg">
              {examType?.toUpperCase()} Exam
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center">
              <div className="text-6xl font-bold text-primary mb-2">
                {score}/{questions.length}
              </div>
              <div className="text-2xl text-muted-foreground">
                {percentage}% Correct
              </div>
            </div>
            <Progress value={percentage} className="h-4" />
            
            {/* Motivational Message */}
            <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 text-center">
              <p className="text-lg font-medium text-foreground">
                {motivationalMessage}
              </p>
            </div>
            <div className="flex gap-4">
              <Button onClick={() => navigate("/dashboard")} className="flex-1">
                Back to Dashboard
              </Button>
              <Button onClick={() => window.location.reload()} variant="outline" className="flex-1">
                Retake Quiz
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeWarning = timeLeft < 300; // Warning when less than 5 minutes
  const answeredCount = Object.keys(selectedAnswers).length;
  const remainingCount = questions.length - answeredCount;

  return (
    <div className="min-h-screen bg-background p-4">
      {/* Camera Preview - Floating */}
      {proctoringEnabled && (
        <CameraPreview
          stream={proctoring.cameraStream}
          isReady={proctoring.isCameraReady}
          isModelLoading={proctoring.isModelLoading}
          violations={proctoring.totalViolations}
          maxViolations={proctoring.maxViolations}
          warningMessage={proctoring.warningMessage}
          onVideoRef={proctoring.setVideoElement}
          onCanvasRef={proctoring.setCanvasElement}
        />
      )}

      <div className="max-w-6xl mx-auto py-8">
        <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
          <Badge variant="secondary" className="text-lg px-4 py-2">
            {examType?.toUpperCase()} Quiz - {examType === 'diploma' ? selectedProgram : selectedSubject}
          </Badge>
          <div className="flex items-center gap-4 flex-wrap">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${timeWarning ? 'bg-destructive/10 text-destructive' : 'bg-muted'}`}>
              <Clock className="w-5 h-5" />
              <span className="font-semibold">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 text-primary">
              <CheckCircle className="w-4 h-4" />
              <span className="font-medium text-sm">{answeredCount}/{questions.length} answered</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted text-muted-foreground">
              <span className="font-medium text-sm">{remainingCount} remaining</span>
            </div>
          </div>
        </div>

        <Progress value={progress} className="mb-6" />

        {/* Question Navigation Panel */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold mb-3 text-muted-foreground">Question Navigator</h4>
            <div className="flex flex-wrap gap-2">
              {questions.map((_, index) => {
                const isAnswered = selectedAnswers[index] !== undefined;
                const isCurrent = index === currentQuestionIndex;
                return (
                  <button
                    key={index}
                    onClick={() => setCurrentQuestionIndex(index)}
                    className={`w-9 h-9 rounded-md text-sm font-medium transition-all ${
                      isCurrent
                        ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2'
                        : isAnswered
                        ? 'bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/30'
                        : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                    }`}
                  >
                    {index + 1}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-green-500/20 border border-green-500/30"></div>
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-muted"></div>
                <span>Unanswered</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-primary"></div>
                <span>Current</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">
              {currentQuestion.question}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RadioGroup
              value={selectedAnswers[currentQuestionIndex] || ""}
              onValueChange={handleAnswerSelect}
            >
              {[
                { value: 'A', text: currentQuestion.option_a },
                { value: 'B', text: currentQuestion.option_b },
                { value: 'C', text: currentQuestion.option_c },
                { value: 'D', text: currentQuestion.option_d }
              ].map((option) => (
                <div
                  key={option.value}
                  className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedAnswers[currentQuestionIndex] === option.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <RadioGroupItem value={option.value} id={option.value} />
                  <Label htmlFor={option.value} className="flex-1 cursor-pointer text-base">
                    <span className="font-semibold mr-2">{option.value}.</span>
                    {option.text}
                  </Label>
                </div>
              ))}
            </RadioGroup>

            <div className="flex gap-4 pt-4">
              <Button
                onClick={handlePrevious}
                variant="outline"
                disabled={currentQuestionIndex === 0}
                className="flex-1"
              >
                Previous
              </Button>
              {currentQuestionIndex === questions.length - 1 ? (
                <Button
                  onClick={handleSubmit}
                  disabled={Object.keys(selectedAnswers).length !== questions.length}
                  className="flex-1"
                >
                  Submit Quiz
                </Button>
              ) : (
                <Button
                  onClick={handleNext}
                  className="flex-1"
                >
                  Next
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Quiz;
