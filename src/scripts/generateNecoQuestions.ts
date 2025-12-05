import { supabase } from "@/integrations/supabase/client";

interface GeneratedQuestion {
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
}

export async function generateAndAddNecoQuestions(
  subject: string,
  year: number,
  count: number = 60
) {
  try {
    console.log(`Generating ${count} NECO ${subject} ${year} questions...`);

    // Call the edge function to generate questions
    const { data: functionData, error: functionError } = await supabase.functions.invoke(
      'generate-neco-questions',
      {
        body: { subject, year, count, examType: "NECO" }
      }
    );

    if (functionError) {
      throw new Error(`Failed to generate questions: ${functionError.message}`);
    }

    const questions = functionData.questions as GeneratedQuestion[];
    
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("No questions generated");
    }

    console.log(`Generated ${questions.length} questions. Adding to database...`);

    // Insert questions into the database
    const questionsToInsert = questions.map(q => ({
      exam_type: 'NECO' as const,
      exam_year: year,
      subject,
      question: q.question,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_answer: q.correct_answer,
    }));

    const { data, error } = await supabase
      .from('quiz_questions')
      .insert(questionsToInsert)
      .select();

    if (error) {
      throw new Error(`Failed to insert questions: ${error.message}`);
    }

    console.log(`Successfully added ${data?.length || 0} questions to database!`);
    return data;
  } catch (error) {
    console.error('Error in generateAndAddNecoQuestions:', error);
    throw error;
  }
}

export async function generateAndAddQuestions(
  examType: string,
  subject: string,
  year: number,
  count: number = 60
) {
  try {
    console.log(`Generating ${count} ${examType} ${subject} ${year} questions...`);

    // Call the edge function to generate questions
    const { data: functionData, error: functionError } = await supabase.functions.invoke(
      'generate-neco-questions',
      {
        body: { subject, year, count, examType }
      }
    );

    if (functionError) {
      throw new Error(`Failed to generate questions: ${functionError.message}`);
    }

    const questions = functionData.questions as GeneratedQuestion[];
    
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("No questions generated");
    }

    console.log(`Generated ${questions.length} questions. Adding to database...`);

    // Insert questions into the database
    const questionsToInsert = questions.map(q => ({
      exam_type: examType as 'WAEC' | 'NECO' | 'JAMB' | 'Diploma',
      exam_year: year,
      subject,
      question: q.question,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_answer: q.correct_answer,
    }));

    const { data, error } = await supabase
      .from('quiz_questions')
      .insert(questionsToInsert)
      .select();

    if (error) {
      throw new Error(`Failed to insert questions: ${error.message}`);
    }

    console.log(`Successfully added ${data?.length || 0} questions to database!`);
    return data;
  } catch (error) {
    console.error('Error in generateAndAddQuestions:', error);
    throw error;
  }
}
