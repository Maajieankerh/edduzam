import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Trophy, TrendingUp, Users, Clock, Award } from "lucide-react";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";

const Index = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: BookOpen,
      title: "Comprehensive Study Materials",
      description: "Access notes and resources for WAEC, NECO, JAMB, and Diploma exams"
    },
    {
      icon: Clock,
      title: "Timed Practice Quizzes",
      description: "Auto-marked quizzes with real exam conditions and instant feedback"
    },
    {
      icon: TrendingUp,
      title: "Track Your Progress",
      description: "Visual analytics showing your improvement across all subjects"
    },
    {
      icon: Trophy,
      title: "LGA Leaderboards",
      description: "Compete with students from your Local Government Area"
    },
    {
      icon: Users,
      title: "Bilingual Support",
      description: "Study in English or Hausa - choose what works best for you"
    },
    {
      icon: Award,
      title: "Weekly Challenges",
      description: "Test your knowledge and win recognition on the leaderboard"
    }
  ];

  const examTypes = [
    { name: "WAEC", subjects: "15+ Subjects" },
    { name: "NECO", subjects: "15+ Subjects" },
    { name: "JAMB", subjects: "4 Subject Groups" },
    { name: "Diploma", subjects: "Various Programs" }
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
              <p className="text-xs text-muted-foreground">Zamfara Learning Hub</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate("/auth")}>
              Login
            </Button>
            <Button onClick={() => navigate("/auth?mode=signup")}>
              Get Started
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-accent/5 to-background" />
        <div className="container mx-auto px-4 py-20 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-block px-4 py-2 bg-success/10 text-success rounded-full text-sm font-medium mb-6">
              For Zamfara Students Only
            </div>
            <h2 className="text-4xl md:text-6xl font-bold text-foreground mb-6">
              Excel in Your Exams with{" "}
              <span className="text-primary">EduZam</span>
            </h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              The complete learning platform for WAEC, NECO, JAMB, and Diploma preparation.
              Study smart, track progress, and compete with peers across Zamfara.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" onClick={() => navigate("/auth?mode=signup")} className="text-lg px-8">
                Start Learning Free
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate("/auth")} className="text-lg px-8">
                Sign In
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Exam Types */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <h3 className="text-3xl font-bold text-center mb-12 text-foreground">
            Prepare for All Major Exams
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {examTypes.map((exam) => (
              <Card key={exam.name} className="border-2 hover:border-primary transition-colors">
                <CardHeader>
                  <CardTitle className="text-2xl">{exam.name}</CardTitle>
                  <CardDescription>{exam.subjects}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full">
                    View Materials
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <h3 className="text-3xl font-bold text-center mb-4 text-foreground">
            Everything You Need to Succeed
          </h3>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Comprehensive tools and resources designed specifically for Zamfara students
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="border-2 hover:shadow-lg transition-all">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                    <CardDescription className="text-base">
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-3xl md:text-4xl font-bold mb-6">
            Ready to Boost Your Exam Performance?
          </h3>
          <p className="text-lg mb-8 opacity-90 max-w-2xl mx-auto">
            Join hundreds of Zamfara students who are already improving their grades with EduZam
          </p>
          <Button 
            size="lg" 
            variant="secondary" 
            onClick={() => navigate("/auth?mode=signup")}
            className="text-lg px-8"
          >
            Create Your Free Account
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 bg-card">
        <div className="container mx-auto px-4">
          <div className="flex flex-col items-center gap-4">
            <img src={logo} alt="Government of Zamfara State" className="w-16 h-16 object-contain" />
            <p className="text-muted-foreground text-center">
              © 2025 EduZam. Empowering Zamfara Students.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
