import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Upload, Download, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import Papa from "papaparse";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

const bulkQuestionSchema = z.object({
  subject: z.string().trim().optional(),
  program: z.string().trim().optional(),
  question: z.string().trim().min(10, "Question must be at least 10 characters"),
  option_a: z.string().trim().min(1, "Option A is required"),
  option_b: z.string().trim().min(1, "Option B is required"),
  option_c: z.string().trim().min(1, "Option C is required"),
  option_d: z.string().trim().min(1, "Option D is required"),
  correct_answer: z.enum(["A", "B", "C", "D"], { required_error: "Correct answer must be A, B, C, or D" }),
  exam_type: z.enum(["WAEC", "NECO", "JAMB", "Diploma"], { required_error: "Exam type must be WAEC, NECO, JAMB, or Diploma" }),
  exam_year: z.coerce.number().optional()
}).refine(
  (data) => {
    if (data.exam_type === "Diploma") {
      return !!data.program && data.program.length > 0;
    }
    return !!data.subject && data.subject.length > 0;
  },
  {
    message: "For Diploma, 'program' is required. For other exam types, 'subject' is required.",
    path: ["subject"]
  }
).refine(
  (data) => {
    if (data.exam_type !== "Diploma") {
      return !!data.exam_year && data.exam_year >= 2000 && data.exam_year <= 2030;
    }
    return true;
  },
  {
    message: "For WAEC/NECO/JAMB, 'exam_year' is required (2000-2030)",
    path: ["exam_year"]
  }
);

type UploadResult = {
  success: number;
  failed: number;
  skipped: number;
  errors: Array<{ row: number; error: string }>;
};

const BATCH_SIZE = 100; // Insert 100 questions at a time

