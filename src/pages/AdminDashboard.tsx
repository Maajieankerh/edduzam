import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookOpen, Users, FileText, TrendingUp, Home, LogOut, Upload, GraduationCap, Settings } from "lucide-react";
import QuizUploadForm from "@/components/admin/QuizUploadForm";
import MaterialUploadForm from "@/components/admin/MaterialUploadForm";
import MaterialManagement from "@/components/admin/MaterialManagement";
import StudentManagement from "@/components/admin/StudentManagement";
import BulkQuizUpload from "@/components/admin/BulkQuizUpload";
import QuestionManagement from "@/components/admin/QuestionManagement";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalQuestions: 0,
    totalMaterials: 0,
    avgCompletion: 0
  });
  const [lgaStats, setLgaStats] = useState<any[]>([]);
  const [subjectStats, setSubjectStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    try {
      // Count total students (users with student role)
      const { count: studentCount } = await supabase
        .from('user_roles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'student');

      // Count total questions
      const { count: questionCount } = await supabase
        .from('quiz_questions')
        .select('*', { count: 'exact', head: true });

      // Count total study materials
      const { count: materialCount } = await supabase
        .from('study_materials')
        .select('*', { count: 'exact', head: true });

      // Get LGA statistics
      const { data: profiles } = await supabase
        .from('profiles')
        .select('lga');

      // Group by LGA
      const lgaCounts: Record<string, number> = {};
      profiles?.forEach(p => {
        lgaCounts[p.lga] = (lgaCounts[p.lga] || 0) + 1;
      });

      const lgaStatsData = Object.entries(lgaCounts)
        .map(([lga, count]) => ({ lga, students: count }))
        .sort((a, b) => b.students - a.students)
        .slice(0, 10);

      setLgaStats(lgaStatsData);

      // Get subject performance stats
      const { data: attempts } = await supabase
        .from('quiz_attempts')
        .select('subject, score, total_questions');

      const subjectPerf: Record<string, { total: number; count: number }> = {};
      attempts?.forEach(att => {
        if (!subjectPerf[att.subject]) {
          subjectPerf[att.subject] = { total: 0, count: 0 };
        }
        subjectPerf[att.subject].total += (att.score / att.total_questions) * 100;
        subjectPerf[att.subject].count += 1;
      });

      const subjectStatsData = Object.entries(subjectPerf)
        .map(([subject, data]) => ({
          subject,
          avgScore: Math.round(data.total / data.count)
        }))
        .sort((a, b) => b.avgScore - a.avgScore)
        .slice(0, 5);

      setSubjectStats(subjectStatsData);

      setStats({
        totalStudents: studentCount || 0,
        totalQuestions: questionCount || 0,
        totalMaterials: materialCount || 0,
        avgCompletion: attempts && attempts.length > 0 
          ? Math.round(attempts.reduce((acc, curr) => 
              acc + (curr.score / curr.total_questions * 100), 0
            ) / attempts.length)
          : 0
      });

    } catch (error) {
      console.error('Error loading admin data:', error);
      toast({
        title: "Error",
        description: "Failed to load dashboard data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged out successfully" });
    navigate("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  const statCards = [
    { label: "Total Students", value: stats.totalStudents, icon: Users, color: "text-primary" },
    { label: "Quiz Questions", value: stats.totalQuestions, icon: FileText, color: "text-accent" },
    { label: "Study Materials", value: stats.totalMaterials, icon: BookOpen, color: "text-chart-2" },
    { label: "Avg. Score", value: `${stats.avgCompletion}%`, icon: TrendingUp, color: "text-success" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">EduZam</h1>
              <p className="text-xs text-muted-foreground">Admin Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/generate-questions")}>
              <GraduationCap className="w-4 h-4 mr-2" />
              Generate Questions
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/subjects")}>
              <Settings className="w-4 h-4 mr-2" />
              Subjects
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
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <Icon className={`w-5 h-5 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{stat.value}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Main Content */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="questions">Questions</TabsTrigger>
            <TabsTrigger value="quiz">Quiz Upload</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Upload</TabsTrigger>
            <TabsTrigger value="materials">Materials</TabsTrigger>
            <TabsTrigger value="students">Students</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Students by LGA</CardTitle>
                  <CardDescription>Top 10 LGAs by student count</CardDescription>
                </CardHeader>
                <CardContent>
                  {lgaStats.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No student data available yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {lgaStats.map((stat) => (
                        <div key={stat.lga} className="flex items-center justify-between p-3 border rounded-lg">
                          <span className="font-medium">{stat.lga}</span>
                          <span className="text-sm text-muted-foreground">
                            {stat.students} {stat.students === 1 ? 'student' : 'students'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Subject Performance</CardTitle>
                  <CardDescription>Top 5 subjects by average score</CardDescription>
                </CardHeader>
                <CardContent>
                  {subjectStats.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No performance data available yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {subjectStats.map((item) => (
                        <div key={item.subject} className="flex justify-between items-center p-3 border rounded-lg">
                          <span className="font-medium">{item.subject}</span>
                          <span className="font-bold text-primary">{item.avgScore}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Questions Management Tab */}
          <TabsContent value="questions">
            <QuestionManagement />
          </TabsContent>

          {/* Quiz Upload Tab */}
          <TabsContent value="quiz">
            <QuizUploadForm />
          </TabsContent>

          {/* Bulk Upload Tab */}
          <TabsContent value="bulk">
            <BulkQuizUpload />
          </TabsContent>

          {/* Materials Tab */}
          <TabsContent value="materials">
            <div className="space-y-6">
              <MaterialUploadForm />
              <MaterialManagement />
            </div>
          </TabsContent>

          {/* Students Tab */}
          <TabsContent value="students">
            <StudentManagement />
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Quiz Completion Stats</CardTitle>
                  <CardDescription>Overall statistics across all quizzes</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Total Quizzes Taken:</span>
                      <span className="font-bold">{stats.totalQuestions > 0 ? 'Available' : 'None'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Average Score:</span>
                      <span className="font-bold text-primary">{stats.avgCompletion}%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Subject Performance</CardTitle>
                  <CardDescription>Average scores by subject</CardDescription>
                </CardHeader>
                <CardContent>
                  {subjectStats.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No performance data available yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {subjectStats.map((item) => (
                        <div key={item.subject} className="flex justify-between items-center p-3 border rounded-lg">
                          <span className="font-medium">{item.subject}</span>
                          <span className="font-bold text-primary">{item.avgScore}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
