import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Upload } from "lucide-react";
import { z } from "zod";

const materialSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title must be less than 200 characters"),
  description: z.string().trim().max(1000, "Description must be less than 1000 characters"),
  subject: z.string().trim().min(1, "Subject is required").max(100, "Subject must be less than 100 characters"),
  exam_type: z.enum(["WAEC", "NECO", "JAMB", "Diploma"], { required_error: "Exam type is required" }),
  content_type: z.string().min(1, "Content type is required")
});

const MaterialUploadForm = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [programs, setPrograms] = useState<Array<{ id: string; name: string }>>([]);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subject: "",
    exam_type: "",
    content_type: ""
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast({ title: "Please select a file", variant: "destructive" });
      return;
    }

    setLoading(true);

    try {
      // Validate form data
      const validatedData = materialSchema.parse(formData);

      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${validatedData.exam_type}/${validatedData.subject}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('study-materials')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('study-materials')
        .getPublicUrl(filePath);

      // Insert metadata into database
      const { error: dbError } = await supabase
        .from('study_materials')
        .insert([{
          title: validatedData.title,
          description: validatedData.description,
          subject: validatedData.subject,
          content_type: validatedData.content_type,
          file_url: publicUrl,
          exam_type: validatedData.exam_type as "WAEC" | "NECO" | "JAMB" | "Diploma"
        }]);

      if (dbError) throw dbError;

      toast({ title: "Material uploaded successfully" });
      setFormData({
        title: "",
        description: "",
        subject: "",
        exam_type: "",
        content_type: ""
      });
      setFile(null);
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
          description: "Failed to upload material",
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
        <CardTitle>Upload Study Material</CardTitle>
        <CardDescription>Add new study materials for students</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Chapter 1: Introduction to Algebra"
              required
            />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief description of the material"
            />
          </div>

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
            <Label>Content Type</Label>
            <Select value={formData.content_type} onValueChange={(value) => setFormData({ ...formData, content_type: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PDF">PDF</SelectItem>
                <SelectItem value="Video">Video</SelectItem>
                <SelectItem value="Document">Document</SelectItem>
                <SelectItem value="Presentation">Presentation</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>File</Label>
            <div className="flex items-center gap-2">
              <Input
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4,.jpg,.png"
                required
              />
              <Upload className="w-5 h-5 text-muted-foreground" />
            </div>
            {file && <p className="text-sm text-muted-foreground mt-1">{file.name}</p>}
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Uploading..." : "Upload Material"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default MaterialUploadForm;
