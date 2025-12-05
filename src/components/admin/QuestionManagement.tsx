import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Search, Edit, Trash2, RefreshCw } from "lucide-react";
import { z } from "zod";

const questionSchema = z.object({
  question: z.string().trim().min(10, "Question must be at least 10 characters").max(1000, "Question must be less than 1000 characters"),
  option_a: z.string().trim().min(1, "Option A is required").max(500, "Option must be less than 500 characters"),
  option_b: z.string().trim().min(1, "Option B is required").max(500, "Option must be less than 500 characters"),
  option_c: z.string().trim().min(1, "Option C is required").max(500, "Option must be less than 500 characters"),
  option_d: z.string().trim().min(1, "Option D is required").max(500, "Option must be less than 500 characters"),
  correct_answer: z.enum(["A", "B", "C", "D"], { required_error: "Correct answer is required" }),
});

interface Question {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  exam_type: string;
  subject: string;
  program: string | null;
}

const QuestionManagement = () => {
  const { toast } = useToast();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filteredQuestions, setFilteredQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterExamType, setFilterExamType] = useState<string>("all");
  const [filterSubjectProgram, setFilterSubjectProgram] = useState<string>("all");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [programs, setPrograms] = useState<string[]>([]);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  useEffect(() => {
    loadQuestions();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [questions, searchTerm, filterExamType, filterSubjectProgram]);

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('quiz_questions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setQuestions(data || []);

      // Extract unique subjects and programs
      const uniqueSubjects = [...new Set(data?.filter(q => q.subject).map(q => q.subject))];
      const uniquePrograms = [...new Set(data?.filter(q => q.program).map(q => q.program))];
      setSubjects(uniqueSubjects);
      setPrograms(uniquePrograms);
    } catch (error) {
      console.error('Error loading questions:', error);
      toast({
        title: "Error",
        description: "Failed to load questions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = questions;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(q =>
        q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.program?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Exam type filter
    if (filterExamType !== "all") {
      filtered = filtered.filter(q => q.exam_type === filterExamType);
    }

    // Subject/Program filter
    if (filterSubjectProgram !== "all") {
      filtered = filtered.filter(q =>
        q.subject === filterSubjectProgram || q.program === filterSubjectProgram
      );
    }

    setFilteredQuestions(filtered);
  };

  const handleEdit = (question: Question) => {
    setEditingQuestion(question);
    setIsEditDialogOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;

    try {
      const validatedData = questionSchema.parse({
        question: editingQuestion.question,
        option_a: editingQuestion.option_a,
        option_b: editingQuestion.option_b,
        option_c: editingQuestion.option_c,
        option_d: editingQuestion.option_d,
        correct_answer: editingQuestion.correct_answer,
      });

      const { error } = await supabase
        .from('quiz_questions')
        .update(validatedData)
        .eq('id', editingQuestion.id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Question updated successfully",
      });

      setIsEditDialogOpen(false);
      loadQuestions();
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation Error",
          description: error.errors[0].message,
          variant: "destructive"
        });
      } else {
        console.error('Error updating question:', error);
        toast({
          title: "Error",
          description: "Failed to update question",
          variant: "destructive"
        });
      }
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from('quiz_questions')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Question deleted successfully",
      });

      loadQuestions();
    } catch (error) {
      console.error('Error deleting question:', error);
      toast({
        title: "Error",
        description: "Failed to delete question",
        variant: "destructive"
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Question Management</CardTitle>
        <CardDescription>Search, filter, edit, and delete quiz questions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="search">Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="search"
                placeholder="Search questions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="examType">Exam Type</Label>
            <Select value={filterExamType} onValueChange={setFilterExamType}>
              <SelectTrigger id="examType">
                <SelectValue placeholder="All exam types" />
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

          <div className="space-y-2">
            <Label htmlFor="subjectProgram">Subject/Program</Label>
            <Select value={filterSubjectProgram} onValueChange={setFilterSubjectProgram}>
              <SelectTrigger id="subjectProgram">
                <SelectValue placeholder="All subjects/programs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {subjects.map((subject) => (
                  <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                ))}
                {programs.map((program) => (
                  <SelectItem key={program} value={program}>{program}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex justify-between items-center">
          <p className="text-sm text-muted-foreground">
            Showing {filteredQuestions.length} of {questions.length} questions
          </p>
          <Button onClick={loadQuestions} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Questions Table */}
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Question</TableHead>
                <TableHead>Exam Type</TableHead>
                <TableHead>Subject/Program</TableHead>
                <TableHead>Correct Answer</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  </TableCell>
                </TableRow>
              ) : filteredQuestions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No questions found
                  </TableCell>
                </TableRow>
              ) : (
                filteredQuestions.map((question) => (
                  <TableRow key={question.id}>
                    <TableCell className="max-w-md">
                      <p className="truncate">{question.question}</p>
                    </TableCell>
                    <TableCell>{question.exam_type}</TableCell>
                    <TableCell>{question.program || question.subject}</TableCell>
                    <TableCell>{question.correct_answer}</TableCell>
                    <TableCell className="text-right space-x-2">
                      <Dialog open={isEditDialogOpen && editingQuestion?.id === question.id} onOpenChange={(open) => {
                        setIsEditDialogOpen(open);
                        if (!open) setEditingQuestion(null);
                      }}>
                        <DialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(question)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Edit Question</DialogTitle>
                            <DialogDescription>
                              Update the question details below
                            </DialogDescription>
                          </DialogHeader>
                          {editingQuestion && (
                            <form onSubmit={handleUpdate} className="space-y-4">
                              <div className="space-y-2">
                                <Label htmlFor="edit-question">Question</Label>
                                <Textarea
                                  id="edit-question"
                                  value={editingQuestion.question}
                                  onChange={(e) => setEditingQuestion({ ...editingQuestion, question: e.target.value })}
                                  rows={3}
                                  required
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <Label htmlFor="edit-option-a">Option A</Label>
                                  <Input
                                    id="edit-option-a"
                                    value={editingQuestion.option_a}
                                    onChange={(e) => setEditingQuestion({ ...editingQuestion, option_a: e.target.value })}
                                    required
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="edit-option-b">Option B</Label>
                                  <Input
                                    id="edit-option-b"
                                    value={editingQuestion.option_b}
                                    onChange={(e) => setEditingQuestion({ ...editingQuestion, option_b: e.target.value })}
                                    required
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="edit-option-c">Option C</Label>
                                  <Input
                                    id="edit-option-c"
                                    value={editingQuestion.option_c}
                                    onChange={(e) => setEditingQuestion({ ...editingQuestion, option_c: e.target.value })}
                                    required
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="edit-option-d">Option D</Label>
                                  <Input
                                    id="edit-option-d"
                                    value={editingQuestion.option_d}
                                    onChange={(e) => setEditingQuestion({ ...editingQuestion, option_d: e.target.value })}
                                    required
                                  />
                                </div>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="edit-correct-answer">Correct Answer</Label>
                                <Select
                                  value={editingQuestion.correct_answer}
                                  onValueChange={(value) => setEditingQuestion({ ...editingQuestion, correct_answer: value })}
                                >
                                  <SelectTrigger id="edit-correct-answer">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="A">A</SelectItem>
                                    <SelectItem value="B">B</SelectItem>
                                    <SelectItem value="C">C</SelectItem>
                                    <SelectItem value="D">D</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => setIsEditDialogOpen(false)}
                                >
                                  Cancel
                                </Button>
                                <Button type="submit">Update Question</Button>
                              </div>
                            </form>
                          )}
                        </DialogContent>
                      </Dialog>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive" size="sm">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently delete the question.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(question.id)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};

export default QuestionManagement;