const BulkQuizUpload = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResult | null>(null);

  const downloadTemplate = () => {
    const template = `exam_type,exam_year,subject,program,question,option_a,option_b,option_c,option_d,correct_answer
WAEC,2022,Mathematics,,"What is 2 + 2?",2,3,4,5,C
WAEC,2022,English Language,,"Which word is a synonym of 'audacity'?",Cowardice,Bravery,Timidity,Shyness,B
NECO,2023,Physics,,"Which of the following is a vector quantity?",Energy,Mass,Momentum,Speed,C
JAMB,2024,Use of English,,"Choose the correct option: The boy ___ to school.",go,goes,going,gone,B
Diploma,,,"Computer Science","What does RAM stand for?",Random Access Memory,Read Access Memory,Real Access Memory,None of the above,A`;
    
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
    
    toast({ title: "Template downloaded successfully" });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileExt = file.name.split('.').pop()?.toLowerCase();
    if (fileExt !== 'csv') {
      toast({
        title: "Invalid file type",
        description: "Please upload a CSV file",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    setProgress(0);
    setResult(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const questions = results.data;
        const uploadResult: UploadResult = {
          success: 0,
          failed: 0,
          skipped: 0,
          errors: []
        };

        // Helper to convert empty strings to undefined
        const emptyToUndefined = (val: string | undefined) => {
          const trimmed = val?.trim();
          return trimmed && trimmed.length > 0 ? trimmed : undefined;
        };

        // Phase 1: Validate all questions first (fast, no DB calls)
        const validatedQuestions: Array<{ rowNumber: number; data: any }> = [];
        
        for (let i = 0; i < questions.length; i++) {
          const question = questions[i] as any;
          const rowNumber = i + 2;

          try {
            const examType = question.exam_type?.trim();
            const subjectVal = emptyToUndefined(question.subject);
            const programVal = emptyToUndefined(question.program);
            
            const isDiploma = examType === 'Diploma';
            const finalSubject = isDiploma ? undefined : subjectVal;
            const finalProgram = isDiploma ? (programVal || subjectVal) : undefined;

            const validatedData = bulkQuestionSchema.parse({
              subject: finalSubject,
              program: finalProgram,
              question: question.question?.trim(),
              option_a: question.option_a?.trim(),
              option_b: question.option_b?.trim(),
              option_c: question.option_c?.trim(),
              option_d: question.option_d?.trim(),
              correct_answer: question.correct_answer?.trim().toUpperCase(),
              exam_type: examType,
              exam_year: emptyToUndefined(question.exam_year) ? parseInt(question.exam_year.trim()) : undefined
            });

            const insertData: any = {
              question: validatedData.question,
              option_a: validatedData.option_a,
              option_b: validatedData.option_b,
              option_c: validatedData.option_c,
              option_d: validatedData.option_d,
              correct_answer: validatedData.correct_answer,
              exam_type: validatedData.exam_type
            };

            if (isDiploma) {
              insertData.program = validatedData.program;
              insertData.subject = '';
            } else {
              insertData.subject = validatedData.subject;
              insertData.exam_year = validatedData.exam_year;
            }

            validatedQuestions.push({ rowNumber, data: insertData });
          } catch (error) {
            uploadResult.failed++;
            if (error instanceof z.ZodError) {
              uploadResult.errors.push({
                row: rowNumber,
                error: error.errors[0].message
              });
            } else {
              uploadResult.errors.push({
                row: rowNumber,
                error: error instanceof Error ? error.message : "Unknown error"
              });
            }
          }
        }

        setProgress(20); // Validation complete

        if (validatedQuestions.length === 0) {
          setResult(uploadResult);
          setLoading(false);
          toast({
            title: "Upload failed",
            description: "No valid questions found in the file",
            variant: "destructive"
          });
          return;
        }

        // Phase 2: Batch insert questions (parallel batches for speed)
        const totalBatches = Math.ceil(validatedQuestions.length / BATCH_SIZE);
        const CONCURRENT_BATCHES = 5; // Process 5 batches at once
        
        for (let i = 0; i < totalBatches; i += CONCURRENT_BATCHES) {
          const batchPromises = [];
          
          for (let j = i; j < Math.min(i + CONCURRENT_BATCHES, totalBatches); j++) {
            const start = j * BATCH_SIZE;
            const end = Math.min(start + BATCH_SIZE, validatedQuestions.length);
            const batch = validatedQuestions.slice(start, end);
            
            const insertPromise = Promise.race([
              supabase
                .from('quiz_questions')
                .insert(batch.map(q => q.data))
                .select('id'),
              new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Timeout')), 30000)
              )
            ]).then((result: any) => {
              if (result.error) {
                batch.forEach(q => {
                  uploadResult.errors.push({ row: q.rowNumber, error: result.error.message });
                });
                uploadResult.failed += batch.length;
              } else {
                uploadResult.success += result.data?.length || batch.length;
              }
            }).catch((error: Error) => {
              batch.forEach(q => {
                uploadResult.errors.push({ row: q.rowNumber, error: error.message });
              });
              uploadResult.failed += batch.length;
            });
            
            batchPromises.push(insertPromise);
          }
          
          await Promise.all(batchPromises);
          
          // Update progress (20% for validation, 80% for inserts)
          const insertProgress = (Math.min(i + CONCURRENT_BATCHES, totalBatches) / totalBatches) * 80;
          setProgress(Math.round(20 + insertProgress));
        }

        setResult(uploadResult);
        setLoading(false);

        if (uploadResult.success > 0) {
          const parts = [];
          if (uploadResult.success > 0) parts.push(`${uploadResult.success} uploaded`);
          if (uploadResult.skipped > 0) parts.push(`${uploadResult.skipped} skipped`);
          if (uploadResult.failed > 0) parts.push(`${uploadResult.failed} failed`);
          
          toast({
            title: "Upload completed",
            description: parts.join(', ')
          });
        } else {
          toast({
            title: "Upload failed",
            description: "No questions were uploaded successfully",
            variant: "destructive"
          });
        }
      },
      error: (error) => {
        setLoading(false);
        toast({
          title: "Error parsing file",
          description: error.message,
          variant: "destructive"
        });
      }
    });

    e.target.value = '';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bulk Quiz Upload</CardTitle>
        <CardDescription>Upload multiple questions at once using CSV file</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Template Download */}
        <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
          <div>
            <h3 className="font-medium">Download CSV Template</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Get started with our pre-formatted template
            </p>
          </div>
          <Button onClick={downloadTemplate} variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Download
          </Button>
        </div>

        {/* File Upload */}
        <div className="space-y-2">
          <Label>Upload CSV File</Label>
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              disabled={loading}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Upload className="w-5 h-5 text-muted-foreground" />
          </div>
          <p className="text-xs text-muted-foreground">
            CSV file with columns: exam_type, exam_year, subject, program, question, option_a, option_b, option_c, option_d, correct_answer
            <br />
            (For Diploma: use 'program' column, no year needed; For WAEC/NECO/JAMB: use 'subject' and 'exam_year' columns)
          </p>
        </div>

        {/* Progress */}
        {loading && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{progress < 20 ? "Validating questions..." : "Inserting questions..."}</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center gap-2 p-4 border rounded-lg bg-success/10">
                <CheckCircle className="w-5 h-5 text-success" />
                <div>
                  <p className="text-sm text-muted-foreground">Uploaded</p>
                  <p className="text-2xl font-bold">{result.success}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-4 border rounded-lg bg-warning/10">
                <AlertCircle className="w-5 h-5 text-warning" />
                <div>
                  <p className="text-sm text-muted-foreground">Skipped</p>
                  <p className="text-2xl font-bold">{result.skipped}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 p-4 border rounded-lg bg-destructive/10">
                <XCircle className="w-5 h-5 text-destructive" />
                <div>
                  <p className="text-sm text-muted-foreground">Failed</p>
                  <p className="text-2xl font-bold">{result.failed}</p>
                </div>
              </div>
            </div>

            {/* Error List */}
            {result.errors.length > 0 && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-medium mb-2">Errors found in {result.errors.length} row(s):</p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {result.errors.slice(0, 10).map((error, idx) => (
                      <p key={idx} className="text-sm">
                        Row {error.row}: {error.error}
                      </p>
                    ))}
                    {result.errors.length > 10 && (
                      <p className="text-sm italic">... and {result.errors.length - 10} more errors</p>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Instructions */}
        <div className="p-4 border rounded-lg bg-muted/50">
          <h3 className="font-medium mb-2">CSV Format Instructions:</h3>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>First row must be the header row</li>
            <li>Required columns: exam_type, exam_year, subject, program, question, option_a, option_b, option_c, option_d, correct_answer</li>
            <li>For Diploma questions: fill 'program' column, leave 'subject' and 'exam_year' empty</li>
            <li>For WAEC/NECO/JAMB questions: fill 'subject' and 'exam_year' columns, leave 'program' empty</li>
            <li>exam_year must be between 2000-2030 (required for WAEC/NECO/JAMB)</li>
            <li>correct_answer must be A, B, C, or D</li>
            <li>exam_type must be WAEC, NECO, JAMB, or Diploma</li>
            <li>Question must be at least 10 characters long</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default BulkQuizUpload;
