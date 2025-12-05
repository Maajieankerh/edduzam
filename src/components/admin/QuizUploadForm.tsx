import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const quizQuestionSchema = z.object({
  subject: z.string().trim().min(1, "Subject is required").max(100, "Subject must be less than 100 characters"),
  question: z.string().trim().min(10, "Question must be at least 10 characters").max(1000, "Question must be less than 1000 characters"),
  option_a: z.string().trim().min(1, "Option A is required").max(500, "Option must be less than 500 characters"),
  option_b: z.string().trim().min(1, "Option B is required").max(500, "Option must be less than 500 characters"),
  option_c: z.string().trim().min(1, "Option C is required").max(500, "Option must be less than 500 characters"),
  option_d: z.string().trim().min(1, "Option D is required").max(500, "Option must be less than 500 characters"),
  correct_answer: z.enum(["A", "B", "C", "D"], { required_error: "Correct answer is required" }),
  exam_type: z.enum(["WAEC", "NECO", "JAMB", "Diploma"], { required_error: "Exam type is required" })
});

const QuizUploadForm = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [programs, setPrograms] = useState<Array<{ id: string; name: string }>>([]);
  const [formData, setFormData] = useState({
    subject: "",
    question: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_answer: "",
    exam_type: ""
  });

  useEffect(() => {
    if (formData.exam_type && formData.exam_type !== "Diploma") {
      loadSubjects(formData.exam_type as "WAEC" | "NECO" | "JAMB");
    } else if (formData.exam_type === "Diploma") {
      loadDiplomaPrograms();
    }
  }, [formData.exam_type]);

  const loadSubjects = async (examType: "WAEC" | "NECO" | "JAMB") => {
    try {
      const { data, error } = await supabase
        .from('subjects')
        .select('id, name')
        .eq('exam_type', examType)
        .order('name');

      if (error) throw error;
      setSubjects(data || []);
      setFormData(prev => ({ ...prev, subject: "" }));
    } catch (error) {
      console.error('Error loading subjects:', error);
      toast({
        title: "Error",
        description: "Failed to load subjects",
        variant: "destructive"
      });
    }
  };

  const loadDiplomaPrograms = async () => {
    try {
      const { data, error } = await supabase
        .from('diploma_programs')
        .select('id, name')
        .order('name');

      if (error) throw error;
      setPrograms(data || []);
      setFormData(prev => ({ ...prev, subject: "" }));
    } catch (error) {
      console.error('Error loading programs:', error);
      toast({
        title: "Error",
        description: "Failed to load diploma programs",
        variant: "destructive"
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validate form data
      const validatedData = quizQuestionSchema.parse(formData);

      // For diploma, use program column; for others, use subject
      const isDiploma = validatedData.exam_type === 'Diploma';
      const insertData: any = {
        question: validatedData.question,
        option_a: validatedData.option_a,
        option_b: validatedData.option_b,
        option_c: validatedData.option_c,
        option_d: validatedData.option_d,
        correct_answer: validatedData.correct_answer,
        exam_type: validatedData.exam_type as "WAEC" | "NECO" | "JAMB" | "Diploma"
      };

      if (isDiploma) {
        insertData.program = validatedData.subject;
        insertData.subject = ''; // Keep subject empty for diploma
      } else {
        insertData.subject = validatedData.subject;
      }

      const { error } = await supabase
        .from('quiz_questions')
        .insert([insertData]);

      if (error) throw error;

      toast({ title: "Question added successfully" });
      setFormData({
        subject: "",
        question: "",
        option_a: "",
        option_b: "",
        option_c: "",
        option_d: "",
        correct_answer: "",
        exam_type: ""
      });
    } catch (error) {
      console.error(error);
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation Error",
          description: error.errors[0].message,
          variant: "destructive"
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to add question",
          variant: "destructive"
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Quiz Question</CardTitle>
        <CardDescription>Upload new questions for students</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Exam Type</Label>
              <Select value={formData.exam_type} onValueChange={(value) => setFormData({ ...formData, exam_type: value, subject: "" })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select exam type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WAEC">WAEC</SelectItem>
                  <SelectItem value="NECO">NECO</SelectItem>
                  <SelectItem value="JAMB">JAMB</SelectItem>
                  <SelectItem value="Diploma">Diploma</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{formData.exam_type === "Diploma" ? "Program" : "Subject"}</Label>
              <Select 
                value={formData.subject} 
                onValueChange={(value) => setFormData({ ...formData, subject: value })}
                disabled={!formData.exam_type}
              >
                <SelectTrigger>
                  <SelectValue placeholder={formData.exam_type ? `Select ${formData.exam_type === "Diploma" ? "program" : "subject"}` : "Select exam type first"} />
                </SelectTrigger>
                <SelectContent>
                  {formData.exam_type === "Diploma" ? (
                    programs.map((program) => (
                      <SelectItem key={program.id} value={program.name}>
                        {program.name}
                      </SelectItem>
                    ))
                  ) : (
                    subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.name}>
                        {subject.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Question</Label>
            <Textarea
              value={formData.question}
              onChange={(e) => setFormData({ ...formData, question: e.target.value })}
              placeholder="Enter the question"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Option A</Label>
              <Input
                value={formData.option_a}
                onChange={(e) => setFormData({ ...formData, option_a: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Option B</Label>
              <Input
                value={formData.option_b}
                onChange={(e) => setFormData({ ...formData, option_b: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Option C</Label>
              <Input
                value={formData.option_c}
                onChange={(e) => setFormData({ ...formData, option_c: e.target.value })}
                required
              />
            </div>
            <div>
              <Label>Option D</Label>
              <Input
                value={formData.option_d}
                onChange={(e) => setFormData({ ...formData, option_d: e.target.value })}
                required
              />
            </div>
          </div>

          <div>
            <Label>Correct Answer</Label>
            <Select value={formData.correct_answer} onValueChange={(value) => setFormData({ ...formData, correct_answer: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select correct answer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A">A</SelectItem>
                <SelectItem value="B">B</SelectItem>
                <SelectItem value="C">C</SelectItem>
                <SelectItem value="D">D</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Adding..." : "Add Question"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default QuizUploadForm;
