import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Trophy, TrendingUp, FileText, Home, LogOut, Eye, Filter, X, Maximize2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import logo from "@/assets/logo.png";

type ExamType = "WAEC" | "NECO" | "JAMB" | "Diploma";

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState({ total: 0, avgScore: 0 });
  const [recentAttempts, setRecentAttempts] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [studyMaterials, setStudyMaterials] = useState<any[]>([]);
  const [subjectCounts, setSubjectCounts] = useState<Record<ExamType, number>>({
    WAEC: 0,
    NECO: 0,
    JAMB: 0,
    Diploma: 0
  });
  const [selectedExamType, setSelectedExamType] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingMaterial, setViewingMaterial] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Load profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setProfile(profileData);

      // Load quiz attempts
      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('*')
        .eq('user_id', user.id)
        .order('completed_at', { ascending: false })
        .limit(5);
      setRecentAttempts(attempts || []);

      // Calculate stats
      if (attempts && attempts.length > 0) {
        const avgScore = attempts.reduce((acc, curr) => 
          acc + (curr.score / curr.total_questions * 100), 0
        ) / attempts.length;
        setStats({ total: attempts.length, avgScore: Math.round(avgScore) });
      }

      // Load leaderboard
      const { data: leaderboardData } = await supabase
        .from('leaderboard')
        .select('*')
        .order('total_score', { ascending: false })
        .limit(10);
      setLeaderboard(leaderboardData || []);

      // Count available subjects by exam type
      const examTypes: ExamType[] = ['WAEC', 'NECO', 'JAMB', 'Diploma'];
      const counts: Record<ExamType, number> = { WAEC: 0, NECO: 0, JAMB: 0, Diploma: 0 };
      
      for (const examType of examTypes) {
        const { count } = await supabase
          .from('quiz_questions')
          .select('subject', { count: 'exact', head: true })
          .eq('exam_type', examType);
        counts[examType] = count || 0;
      }
      setSubjectCounts(counts);

      // Load study materials
      const { data: materialsData } = await supabase
        .from('study_materials')
        .select('*')
        .order('created_at', { ascending: false });
      setStudyMaterials(materialsData || []);

      // Get unique subjects from materials
      if (materialsData) {
        const subjects = [...new Set(materialsData.map(m => m.subject))].sort();
        setAvailableSubjects(subjects);
      }

    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged out successfully" });
    navigate("/");
  };

  const handleStartQuiz = (examType: ExamType) => {
    navigate(`/quiz/${examType.toLowerCase()}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const examCategories = [
    { name: "WAEC" as ExamType, color: "bg-chart-1", subjects: subjectCounts.WAEC },
    { name: "NECO" as ExamType, color: "bg-chart-2", subjects: subjectCounts.NECO },
    { name: "JAMB" as ExamType, color: "bg-chart-3", subjects: subjectCounts.JAMB },
    { name: "Diploma" as ExamType, color: "bg-chart-4", subjects: subjectCounts.Diploma },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Government of Zamfara State" className="w-12 h-12 object-contain" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">EduZam</h1>
              <p className="text-xs text-muted-foreground">Student Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {profile && <Badge variant="secondary">{profile.lga}</Badge>}
            <Button variant="outline" size="sm" onClick={() => navigate("/quiz-history")}>
              <Trophy className="w-4 h-4 mr-2" />
              History
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/")}>
              <Home className="w-4 h-4 mr-2" />
              Home
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Welcome Banner */}
        <Card className="mb-8 border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-3xl mb-2">
                  Welcome back, {profile?.full_name || 'Student'}! 👋
                </CardTitle>
                <CardDescription className="text-base">
                  You're doing great! Keep up the momentum and achieve your goals.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Main Content Tabs */}
        <Tabs defaultValue="quizzes" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="quizzes">Quizzes</TabsTrigger>
            <TabsTrigger value="materials">Study Materials</TabsTrigger>
            <TabsTrigger value="progress">My Progress</TabsTrigger>
            <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
          </TabsList>

          {/* Quizzes Tab */}
          <TabsContent value="quizzes" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-4 text-foreground">Exam Categories</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {examCategories.map((exam) => (
                  <Card key={exam.name} className="border-2 hover:border-primary transition-all hover:shadow-lg">
                    <CardHeader>
                      <div className={`w-12 h-12 ${exam.color} rounded-lg flex items-center justify-center mb-2`}>
                        <FileText className="w-6 h-6 text-white" />
                      </div>
                      <CardTitle className="text-xl">{exam.name}</CardTitle>
                      <CardDescription>
                        {exam.subjects} Questions Available
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button 
                        className="w-full" 
                        onClick={() => handleStartQuiz(exam.name)}
                        disabled={exam.subjects === 0}
                      >
                        {exam.subjects === 0 ? "No Questions Yet" : "Start Quiz"}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Study Materials Tab */}
          <TabsContent value="materials" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Study Materials
                </CardTitle>
                <CardDescription>Access study materials uploaded by your teachers</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-4 p-4 bg-muted/30 rounded-lg">
                  <div className="flex-1 space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <Filter className="w-4 h-4" />
                      Exam Type
                    </label>
                    <Select value={selectedExamType} onValueChange={setSelectedExamType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Exam Types</SelectItem>
                        <SelectItem value="WAEC">WAEC</SelectItem>
                        <SelectItem value="NECO">NECO</SelectItem>
                        <SelectItem value="JAMB">JAMB</SelectItem>
                        <SelectItem value="Diploma">Diploma</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex-1 space-y-2">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      Subject
                    </label>
                    <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Subjects</SelectItem>
                        {availableSubjects.map((subject) => (
                          <SelectItem key={subject} value={subject}>
                            {subject}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Materials List */}
                {studyMaterials.length === 0 ? (
                  <p className="text-center text-muted-foreground py-12">
                    No study materials available yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {studyMaterials
                      .filter(material => 
                        (selectedExamType === "all" || material.exam_type === selectedExamType) &&
                        (selectedSubject === "all" || material.subject === selectedSubject)
                      )
                      .map((material) => (
                        <div key={material.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-2 rounded-lg hover:border-primary transition-all hover:shadow-md">
                          <div className="flex items-start gap-3 flex-1">
                            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                              <FileText className="w-5 h-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-foreground">{material.title}</p>
                              <div className="flex flex-wrap gap-2 mt-1">
                                <Badge variant="secondary" className="text-xs">
                                  {material.subject}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {material.exam_type}
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {material.content_type}
                                </Badge>
                              </div>
                              {material.description && (
                                <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                                  {material.description}
                                </p>
                              )}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            onClick={() => setViewingMaterial(material)}
                            className="w-full sm:w-auto"
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View
                          </Button>
                        </div>
                      ))}
                    {studyMaterials.filter(material => 
                      (selectedExamType === "all" || material.exam_type === selectedExamType) &&
                      (selectedSubject === "all" || material.subject === selectedSubject)
                    ).length === 0 && (
                      <p className="text-center text-muted-foreground py-12">
                        No materials found for the selected filters.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Progress Tab */}
          <TabsContent value="progress" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Recent Quiz Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recentAttempts.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No quiz attempts yet. Start your first quiz to see your progress!
                  </p>
                ) : (
                  <div className="space-y-4">
                    {recentAttempts.map((attempt) => {
                      const percentage = Math.round((attempt.score / attempt.total_questions) * 100);
                      return (
                        <div key={attempt.id} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{attempt.subject}</p>
                              <p className="text-sm text-muted-foreground">{attempt.exam_type}</p>
                            </div>
                            <Badge variant={percentage >= 80 ? "default" : "secondary"}>
                              {percentage}%
                            </Badge>
                          </div>
                          <Progress value={percentage} className="h-2" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm text-muted-foreground">Total Quizzes</CardTitle>
                  <div className="text-3xl font-bold text-primary">{stats.total}</div>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm text-muted-foreground">Average Score</CardTitle>
                  <div className="text-3xl font-bold text-success">
                    {stats.avgScore > 0 ? `${stats.avgScore}%` : 'N/A'}
                  </div>
                </CardHeader>
              </Card>
            </div>
          </TabsContent>

          {/* Leaderboard Tab */}
          <TabsContent value="leaderboard">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-warning" />
                  Leaderboard
                </CardTitle>
                <CardDescription>
                  Top performers across all Local Government Areas
                </CardDescription>
              </CardHeader>
              <CardContent>
                {leaderboard.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No leaderboard data yet. Complete quizzes to appear on the leaderboard!
                  </p>
                ) : (
                  <div className="space-y-4">
                    {leaderboard.map((entry, index) => (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                          entry.id === profile?.id
                            ? "border-primary bg-primary/5"
                            : "border-border"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                            index === 0 ? "bg-warning text-warning-foreground" :
                            index === 1 ? "bg-muted" :
                            index === 2 ? "bg-accent/30" :
                            "bg-muted"
                          }`}>
                            {index === 0 ? "🥇" :
                             index === 1 ? "🥈" :
                             index === 2 ? "🥉" :
                             `#${index + 1}`}
                          </div>
                          <div>
                            <p className="font-medium">{entry.full_name}</p>
                            <p className="text-sm text-muted-foreground">{entry.lga}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-primary">{entry.total_score || 0}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.avg_percentage ? `${entry.avg_percentage}% avg` : 'N/A'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Material Viewer Dialog */}
      <Dialog open={!!viewingMaterial} onOpenChange={() => { setViewingMaterial(null); setIsFullscreen(false); }}>
        <DialogContent className={isFullscreen ? "max-w-none w-screen h-screen m-0 rounded-none" : "max-w-6xl h-[90vh] flex flex-col p-0"}>
          <DialogHeader className="px-6 py-4 border-b flex-shrink-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <DialogTitle className="text-xl">{viewingMaterial?.title}</DialogTitle>
                <div className="flex gap-2 mt-2">
                  <Badge variant="secondary">{viewingMaterial?.subject}</Badge>
                  <Badge variant="outline">{viewingMaterial?.exam_type}</Badge>
                </div>
                {viewingMaterial?.description && (
                  <p className="text-sm text-muted-foreground mt-2">{viewingMaterial.description}</p>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                >
                  <Maximize2 className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => { setViewingMaterial(null); setIsFullscreen(false); }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-hidden">
            {viewingMaterial?.file_url && (
              <iframe
                src={viewingMaterial.file_url}
                className="w-full h-full border-0"
                title={viewingMaterial.title}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Dashboard;
