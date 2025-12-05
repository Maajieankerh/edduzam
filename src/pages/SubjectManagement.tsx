import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { BookOpen, Plus, Trash2, Edit2, Home, LogOut, GraduationCap } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Subject = {
  id: string;
  name: string;
  exam_type: string;
};

type DiplomaProgram = {
  id: string;
  name: string;
  description: string | null;
};

const SubjectManagement = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [programs, setPrograms] = useState<DiplomaProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteType, setDeleteType] = useState<'subject' | 'program' | null>(null);
  const [editItem, setEditItem] = useState<Subject | DiplomaProgram | null>(null);
  const [editType, setEditType] = useState<'subject' | 'program' | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addType, setAddType] = useState<'subject' | 'program'>('subject');
  
  const [newSubject, setNewSubject] = useState({ name: "", exam_type: "" });
  const [newProgram, setNewProgram] = useState({ name: "", description: "" });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [subjectsRes, programsRes] = await Promise.all([
        supabase.from('subjects').select('*').order('exam_type, name'),
        supabase.from('diploma_programs').select('*').order('name')
      ]);

      if (subjectsRes.error) throw subjectsRes.error;
      if (programsRes.error) throw programsRes.error;

      setSubjects(subjectsRes.data || []);
      setPrograms(programsRes.data || []);
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: "Error",
        description: "Failed to load subjects and programs",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddSubject = async () => {
    if (!newSubject.name.trim() || !newSubject.exam_type) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields",
        variant: "destructive"
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('subjects')
        .insert([{ name: newSubject.name.trim(), exam_type: newSubject.exam_type as 'WAEC' | 'NECO' | 'JAMB' }]);

      if (error) throw error;

      toast({ title: "Subject added successfully" });
      setNewSubject({ name: "", exam_type: "" });
      setShowAddDialog(false);
      loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to add subject",
        variant: "destructive"
      });
    }
  };

  const handleAddProgram = async () => {
    if (!newProgram.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter program name",
        variant: "destructive"
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('diploma_programs')
        .insert([{ name: newProgram.name.trim(), description: newProgram.description.trim() || null }]);

      if (error) throw error;

      toast({ title: "Program added successfully" });
      setNewProgram({ name: "", description: "" });
      setShowAddDialog(false);
      loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to add program",
        variant: "destructive"
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteId || !deleteType) return;

    try {
      const table = deleteType === 'subject' ? 'subjects' : 'diploma_programs';
      const { error } = await supabase.from(table).delete().eq('id', deleteId);

      if (error) throw error;

      toast({ title: `${deleteType === 'subject' ? 'Subject' : 'Program'} deleted successfully` });
      setDeleteId(null);
      setDeleteType(null);
      loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete",
        variant: "destructive"
      });
    }
  };

  const handleUpdate = async () => {
    if (!editItem || !editType) return;

    try {
      if (editType === 'subject') {
        const subject = editItem as Subject;
        const { error } = await supabase
          .from('subjects')
          .update({ name: subject.name.trim() })
          .eq('id', subject.id);

        if (error) throw error;
      } else {
        const program = editItem as DiplomaProgram;
        const { error } = await supabase
          .from('diploma_programs')
          .update({ 
            name: program.name.trim(), 
            description: program.description?.trim() || null 
          })
          .eq('id', program.id);

        if (error) throw error;
      }

      toast({ title: `${editType === 'subject' ? 'Subject' : 'Program'} updated successfully` });
      setEditItem(null);
      setEditType(null);
      loadData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update",
        variant: "destructive"
      });
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged out successfully" });
    navigate("/");
  };

  const groupedSubjects = subjects.reduce((acc, subject) => {
    if (!acc[subject.exam_type]) acc[subject.exam_type] = [];
    acc[subject.exam_type].push(subject);
    return acc;
  }, {} as Record<string, Subject[]>);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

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
              <p className="text-xs text-muted-foreground">Subject Management</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/admin")}>
              <Home className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="subjects" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="subjects">Subjects (WAEC/NECO/JAMB)</TabsTrigger>
            <TabsTrigger value="programs">Diploma Programs</TabsTrigger>
          </TabsList>

          {/* Subjects Tab */}
          <TabsContent value="subjects" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Manage Subjects</h2>
                <p className="text-muted-foreground">Add, edit, or remove subjects for exams</p>
              </div>
              <Button onClick={() => { setAddType('subject'); setShowAddDialog(true); }}>
                <Plus className="w-4 h-4 mr-2" />
                Add Subject
              </Button>
            </div>

            {Object.entries(groupedSubjects).map(([examType, examSubjects]) => (
              <Card key={examType}>
                <CardHeader>
                  <CardTitle>{examType} Subjects</CardTitle>
                  <CardDescription>{examSubjects.length} subjects available</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {examSubjects.map((subject) => (
                      <div key={subject.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <span className="font-medium">{subject.name}</span>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditItem(subject);
                              setEditType('subject');
                            }}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setDeleteId(subject.id);
                              setDeleteType('subject');
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Programs Tab */}
          <TabsContent value="programs" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Manage Diploma Programs</h2>
                <p className="text-muted-foreground">Add, edit, or remove diploma programs</p>
              </div>
              <Button onClick={() => { setAddType('program'); setShowAddDialog(true); }}>
                <Plus className="w-4 h-4 mr-2" />
                Add Program
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Diploma Programs</CardTitle>
                <CardDescription>{programs.length} programs available</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {programs.map((program) => (
                    <div key={program.id} className="flex items-start justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <h3 className="font-medium">{program.name}</h3>
                        {program.description && (
                          <p className="text-sm text-muted-foreground mt-1">{program.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditItem(program);
                            setEditType('program');
                          }}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteId(program.id);
                            setDeleteType('program');
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Add Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New {addType === 'subject' ? 'Subject' : 'Diploma Program'}</DialogTitle>
            <DialogDescription>
              {addType === 'subject' 
                ? 'Add a new subject for WAEC, NECO, or JAMB exams'
                : 'Add a new diploma program'
              }
            </DialogDescription>
          </DialogHeader>
          
          {addType === 'subject' ? (
            <div className="space-y-4">
              <div>
                <Label>Subject Name</Label>
                <Input
                  value={newSubject.name}
                  onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                  placeholder="e.g., Biology"
                />
              </div>
              <div>
                <Label>Exam Type</Label>
                <Select value={newSubject.exam_type} onValueChange={(value) => setNewSubject({ ...newSubject, exam_type: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select exam type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WAEC">WAEC</SelectItem>
                    <SelectItem value="NECO">NECO</SelectItem>
                    <SelectItem value="JAMB">JAMB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <Label>Program Name</Label>
                <Input
                  value={newProgram.name}
                  onChange={(e) => setNewProgram({ ...newProgram, name: e.target.value })}
                  placeholder="e.g., Software Engineering"
                />
              </div>
              <div>
                <Label>Description (Optional)</Label>
                <Textarea
                  value={newProgram.description}
                  onChange={(e) => setNewProgram({ ...newProgram, description: e.target.value })}
                  placeholder="Brief description of the program"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button onClick={addType === 'subject' ? handleAddSubject : handleAddProgram}>
              Add {addType === 'subject' ? 'Subject' : 'Program'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editItem} onOpenChange={() => setEditItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {editType === 'subject' ? 'Subject' : 'Program'}</DialogTitle>
          </DialogHeader>
          
          {editType === 'subject' && editItem ? (
            <div className="space-y-4">
              <div>
                <Label>Subject Name</Label>
                <Input
                  value={(editItem as Subject).name}
                  onChange={(e) => setEditItem({ ...editItem, name: e.target.value } as Subject)}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Exam Type: {(editItem as Subject).exam_type}
              </p>
            </div>
          ) : editType === 'program' && editItem ? (
            <div className="space-y-4">
              <div>
                <Label>Program Name</Label>
                <Input
                  value={(editItem as DiplomaProgram).name}
                  onChange={(e) => setEditItem({ ...editItem, name: e.target.value } as DiplomaProgram)}
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={(editItem as DiplomaProgram).description || ""}
                  onChange={(e) => setEditItem({ ...editItem, description: e.target.value } as DiplomaProgram)}
                />
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>Cancel</Button>
            <Button onClick={handleUpdate}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {deleteType === 'subject' ? 'subject' : 'program'}. 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SubjectManagement;
