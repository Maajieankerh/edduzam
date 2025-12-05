import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { generateAndAddQuestions } from "@/scripts/generateQuestions";
import { Loader2 } from "lucide-react";

const examConfig = {
  NECO: {
    subjects: ["English", "Mathematics", "Physics", "Chemistry", "Biology", "Geography", "Economics", "Government", "Literature", "Agricultural Science", "Commerce", "Accounting", "Civic Education", "Christian Religious Studies", "Islamic Studies"],
    years: [2022, 2023, 2024]
  },
  WAEC: {
    subjects: ["English", "Mathematics", "Physics", "Chemistry", "Biology", "Geography", "Economics", "Government", "Literature", "Agricultural Science", "Commerce", "Accounting", "Civic Education", "Christian Religious Studies", "Islamic Studies"],
    years: [2022, 2023, 2024]
  },
  JAMB: {
    subjects: ["Use of English", "Mathematics", "Physics", "Chemistry"],
    years: [2022, 2023, 2024]
  }
};

export default function GenerateQuestions() {
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const handleGenerate = async (examType: string, subject: string, year: number) => {
    const key = `${examType}-${subject}-${year}`;
    setLoading(key);
    try {
      await generateAndAddQuestions(examType, subject, year, 60);
      
      toast({
        title: "Success!",
        description: `Generated and added 60 ${subject} questions for ${examType} ${year}`,
      });
      
      setCompleted(prev => new Set([...prev, key]));
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate questions",
        variant: "destructive",
      });
    } finally {
      setLoading(null);
    }
  };

  const handleGenerateAll = async (examType: keyof typeof examConfig) => {
    const config = examConfig[examType];
    const total = config.years.length * config.subjects.length;
    let current = 0;
    
    setBulkLoading(true);
    setProgress({ current: 0, total });

    for (const year of config.years) {
      for (const subject of config.subjects) {
        const key = `${examType}-${subject}-${year}`;
        
        if (completed.has(key)) {
          current++;
          setProgress({ current, total });
          continue;
        }

        try {
          await generateAndAddQuestions(examType, subject, year, 60);
          setCompleted(prev => new Set([...prev, key]));
          current++;
          setProgress({ current, total });
        } catch (error) {
          toast({
            title: "Error",
            description: `Failed to generate ${subject} ${year}: ${error instanceof Error ? error.message : "Unknown error"}`,
            variant: "destructive",
          });
        }
      }
    }

    setBulkLoading(false);
    toast({
      title: "Bulk Generation Complete!",
      description: `Generated questions for all ${examType} subjects and years`,
    });
  };

  const renderExamTab = (examType: keyof typeof examConfig) => {
    const config = examConfig[examType];
    const totalItems = config.years.length * config.subjects.length;
    const completedItems = Array.from(completed).filter(key => key.startsWith(examType)).length;
    
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Bulk Generation</CardTitle>
            <CardDescription>
              Generate questions for all subjects and years at once
              {completedItems > 0 && ` (${completedItems}/${totalItems} completed)`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {bulkLoading && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Progress</span>
                  <span className="text-sm text-muted-foreground">
                    {progress.current} / {progress.total}
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${(progress.current / progress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <Button
              onClick={() => handleGenerateAll(examType)}
              disabled={bulkLoading || loading !== null || completedItems === totalItems}
              size="lg"
              className="w-full"
            >
              {bulkLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating All Questions...
                </>
              ) : completedItems === totalItems ? (
                "All Questions Generated"
              ) : (
                `Generate All ${examType} Questions (${totalItems} items)`
              )}
            </Button>
          </CardContent>
        </Card>
        
        {config.years.map(year => (
          <Card key={year}>
            <CardHeader>
              <CardTitle>{examType} {year}</CardTitle>
              <CardDescription>Generate questions for all subjects</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {config.subjects.map((subject) => {
                const key = `${examType}-${subject}-${year}`;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                    <div>
                      <h3 className="font-semibold">{subject}</h3>
                      <p className="text-sm text-muted-foreground">
                        {completed.has(key) 
                          ? "✓ Questions generated and added" 
                          : "60 questions will be generated"}
                      </p>
                    </div>
                    <Button
                      onClick={() => handleGenerate(examType, subject, year)}
                      disabled={bulkLoading || loading !== null || completed.has(key)}
                      size="sm"
                    >
                      {loading === key ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Generating...
                        </>
                      ) : completed.has(key) ? (
                        "Completed"
                      ) : (
                        "Generate"
                      )}
                    </Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Generate Practice Questions</CardTitle>
          <CardDescription>
            Create original, curriculum-aligned practice questions using AI
          </CardDescription>
        </CardHeader>
      </Card>

      <Tabs defaultValue="NECO" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="NECO">NECO</TabsTrigger>
          <TabsTrigger value="WAEC">WAEC</TabsTrigger>
          <TabsTrigger value="JAMB">JAMB</TabsTrigger>
        </TabsList>
        
        <TabsContent value="NECO" className="mt-6">
          {renderExamTab("NECO")}
        </TabsContent>
        
        <TabsContent value="WAEC" className="mt-6">
          {renderExamTab("WAEC")}
        </TabsContent>
        
        <TabsContent value="JAMB" className="mt-6">
          {renderExamTab("JAMB")}
        </TabsContent>
      </Tabs>

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <h4 className="font-semibold mb-2">Instructions:</h4>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>Select an exam type tab (NECO, WAEC, or JAMB)</li>
          <li>Choose a year and click "Generate" for each subject</li>
          <li>Wait for AI to generate 60 curriculum-aligned questions</li>
          <li>Questions will be automatically added to the database</li>
          <li>Students can then practice with these questions</li>
        </ol>
      </div>
    </div>
  );
}
